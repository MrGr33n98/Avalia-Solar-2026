# frozen_string_literal: true

class MissionControlWorkflowRun < ApplicationRecord
  STATUSES = %w[pending running paused completed failed cancelled].freeze

  belongs_to :mission_control_workflow
  belongs_to :triggered_by, class_name: 'User', optional: true

  validates :status, inclusion: { in: STATUSES }

  def safe_summary
    {
      id: id,
      workflow_id: mission_control_workflow_id,
      workflow_name: mission_control_workflow&.name,
      workflow_version: mission_control_workflow&.version,
      triggered_by_id: triggered_by_id,
      status: status,
      trigger_source: trigger_source,
      step_states: step_states,
      started_at: started_at&.iso8601,
      finished_at: finished_at&.iso8601,
      error_message: MissionControl::SecretRedactor.redact_string(error_message),
      created_at: created_at.iso8601
    }
  end
end

