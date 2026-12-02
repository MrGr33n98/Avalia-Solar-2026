# frozen_string_literal: true

module MissionControl
  # Local/test pilot only. Never expose a general-purpose mutation dispatcher.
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

    def self.call(plan:, actor:, digest:, reason:, password:, otp:)
      raise Denied unless enabled? && actor&.admin?
      unless digest.is_a?(String) && /\A[0-9a-f]{64}\z/.match?(digest) &&
             reason.is_a?(String) && reason.strip.present? && reason.length <= 500
        raise Invalid
      end
      raise Conflict unless plan.digest == digest

      # Explicit server-side identity binding, never inferred from an email or supplied by a client.
      raise Denied unless ENV['MISSION_CONTROL_OPERATOR_USER_ID'] == actor.id.to_s

      admin = AdminUser.find_by(id: ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'])
      raise Denied unless admin && password.is_a?(String) && password.bytesize.between?(1, 256) &&
                          otp.is_a?(String) && /\A[0-9]{6}\z/.match?(otp)

      # Independent, explicitly enrolled local factor; never use the legacy AdminUser
      # two_factor_secret or the incomplete Devise OTP schema.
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
        unless payload['schema_version'] == 1 && TypedAdapters::REGISTRY.key?(payload['operation']) &&
               payload['environment'] == Rails.env.to_s && payload['task_id'] == task.id &&
               payload['assignment_id'] == assignment.id &&
               review.mission_control_assignment_id == assignment.id &&
               review.task_version == task.lock_version && plan.digest == BuildChangePlan.digest(payload)
          raise Conflict
        end

        operation = payload.fetch('operation')
        _, id_key, _, department, = TypedAdapters.definition(operation)
        raise Conflict unless task.department == department &&
                              payload[BuildChangePlan.proposal_review_key(id_key)] == review.id

        record = TypedAdapters.record(operation, payload.fetch(id_key), lock: true)
        raise Conflict unless BuildChangePlan.fresh?(plan)

        input = BuildChangePlan.parse(assignment.proposal)
        raise Conflict unless input['operation'] == operation && input[id_key] == record.id

        TypedAdapters.apply!(record, input, payload.fetch('changes'), admin: admin)

        receipt = MissionControlExecution.create!(mission_control_change_plan: plan, actor: actor,
                                                   admin_user: admin, digest: digest, reason: reason.strip)
        task.update!(status: 'done')
        MissionControlTaskEvent.create!(mission_control_task: task, actor: actor, task_version: task.lock_version,
                                        from_status: 'ready', to_status: 'done', reason: "Applied plan #{plan.id}: #{digest}")
        receipt
      end
    rescue ActiveRecord::RecordInvalid, BuildChangePlan::Invalid, TypedAdapters::Invalid
      raise Invalid
    rescue ActiveRecord::RecordNotFound, ActiveRecord::StaleObjectError
      raise Conflict
    end
  end
end
