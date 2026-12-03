# frozen_string_literal: true

class MissionControlTaskDependency < ApplicationRecord
  belongs_to :task, class_name: 'MissionControlTask'
  belongs_to :depends_on_task, class_name: 'MissionControlTask'

  validates :depends_on_task_id, uniqueness: { scope: :task_id }
  validate :no_self_or_cycle_dependency

  private

  def no_self_or_cycle_dependency
    return if task_id.blank? || depends_on_task_id.blank?

    if task_id == depends_on_task_id
      errors.add(:depends_on_task_id, 'cannot reference self')
      return
    end

    visited = {}
    queue = [depends_on_task_id]
    while queue.any?
      current = queue.shift
      next if visited[current]

      if current == task_id
        errors.add(:depends_on_task_id, 'creates a dependency cycle')
        return
      end
      visited[current] = true
      queue.concat(self.class.where(task_id: current).pluck(:depends_on_task_id))
    end
  end
end

