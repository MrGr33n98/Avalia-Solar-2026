# frozen_string_literal: true

class MissionControlAuditLog < ApplicationRecord
  validates :correlation_id, presence: true, length: { maximum: 64 }
  validates :actor_type, presence: true, length: { maximum: 40 }
  validates :action, presence: true, length: { maximum: 120 }
  validates :risk_tier, inclusion: { in: MissionControl::RiskPolicy::TIERS }

  def readonly?
    persisted?
  end

  def safe_summary
    {
      id: id,
      correlation_id: correlation_id,
      actor_type: actor_type,
      actor_id: actor_id,
      action: action,
      resource_type: resource_type,
      resource_id: resource_id,
      risk_tier: risk_tier,
      status: status,
      details: MissionControl::SecretRedactor.redact_hash(details),
      created_at: created_at.iso8601
    }
  end
end

