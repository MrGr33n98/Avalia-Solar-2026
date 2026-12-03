# frozen_string_literal: true

module MissionControl
  class TransitionTask
    class Conflict < StandardError; end
    class InvalidTransition < StandardError; end
    class Forbidden < StandardError; end

    # Backend-enforced task state machine preserving all existing #276-#284 transitions
    # and extending with Enterprise orchestration, approval, execution and recovery states.
    TRANSITIONS = {
      'backlog' => %w[planning ready cancelled].freeze,
      'planning' => %w[backlog ready blocked cancelled].freeze,
      'ready' => %w[planning assigned blocked cancelled].freeze,
      'assigned' => %w[in_progress ready blocked cancelled].freeze,
      'in_progress' => %w[proposal_ready ready blocked failed cancelled].freeze,
      'proposal_ready' => %w[under_review ready blocked cancelled].freeze,
      'under_review' => %w[approval_required approved ready blocked cancelled].freeze,
      'approval_required' => %w[approved blocked cancelled].freeze,
      'approved' => %w[queued executing cancelled].freeze,
      'queued' => %w[executing failed blocked cancelled].freeze,
      'executing' => %w[done failed compensation_required].freeze,
      'done' => %w[compensation_required].freeze,
      'failed' => %w[planning ready queued compensation_required cancelled].freeze,
      'blocked' => %w[planning ready cancelled].freeze,
      'cancelled' => [].freeze,
      'compensation_required' => %w[compensated failed].freeze,
      'compensated' => [].freeze
    }.freeze

    DEPENDENCY_GATED_STATES = %w[ready assigned in_progress queued executing].freeze

    def self.call(task:, actor:, target:, expected_version:, reason:)
      raise Forbidden unless actor&.admin?
      unless expected_version.is_a?(Integer) && expected_version >= 0 &&
             reason.is_a?(String) && reason.strip.present? && reason.length <= 500
        raise InvalidTransition
      end

      task.with_lock do
        raise Conflict unless task.lock_version == expected_version

        previous = task.status
        raise InvalidTransition unless TRANSITIONS.fetch(previous, []).include?(target)
        raise InvalidTransition if DEPENDENCY_GATED_STATES.include?(target) && !task.dependencies_satisfied?

        task.update!(status: target)
        MissionControlTaskEvent.create!(mission_control_task: task, actor: actor,
                                        task_version: task.lock_version, from_status: previous,
                                        to_status: target, reason: reason.strip)
        AuditLogger.log!(
          action: 'task.transition',
          actor: actor,
          resource: task,
          risk_tier: 'R2',
          details: { from_status: previous, to_status: target, version: task.lock_version }
        )
      end
      task
    end
  end
end
