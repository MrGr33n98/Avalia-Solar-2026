# frozen_string_literal: true

module MissionControl
  # Local/test pilot only unless staging flags and identity are explicitly configured.
  # Never exposes a general-purpose mutation dispatcher.
  class ApplyChangePlan
    class Denied < StandardError; end
    class Conflict < StandardError; end
    class Invalid < StandardError; end

    FLAGS = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
               MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED
               MISSION_CONTROL_LOCAL_APPLY_ENABLED].freeze

    def self.enabled?
      (Rails.env.development? || Rails.env.test?) && FLAGS.all? { |key| ENV[key] == 'true' }
    end

    def self.call(plan:, actor:, digest:, reason:, password:, otp:, confirm_r4: false)
      raise Denied unless enabled? && actor&.admin?
      unless digest.is_a?(String) && /\A[0-9a-f]{64}\z/.match?(digest) &&
             reason.is_a?(String) && reason.strip.present? && reason.length <= 500
        raise Invalid
      end
      raise Conflict unless plan.digest == digest

      raise Denied unless ENV['MISSION_CONTROL_OPERATOR_USER_ID'] == actor.id.to_s

      admin = AdminUser.find_by(id: ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'])
      raise Denied unless admin && password.is_a?(String) && password.bytesize.between?(1, 256) &&
                          otp.is_a?(String) && /\A[0-9]{6}\z/.match?(otp)

      raise Denied unless LocalOperatorMfa.consume!(admin: admin, password: password, otp: otp)

      assignment = plan.mission_control_assignment
      task = assignment.mission_control_task
      task.with_lock do
        assignment.lock!
        actor.reload
        raise Denied unless actor.admin?

        existing = MissionControlExecution.find_by(mission_control_change_plan: plan)
        if existing
          raise Conflict unless existing.actor_id == actor.id && existing.digest == digest

          return existing
        end

        payload = plan.payload
        review = plan.mission_control_proposal_review
        operation = payload['operation']
        raise Conflict unless payload['schema_version'] == 1 && TypedAdapters.supported?(operation) &&
                              payload['environment'] == Rails.env.to_s && payload['task_id'] == task.id &&
                              payload['assignment_id'] == assignment.id &&
                              review.mission_control_assignment_id == assignment.id &&
                              review.task_version == task.lock_version && plan.digest == BuildChangePlan.digest(payload)

        spec = TypedAdapters.spec(operation)
        raise Denied if RiskPolicy.blocked?(spec[:risk_tier])
        raise Denied if spec[:risk_tier] == 'R4' && confirm_r4 == false && ENV['MISSION_CONTROL_ALLOW_R4'] != 'true'

        id_key = spec[:id_key]
        department = spec[:department]
        raise Conflict unless task.department == department &&
                              payload[BuildChangePlan.proposal_review_key(id_key)] == review.id

        record = id_key ? TypedAdapters.record(operation, payload.fetch(id_key), lock: true) : nil
        raise Conflict unless BuildChangePlan.fresh?(plan)

        input = BuildChangePlan.parse(assignment.proposal)
        raise Conflict unless input['operation'] == operation
        raise Conflict if id_key && input[id_key] != record.id

        before_state = record ? SecretRedactor.redact_hash(record.attributes) : {}
        before_updated_at = record&.updated_at

        applied_record = TypedAdapters.apply!(record, input, payload.fetch('changes'), admin: admin)
        target_record = applied_record.respond_to?(:id) ? applied_record : record
        after_state = target_record ? SecretRedactor.redact_hash(target_record.reload.attributes) : {}

        receipt = MissionControlExecution.create!(
          mission_control_change_plan: plan, actor: actor, admin_user: admin,
          digest: digest, reason: reason.strip,
          risk_tier: spec[:risk_tier], reversibility: spec[:reversibility],
          correlation_id: Thread.current[:mission_control_correlation_id]
        )

        if target_record&.id
          MissionControlSnapshot.create!(
            mission_control_execution: receipt,
            record_type: target_record.class.name,
            record_id: target_record.id,
            reversibility: spec[:reversibility],
            before_state: before_state,
            after_state: after_state,
            recorded_updated_at: target_record.updated_at || before_updated_at
          )
        end

        task.update!(status: 'done')
        MissionControlTaskEvent.create!(mission_control_task: task, actor: actor, task_version: task.lock_version,
                                        from_status: 'ready', to_status: 'done', reason: "Applied plan #{plan.id}: #{digest}")
        AuditLogger.log!(action: 'change_plan.apply', actor: actor, resource: receipt,
                         risk_tier: spec[:risk_tier], details: { operation: operation, plan_id: plan.id, digest: digest })
        receipt
      end
    rescue ActiveRecord::RecordInvalid, BuildChangePlan::Invalid, TypedAdapters::Invalid
      raise Invalid
    rescue ActiveRecord::RecordNotFound, ActiveRecord::StaleObjectError
      raise Conflict
    end
  end
end
