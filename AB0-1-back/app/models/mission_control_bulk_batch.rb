# frozen_string_literal: true

class MissionControlBulkBatch < ApplicationRecord
  FORMATS = %w[csv json].freeze
  STATUSES = %w[
    validated previewed approved queued running paused
    completed completed_with_errors cancelled failed rolled_back
  ].freeze

  belongs_to :created_by, class_name: 'User'
  belongs_to :approved_by, class_name: 'User', optional: true
  has_many :mission_control_bulk_items, dependent: :destroy

  validates :operation, presence: true, length: { maximum: 120 }
  validates :source_format, inclusion: { in: FORMATS }
  validates :status, inclusion: { in: STATUSES }
  validates :batch_digest, format: { with: /\A[0-9a-f]{64}\z/ }, uniqueness: true
  validates :chunk_size, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: 500 }
  validates :max_concurrency, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: 10 }

  def safe_summary
    {
      id: id,
      operation: operation,
      source_format: source_format,
      status: status,
      batch_digest: batch_digest,
      total_items: total_items,
      processed_items: processed_items,
      succeeded_items: succeeded_items,
      failed_items: failed_items,
      duplicate_items: duplicate_items,
      chunk_size: chunk_size,
      max_concurrency: max_concurrency,
      created_by_id: created_by_id,
      approved_by_id: approved_by_id,
      approved_at: approved_at&.iso8601,
      started_at: started_at&.iso8601,
      finished_at: finished_at&.iso8601,
      report: report,
      created_at: created_at.iso8601
    }
  end
end

