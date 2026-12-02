# frozen_string_literal: true

require 'json'
require 'digest'
require 'strscan'

module MissionControl
  class BuildChangePlan
    class Invalid < StandardError; end
    class Conflict < StandardError; end
    class Denied < StandardError; end

    OPERATION = 'company.update_seo_title'
    TTL = 30.minutes
    JSON_STRING = /"(?:[^"\\\x00-\x1f]|\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4}))*"/
    JSON_INTEGER = /(?:0|[1-9][0-9]{0,18})/
    JSON_WHITESPACE = /[ \t\r\n]*/

    def self.parse_flat_object(proposal)
      raise Invalid unless proposal.is_a?(String) && proposal.valid_encoding? && proposal.bytesize <= 16_384

      scanner = StringScanner.new(proposal)
      scanner.skip(JSON_WHITESPACE)
      raise Invalid unless scanner.scan(/\{/)

      values = {}
      3.times do |index|
        scanner.skip(JSON_WHITESPACE)
        raw_key = scanner.scan(JSON_STRING)
        raise Invalid unless raw_key

        key = JSON.parse(raw_key)
        raise Invalid if values.key?(key)

        scanner.skip(JSON_WHITESPACE)
        raise Invalid unless scanner.scan(/:/)

        scanner.skip(JSON_WHITESPACE)
        raw_value = scanner.scan(JSON_STRING) || scanner.scan(JSON_INTEGER)
        raise Invalid unless raw_value

        values[key] = JSON.parse(raw_value)
        scanner.skip(JSON_WHITESPACE)
        raise Invalid unless scanner.scan(index == 2 ? /\}/ : /,/)
      end
      scanner.skip(JSON_WHITESPACE)
      raise Invalid unless scanner.eos?

      values
    end

    def self.digest(payload)
      Digest::SHA256.hexdigest(Mcp::CanonicalPayloadService.to_canonical_json(payload))
    end

    def self.parse(proposal)
      value = SafeJsonParser.parse_object(proposal)
      if TypedAdapters::LEGACY_REGISTRY.key?(value['operation'])
        value = parse_flat_object(proposal)
      end
      TypedAdapters.validate_input!(value)
    rescue JSON::ParserError, TypeError, ArgumentError, TypedAdapters::Invalid, SafeJsonParser::Invalid
      raise Invalid
    end

    def self.call(assignment:, actor:, expected_version:, expected_proposal_digest:)
      raise Denied unless actor&.admin?
      unless expected_version.is_a?(Integer) && expected_version >= 0 &&
             expected_proposal_digest.is_a?(String) && /\A[0-9a-f]{64}\z/.match?(expected_proposal_digest)
        raise Invalid
      end

      task = assignment.mission_control_task
      task.with_lock do
        assignment.lock!
        review = MissionControlProposalReview.find_by(mission_control_assignment: assignment)
        now = Time.current
        unless task.status == 'ready' &&
               task.lock_version == expected_version && assignment.task_version == expected_version &&
               assignment.status == 'submitted' && assignment.submitted_at &&
               assignment.submitted_at + ReviewProposal::REVIEW_WINDOW > now &&
               review&.decision == 'accepted' && review.task_version == expected_version &&
               review.proposal_digest == expected_proposal_digest &&
               assignment.proposal_digest == expected_proposal_digest &&
               assignment.proposal.is_a?(String) &&
               Digest::SHA256.hexdigest(assignment.proposal) == expected_proposal_digest
          raise Conflict
        end

        input = parse(assignment.proposal)
        operation = input.fetch('operation')
        spec = TypedAdapters.spec(operation)
        id_key = spec[:id_key]
        department = spec[:department]
        raise Conflict unless task.department == department

        record = id_key ? TypedAdapters.record(operation, input.fetch(id_key), lock: true) : nil
        changes = TypedAdapters.changes(record, input)
        payload = build_payload(operation: operation, spec: spec, task: task, expected_version: expected_version,
                                assignment: assignment, review: review, expected_proposal_digest: expected_proposal_digest,
                                record: record, changes: changes)

        existing = MissionControlChangePlan.find_by(mission_control_assignment: assignment)
        if existing
          raise Conflict unless existing.digest == digest(payload) && existing.expires_at > now

          return existing
        end

        controls = RiskPolicy.controls_for(spec[:risk_tier])
        plan = MissionControlChangePlan.create!(
          mission_control_assignment: assignment, mission_control_proposal_review: review,
          created_by: actor, payload: payload, digest: digest(payload),
          risk_tier: spec[:risk_tier], mfa_required: controls[:mfa_required],
          reversibility: spec[:reversibility],
          expires_at: [now + TTL, assignment.submitted_at + ReviewProposal::REVIEW_WINDOW].min
        )
        AuditLogger.log!(action: 'change_plan.create', actor: actor, resource: plan,
                         risk_tier: spec[:risk_tier], details: { operation: operation, task_id: task.id })
        plan
      end
    rescue TypedAdapters::Invalid
      raise Invalid
    rescue ActiveRecord::RecordNotFound
      raise Conflict
    end

    def self.build_payload(operation:, spec:, task:, expected_version:, assignment:, review:, expected_proposal_digest:, record:, changes:)
      id_key = spec[:id_key]
      base = {
        'schema_version' => 1, 'operation' => operation, 'environment' => Rails.env.to_s,
        'task_id' => task.id, 'task_version' => expected_version, 'assignment_id' => assignment.id,
        proposal_review_key(id_key) => review.id, 'proposal_digest' => expected_proposal_digest
      }
      if id_key
        base[id_key] = record.id
        base['record_updated_at'] = record.updated_at.utc.iso8601(6)
      end
      unless spec[:legacy_flat]
        base['risk_tier'] = spec[:risk_tier]
        base['reversibility'] = spec[:reversibility]
      end
      base['changes'] = changes
      base
    end

    def self.proposal_review_key(id_key)
      id_key == 'review_id' ? 'proposal_review_id' : 'review_id'
    end

    def self.fresh?(plan)
      payload = plan.payload
      assignment = plan.mission_control_assignment
      task = assignment.mission_control_task
      review = plan.mission_control_proposal_review
      operation = payload.fetch('operation')
      spec = TypedAdapters.spec(operation)
      id_key = spec[:id_key]
      department = spec[:department]
      input = parse(assignment.proposal)
      return false unless input['operation'] == operation
      return false if id_key && input[id_key] != payload[id_key]

      record = id_key ? TypedAdapters.record(operation, payload.fetch(id_key)) : nil
      snapshot_ok = id_key.nil? || (record.updated_at.utc.iso8601(6) == payload['record_updated_at'])

      plan.expires_at > Time.current && digest(payload) == plan.digest &&
        assignment.status == 'submitted' && assignment.proposal.is_a?(String) &&
        Digest::SHA256.hexdigest(assignment.proposal) == payload['proposal_digest'] &&
        assignment.proposal_digest == payload['proposal_digest'] &&
        task.status == 'ready' && task.department == department &&
        task.lock_version == payload['task_version'] && assignment.task_version == task.lock_version &&
        payload[proposal_review_key(id_key)] == review.id && review.task_version == task.lock_version &&
        review.decision == 'accepted' && review.proposal_digest == payload['proposal_digest'] &&
        snapshot_ok &&
        TypedAdapters.changes(record, input) == payload.fetch('changes')
    rescue Invalid, TypedAdapters::Invalid, ActiveRecord::RecordNotFound, KeyError, TypeError
      false
    end
  end
end
