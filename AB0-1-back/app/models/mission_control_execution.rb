# frozen_string_literal: true

class MissionControlExecution < ApplicationRecord
  belongs_to :mission_control_change_plan
  belongs_to :actor, class_name: 'User'
  belongs_to :admin_user
  validates :digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :reason, presence: true, length: { maximum: 500 }

  def readonly?
    persisted?
  end

  def safe_summary
    { id: id, plan_id: mission_control_change_plan_id, digest: digest,
      actor_id: actor_id, status: 'done', created_at: created_at.iso8601 }
  end
end
