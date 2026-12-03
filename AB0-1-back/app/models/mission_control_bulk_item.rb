# frozen_string_literal: true

class MissionControlBulkItem < ApplicationRecord
  STATUSES = %w[pending duplicate invalid succeeded failed skipped compensated].freeze

  belongs_to :mission_control_bulk_batch

  validates :row_number, numericality: { only_integer: true, greater_than: 0 }
  validates :idempotency_key, presence: true, uniqueness: { scope: :mission_control_bulk_batch_id }
  validates :status, inclusion: { in: STATUSES }

  def safe_summary
    {
      id: id,
      batch_id: mission_control_bulk_batch_id,
      row_number: row_number,
      idempotency_key: idempotency_key,
      target_id: target_id,
      status: status,
      diff_preview: diff_preview,
      error_code: error_code,
      error_message: error_message,
      processed_at: processed_at&.iso8601
    }
  end
end

