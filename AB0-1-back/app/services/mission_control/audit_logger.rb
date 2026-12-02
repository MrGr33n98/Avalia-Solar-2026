# frozen_string_literal: true

require 'securerandom'

module MissionControl
  class AuditLogger
    def self.log!(action:, actor: nil, resource: nil, risk_tier: 'R0', status: 'ok', details: {}, correlation_id: nil, ip_address: nil)
      cid = correlation_id.presence || Thread.current[:mission_control_correlation_id].presence || SecureRandom.uuid
      actor_type, actor_id = resolve_actor(actor)
      resource_type, resource_id = resolve_resource(resource)
      sanitized = SecretRedactor.redact_hash(details.is_a?(Hash) ? details : { value: details.to_s })

      record = MissionControlAuditLog.create!(
        correlation_id: cid.to_s.slice(0, 64),
        actor_type: actor_type,
        actor_id: actor_id,
        action: action.to_s.slice(0, 120),
        resource_type: resource_type,
        resource_id: resource_id,
        risk_tier: RiskPolicy.valid_tier?(risk_tier) ? risk_tier.to_s : 'R0',
        status: status.to_s.slice(0, 30),
        details: sanitized,
        ip_address: ip_address&.to_s&.slice(0, 45)
      )

      Rails.logger.info(
        {
          event: 'mission_control.audit',
          correlation_id: record.correlation_id,
          actor_type: record.actor_type,
          actor_id: record.actor_id,
          action: record.action,
          resource_type: record.resource_type,
          resource_id: record.resource_id,
          risk_tier: record.risk_tier,
          status: record.status
        }.to_json
      )
      record
    end

    def self.resolve_actor(actor)
      case actor
      when nil then ['system', nil]
      when String then [actor.slice(0, 40), nil]
      else [actor.class.name.slice(0, 40), actor.try(:id)]
      end
    end

    def self.resolve_resource(resource)
      return [nil, nil] if resource.nil?
      return [resource.slice(0, 80), nil] if resource.is_a?(String)

      [resource.class.name.slice(0, 80), resource.try(:id)]
    end
  end
end

