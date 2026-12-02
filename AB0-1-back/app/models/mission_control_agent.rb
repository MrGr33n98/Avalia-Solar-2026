# frozen_string_literal: true

class MissionControlAgent < ApplicationRecord
  EXECUTORS = %w[claude-code antigravity internal].freeze
  STATUSES = %w[active paused revoked].freeze

  has_many :mission_control_agent_runs, dependent: :restrict_with_exception

  validates :slug, presence: true, uniqueness: true, length: { maximum: 80 },
                   format: { with: /\A[a-z0-9][a-z0-9_-]*\z/ }
  validates :name, presence: true, length: { maximum: 120 }
  validates :executor, inclusion: { in: EXECUTORS }
  validates :department, inclusion: { in: MissionControlTask::DEPARTMENTS }
  validates :status, inclusion: { in: STATUSES }
  validates :max_concurrency, numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: 50 }
  validates :budget_cents, :spent_cents, :daily_quota, :used_quota,
            numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  scope :active, -> { where(status: 'active') }

  def active?
    status == 'active'
  end

  def budget_remaining_cents
    [budget_cents - spent_cents, 0].max
  end

  def quota_remaining
    [daily_quota - used_quota, 0].max
  end

  def can_execute_capability?(capability)
    return false unless active?
    return true if capabilities.blank?

    capabilities.include?(capability.to_s) || capabilities.include?('*')
  end

  def safe_summary
    {
      id: id,
      slug: slug,
      name: name,
      executor: executor,
      department: department,
      capabilities: capabilities,
      access_scope: access_scope,
      tool_policy: tool_policy,
      status: status,
      version: version,
      last_heartbeat_at: last_heartbeat_at&.iso8601,
      max_concurrency: max_concurrency,
      budget_cents: budget_cents,
      spent_cents: spent_cents,
      budget_remaining_cents: budget_remaining_cents,
      daily_quota: daily_quota,
      used_quota: used_quota,
      quota_remaining: quota_remaining,
      created_at: created_at.iso8601
    }
  end
end

