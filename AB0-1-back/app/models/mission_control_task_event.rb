# frozen_string_literal: true

class MissionControlTaskEvent < ApplicationRecord
  belongs_to :mission_control_task
  belongs_to :actor, class_name: 'User'

  validates :reason, presence: true, length: { maximum: 500 }
  validates :task_version, numericality: { only_integer: true, greater_than: 0 }

  # Append-only na camada de aplicação; não é proteção contra DBA.
  def readonly?
    persisted?
  end

  def safe_summary
    { task_version: task_version, from_status: from_status, to_status: to_status,
      actor_id: actor_id, reason: reason, created_at: created_at.iso8601 }
  end
end
