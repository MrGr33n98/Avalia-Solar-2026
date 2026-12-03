# frozen_string_literal: true

class MissionControlCronJob < ApplicationRecord
  MISFIRE_POLICIES = %w[skip run_once].freeze

  belongs_to :mission_control_workflow, optional: true
  belongs_to :created_by, class_name: 'User'
  has_many :mission_control_cron_runs, dependent: :destroy

  validates :name, presence: true, uniqueness: true, length: { maximum: 120 },
                   format: { with: /\A[a-z0-9][a-z0-9_-]*\z/ }
  validates :cron_expression, presence: true, length: { maximum: 80 }
  validates :timezone, presence: true, length: { maximum: 60 }
  validates :lock_key, presence: true, uniqueness: true, length: { maximum: 120 }
  validates :misfire_policy, inclusion: { in: MISFIRE_POLICIES }
  validates :max_concurrency, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: 5 }
  validates :budget_limit_cents, :spent_cents, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validate :validate_cron_and_timezone

  def safe_summary
    {
      id: id,
      name: name,
      cron_expression: cron_expression,
      timezone: timezone,
      workflow_id: mission_control_workflow_id,
      operation: operation,
      enabled: enabled,
      kill_switch: kill_switch,
      misfire_policy: misfire_policy,
      max_concurrency: max_concurrency,
      budget_limit_cents: budget_limit_cents,
      spent_cents: spent_cents,
      last_run_at: last_run_at&.iso8601,
      next_run_at: next_run_at&.iso8601,
      created_at: created_at.iso8601
    }
  end

  private

  def validate_cron_and_timezone
    unless MissionControl::CronParser.valid?(cron_expression)
      errors.add(:cron_expression, 'is not a valid 5-field cron expression')
    end

    if ActiveSupport::TimeZone[timezone.to_s].nil?
      errors.add(:timezone, 'is not a recognized timezone')
    end
  end
end

