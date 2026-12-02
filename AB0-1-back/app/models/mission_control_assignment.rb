# frozen_string_literal: true

require 'digest'
require 'securerandom'

class MissionControlAssignment < ApplicationRecord
  EXECUTORS = %w[claude-code antigravity internal].freeze
  STATUSES = %w[assigned claimed submitted revoked].freeze
  TOKEN_PATTERN = /\Amc_agent_[0-9a-f]{64}\z/

  belongs_to :mission_control_task
  belongs_to :assigned_by, class_name: 'User'
  validates :executor, inclusion: { in: EXECUTORS }
  validates :agent_name, presence: true, length: { maximum: 80 }
  validates :status, inclusion: { in: STATUSES }
  validates :token_digest, presence: true
  validates :expires_at, presence: true
  validates :task_version, numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  def self.digest(token)
    Digest::SHA256.hexdigest(token)
  end

  def self.authenticate(token)
    return unless token.is_a?(String) && TOKEN_PATTERN.match?(token)

    find_by(token_digest: digest(token))
  end

  def safe_summary
    { id: id, task_id: mission_control_task_id, executor: executor, agent_name: agent_name,
      task_version: task_version, status: status, assigned_by_id: assigned_by_id,
      expires_at: expires_at.iso8601, lease_until: lease_until&.iso8601,
      claimed_at: claimed_at&.iso8601, submitted_at: submitted_at&.iso8601,
      revoked_at: revoked_at&.iso8601, proposal_digest: proposal_digest }
  end
end
