# frozen_string_literal: true

class MissionControlChangePlan < ApplicationRecord
  belongs_to :mission_control_assignment
  belongs_to :mission_control_proposal_review
  belongs_to :created_by, class_name: 'User'

  validates :payload, presence: true
  validates :digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :expires_at, presence: true

  def readonly?
    persisted?
  end

  def safe_summary
    { id: id, payload: payload, digest: digest, created_by_id: created_by_id,
      created_at: created_at.iso8601, expires_at: expires_at.iso8601,
      execution_authorized: false, preview_only: true }
  end
end
