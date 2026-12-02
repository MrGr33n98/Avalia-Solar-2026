# frozen_string_literal: true

class MissionControlProposalReview < ApplicationRecord
  DECISIONS = %w[accepted rejected].freeze

  belongs_to :mission_control_assignment
  belongs_to :reviewed_by, class_name: 'User'
  validates :decision, inclusion: { in: DECISIONS }
  validates :reason, presence: true, length: { maximum: 500 }
  validates :proposal_digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :task_version, numericality: { only_integer: true, greater_than_or_equal_to: 0 }

  # Histórico append-only para aplicação; não protege contra acesso direto ao banco.
  def readonly?
    persisted?
  end

  def safe_summary
    { decision: decision, reviewed_by_id: reviewed_by_id, reason: reason,
      task_version: task_version, proposal_digest: proposal_digest, reviewed_at: created_at.iso8601,
      execution_authorized: false }
  end
end
