# frozen_string_literal: true

class MissionControlDeadLetter < ApplicationRecord
  SOURCE_TYPES = %w[execution bulk_item workflow_run cron_run agent_run].freeze
  STATUSES = %w[pending retrying resolved exhausted cancelled].freeze

  belongs_to :resolved_by, class_name: 'User', optional: true

  validates :source_type, inclusion: { in: SOURCE_TYPES }
  validates :source_id, numericality: { only_integer: true, greater_than: 0 }
  validates :idempotency_key, presence: true, uniqueness: true
  validates :operation, presence: true
  validates :status, inclusion: { in: STATUSES }

  def eligible_for_retry?
    %w[pending retrying].include?(status) && retry_count < max_retries
  end

  def safe_summary
    {
      id: id,
      source_type: source_type,
      source_id: source_id,
      idempotency_key: idempotency_key,
      operation: operation,
      error_class: error_class,
      error_message: MissionControl::SecretRedactor.redact_string(error_message),
      retry_count: retry_count,
      max_retries: max_retries,
      eligible_for_retry: eligible_for_retry?,
      next_retry_at: next_retry_at&.iso8601,
      status: status,
      resolved_by_id: resolved_by_id,
      resolved_at: resolved_at&.iso8601,
      created_at: created_at.iso8601
    }
  end
end

