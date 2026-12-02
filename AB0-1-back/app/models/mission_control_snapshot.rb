# frozen_string_literal: true

class MissionControlSnapshot < ApplicationRecord
  belongs_to :mission_control_execution, optional: true
  belongs_to :mission_control_bulk_item, optional: true

  validates :record_type, presence: true, length: { maximum: 80 }
  validates :record_id, numericality: { only_integer: true, greater_than: 0 }
  validates :reversibility, inclusion: { in: MissionControl::RiskPolicy::REVERSIBILITIES }

  def safe_summary
    {
      id: id,
      execution_id: mission_control_execution_id,
      bulk_item_id: mission_control_bulk_item_id,
      record_type: record_type,
      record_id: record_id,
      reversibility: reversibility,
      before_state: MissionControl::SecretRedactor.redact_hash(before_state),
      after_state: MissionControl::SecretRedactor.redact_hash(after_state),
      recorded_updated_at: recorded_updated_at&.iso8601(6),
      created_at: created_at.iso8601
    }
  end
end

