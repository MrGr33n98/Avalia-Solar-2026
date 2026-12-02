# frozen_string_literal: true

class MissionControlCronRun < ApplicationRecord
  STATUSES = %w[queued running succeeded failed skipped_misfire killed].freeze

  belongs_to :mission_control_cron_job
  belongs_to :mission_control_workflow_run, optional: true

  validates :status, inclusion: { in: STATUSES }
  validates :scheduled_for, presence: true

  def safe_summary
    {
      id: id,
      cron_job_id: mission_control_cron_job_id,
      workflow_run_id: mission_control_workflow_run_id,
      status: status,
      scheduled_for: scheduled_for.iso8601,
      started_at: started_at&.iso8601,
      finished_at: finished_at&.iso8601,
      error_message: MissionControl::SecretRedactor.redact_string(error_message),
      created_at: created_at.iso8601
    }
  end
end

