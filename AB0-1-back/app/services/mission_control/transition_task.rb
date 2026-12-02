# frozen_string_literal: true

module MissionControl
  class TransitionTask
    class Conflict < StandardError; end
    class InvalidTransition < StandardError; end
    class Forbidden < StandardError; end

    # Planejamento humano apenas. Nenhum estado autoriza executar, aprovar ou publicar.
    TRANSITIONS = {
      'backlog' => %w[planning cancelled].freeze,
      'planning' => %w[backlog ready blocked cancelled].freeze,
      'ready' => %w[planning blocked cancelled].freeze,
      'blocked' => %w[planning cancelled].freeze,
      'cancelled' => [].freeze
    }.freeze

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

        task.update!(status: target)
        MissionControlTaskEvent.create!(mission_control_task: task, actor: actor,
                                        task_version: task.lock_version, from_status: previous,
                                        to_status: target, reason: reason.strip)
      end
      task
    end
  end
end
