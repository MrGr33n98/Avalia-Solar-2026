# frozen_string_literal: true

class MissionControlAgentRun < ApplicationRecord
  STATUSES = %w[queued running succeeded failed cancelled timed_out].freeze

  belongs_to :mission_control_agent
  belongs_to :mission_control_task, optional: true
  belongs_to :mission_control_assignment, optional: true

  validates :status, inclusion: { in: STATUSES }
  validates :cost_cents, :tokens_used, numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  def safe_summary
    {
      id: id,
      agent_id: mission_control_agent_id,
      agent_slug: mission_control_agent&.slug,
      task_id: mission_control_task_id,
      assignment_id: mission_control_assignment_id,
      status: status,
      cost_cents: cost_cents,
      tokens_used: tokens_used,
      duration_ms: duration_ms,
      logs_excerpt: MissionControl::SecretRedactor.redact_string(logs_excerpt),
      error_message: MissionControl::SecretRedactor.redact_string(error_message),
      started_at: started_at&.iso8601,
      finished_at: finished_at&.iso8601,
      created_at: created_at.iso8601
    }
  end
end

