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
    # The contract is a flat object with exactly three scalar values.
    # Parse its structure explicitly; JSON.parse on the entire object can
    # silently discard duplicate keys depending on the installed JSON version.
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
      value = parse_flat_object(proposal)
      unless value.is_a?(Hash) && value.keys.sort == %w[company_id operation seo_title] &&
             value['operation'] == OPERATION && value['company_id'].is_a?(Integer) &&
             value['company_id'].positive? && value['company_id'] <= 9_223_372_036_854_775_807
        raise Invalid
      end
      title = value['seo_title']
      unless title.is_a?(String) && title.valid_encoding? && title == title.strip &&
             title.length.between?(1, 70) && !title.match?(/[[:cntrl:]<>\p{Cf}]/)
        raise Invalid
      end
      value
    rescue JSON::ParserError, TypeError, ArgumentError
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
        unless task.department == 'companies' && task.status == 'ready' &&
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
        company = Company.lock.find(input.fetch('company_id'))
        # Reuse the domain's actual SEO formatting, without saving the record.
        # Refuse non-idempotent titles (e.g. repeated brand suffixes).
        candidate = company.dup
        candidate.seo_title = input.fetch('seo_title')
        after = candidate.display_seo_title
        candidate.seo_title = after
        raise Invalid if after.blank? || candidate.display_seo_title != after || company.seo_title == after

        payload = {
          'schema_version' => 1, 'operation' => OPERATION, 'environment' => Rails.env.to_s,
          'task_id' => task.id, 'task_version' => expected_version, 'assignment_id' => assignment.id,
          'review_id' => review.id, 'proposal_digest' => expected_proposal_digest,
          'company_id' => company.id, 'record_updated_at' => company.updated_at.utc.iso8601(6),
          'changes' => [{ 'field' => 'seo_title', 'before' => company.seo_title, 'after' => after }]
        }
        existing = MissionControlChangePlan.find_by(mission_control_assignment: assignment)
        if existing
          raise Conflict unless existing.digest == digest(payload) && existing.expires_at > now

          return existing
        end

        MissionControlChangePlan.create!(
          mission_control_assignment: assignment, mission_control_proposal_review: review,
          created_by: actor, payload: payload, digest: digest(payload),
          expires_at: [now + TTL, assignment.submitted_at + ReviewProposal::REVIEW_WINDOW].min
        )
      end
    end

    # Informational freshness only; a future apply service must recheck under locks.
    def self.fresh?(plan)
      payload = plan.payload
      assignment = plan.mission_control_assignment
      task = assignment.mission_control_task
      review = plan.mission_control_proposal_review
      company = Company.find_by(id: payload['company_id'])
      plan.expires_at > Time.current && digest(payload) == plan.digest &&
        assignment.status == 'submitted' && assignment.proposal.is_a?(String) &&
        Digest::SHA256.hexdigest(assignment.proposal) == payload['proposal_digest'] &&
        assignment.proposal_digest == payload['proposal_digest'] &&
        task.status == 'ready' && task.department == 'companies' &&
        task.lock_version == payload['task_version'] && assignment.task_version == task.lock_version &&
        review.decision == 'accepted' && review.proposal_digest == payload['proposal_digest'] &&
        company.present? && company.updated_at.utc.iso8601(6) == payload['record_updated_at'] &&
        company.seo_title == payload.fetch('changes').first.fetch('before')
    end
  end
end
