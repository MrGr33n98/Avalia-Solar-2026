# frozen_string_literal: true

module MissionControl
  class AgentOrchestrator
    class Conflict < StandardError; end
    class Denied < StandardError; end
    class Invalid < StandardError; end

    INITIAL_AGENTS = [
      { slug: 'jev-curator', name: 'JEV Curator', executor: 'claude-code', department: 'companies', capabilities: %w[companies.audit company.update_seo_title company.update_seo_description company.update_profile] },
      { slug: 'company-agent', name: 'Company Agent', executor: 'claude-code', department: 'companies', capabilities: %w[companies.audit company.update_profile company.update_commercial_info] },
      { slug: 'product-agent', name: 'Product Agent', executor: 'claude-code', department: 'products', capabilities: %w[products.audit product.update_name product.update_seo_title product.update_seo_description] },
      { slug: 'category-agent', name: 'Category Agent', executor: 'internal', department: 'categories', capabilities: %w[categories.audit category.update_seo_title category.update_seo_description] },
      { slug: 'review-agent', name: 'Review Agent', executor: 'claude-code', department: 'reviews', capabilities: %w[reviews.audit review.request_analysis] },
      { slug: 'seo-agent', name: 'SEO Agent', executor: 'claude-code', department: 'seo', capabilities: %w[seo.audit seo_landing_page.update] },
      { slug: 'content-agent', name: 'Content Agent', executor: 'antigravity', department: 'content', capabilities: %w[content.audit article.create_draft article.update_content] },
      { slug: 'crm-agent', name: 'CRM Agent', executor: 'internal', department: 'crm', capabilities: %w[crm.audit chat_lead.qualify] },
      { slug: 'buyer-intent-agent', name: 'Buyer Intent Agent', executor: 'internal', department: 'analytics', capabilities: %w[analytics.buyer_intent_audit] },
      { slug: 'media-agent', name: 'Media Agent', executor: 'internal', department: 'media', capabilities: %w[media.audit media.duplicates] },
      { slug: 'quality-agent', name: 'Quality Agent', executor: 'antigravity', department: 'other', capabilities: %w[qa.audit] },
      { slug: 'security-agent', name: 'Security Agent', executor: 'internal', department: 'security', capabilities: %w[security.audit] },
      { slug: 'sre-agent', name: 'SRE Agent', executor: 'internal', department: 'infrastructure', capabilities: %w[sre.health_check] },
      { slug: 'workflow-agent', name: 'Workflow Agent', executor: 'internal', department: 'other', capabilities: %w[workflow.run] }
    ].freeze

    def self.seed_defaults!
      INITIAL_AGENTS.map do |attrs|
        MissionControlAgent.find_or_create_by!(slug: attrs[:slug]) do |agent|
          agent.assign_attributes(attrs.merge(status: 'active', version: '1.0.0'))
        end
      end
    end

    def self.register!(attrs:, actor:)
      raise Denied unless actor&.admin?

      agent = MissionControlAgent.create!(attrs)
      AuditLogger.log!(action: 'agent.register', actor: actor, resource: agent, risk_tier: 'R2',
                       details: { slug: agent.slug, executor: agent.executor, department: agent.department })
      agent
    end

    def self.set_status!(agent:, status:, actor:, reason: nil)
      raise Denied unless actor&.admin?
      raise Invalid unless MissionControlAgent::STATUSES.include?(status)

      agent.update!(status: status)
      AuditLogger.log!(action: "agent.#{status}", actor: actor, resource: agent, risk_tier: 'R3',
                       details: { reason: reason })
      agent
    end

    def self.record_heartbeat!(agent:, cost_cents: 0, tokens_used: 0)
      agent.with_lock do
        raise Denied unless agent.active?

        agent.update!(
          last_heartbeat_at: Time.current,
          spent_cents: agent.spent_cents + cost_cents.to_i.clamp(0, 100_000)
        )
      end
      agent
    end

    def self.enforce_quota_and_budget!(agent:)
      raise Denied unless agent.active?
      raise Conflict if agent.budget_remaining_cents <= 0 || agent.quota_remaining <= 0

      active_runs = agent.mission_control_agent_runs.where(status: %w[queued running]).count
      raise Conflict if active_runs >= agent.max_concurrency
    end

    def self.recover_expired_leases!(actor: nil)
      now = Time.current
      expired = MissionControlAssignment.where(status: 'claimed').where('lease_until < ?', now)
      recovered_ids = []
      expired.find_each do |assignment|
        assignment.with_lock do
          next unless assignment.status == 'claimed' && assignment.lease_until && assignment.lease_until < now

          assignment.update!(status: 'revoked', revoked_at: now)
          recovered_ids << assignment.id
        end
      end
      if recovered_ids.any?
        AuditLogger.log!(action: 'agent.recover_expired_leases', actor: actor || 'system',
                         risk_tier: 'R2', details: { assignment_ids: recovered_ids })
      end
      recovered_ids
    end
  end
end

