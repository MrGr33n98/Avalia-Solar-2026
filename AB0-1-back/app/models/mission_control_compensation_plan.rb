# frozen_string_literal: true

class MissionControlCompensationPlan < ApplicationRecord
  STATUSES = %w[pending approved applied rejected blocked_irreversible].freeze

  belongs_to :mission_control_execution
  belongs_to :mission_control_snapshot
  belongs_to :created_by, class_name: 'User'
  belongs_to :approved_by, class_name: 'User', optional: true
  belongs_to :admin_user, optional: true

  validates :status, inclusion: { in: STATUSES }
  validates :digest, format: { with: /\A[0-9a-f]{64}\z/ }

  def safe_summary
    {
      id: id,
      execution_id: mission_control_execution_id,
      snapshot_id: mission_control_snapshot_id,
      status: status,
      stale_record_detected: stale_record_detected,
      compensation_changes: compensation_changes,
      digest: digest,
      reason: reason,
      receipt_digest: receipt_digest,
      created_by_id: created_by_id,
      approved_by_id: approved_by_id,
      applied_at: applied_at&.iso8601,
      created_at: created_at.iso8601
    }
  end
end

