# frozen_string_literal: true

module MissionControl
  # Closed-allowlist read-only inspector for all 86 ActiveAdmin resources, 14 Admin Hubs, and Buyer Intent diagnostics.
  class ResourceReader
    class InvalidResource < StandardError; end

    RESOURCES = {
      'achievement_badges' => { model: -> { AchievementBadge }, search: %i[slug name category], order: :id },
      'achievement_ledgers' => { model: -> { AchievementLedger }, search: %i[], order: :id },
      'admin_users' => { model: -> { AdminUser }, search: %i[email name], order: :id },
      'articles' => { model: -> { Article }, search: %i[title slug status], order: :id },
      'audit_logs' => { model: -> { AuditLog }, search: %i[action], order: :id },
      'badges' => { model: -> { Badge }, search: %i[name category_label], order: :id },
      'banner_addon_subscriptions' => { model: -> { BannerAddonSubscription }, search: %i[status], order: :id },
      'banner_addons' => { model: -> { BannerAddon }, search: %i[name code category], order: :id },
      'banner_audit_logs' => { model: -> { BannerAuditLog }, search: %i[status], order: :id },
      'banner_globals' => { model: -> { BannerGlobal }, search: %i[title link], order: :id },
      'banner_offers' => { model: -> { BannerOffer }, search: %i[name currency], order: :id },
      'banner_subscriptions' => { model: -> { BannerSubscription }, search: %i[status], order: :id },
      'banners' => { model: -> { Banner }, search: %i[title banner_type moderation_status], order: :id },
      'billing_admin_actions' => { model: -> { Billing::AdminAction }, search: %i[action_type], order: :id },
      'billing_company_subscriptions' => { model: -> { Billing::CompanySubscription }, search: %i[status], order: :id },
      'brands' => { model: -> { Brand }, search: %i[name slug status], order: :id },
      'campaign_reviews' => { model: -> { CampaignReview }, search: %i[title code status], order: :id },
      'campaigns' => { model: -> { Campaign }, search: %i[name], order: :id },
      'categories' => { model: -> { Category }, search: %i[name seo_url status kind], order: :id },
      'chat_insights' => { model: -> { ChatInsight }, search: %i[], order: :id },
      'chat_leads' => { model: -> { ChatLead }, search: %i[sales_status city state vertical], order: :id },
      'chat_sessions' => { model: -> { ChatSession }, search: %i[status], order: :id },
      'companies' => { model: -> { Company }, search: %i[name city state cnpj slug], order: :id },
      'company_access_requests' => { model: -> { CompanyAccessRequest }, search: %i[status], order: :id },
      'company_faqs' => { model: -> { CompanyFaq }, search: %i[question status], order: :id },
      'company_financing_offers' => { model: -> { CompanyFinancingOffer }, search: %i[name offer_type], order: :id },
      'company_financing_partners' => { model: -> { CompanyFinancingPartner }, search: %i[name partner_type], order: :id },
      'company_financing_profiles' => { model: -> { CompanyFinancingProfile }, search: %i[title status], order: :id },
      'company_hero_slides' => { model: -> { CompanyHeroSlide }, search: %i[status], order: :id },
      'company_materials' => { model: -> { CompanyMaterial }, search: %i[title status material_type], order: :id },
      'company_members' => { model: -> { CompanyMember }, search: %i[role status], order: :id },
      'company_products' => { model: -> { CompanyProduct }, search: %i[status relationship_type], order: :id },
      'company_projects' => { model: -> { CompanyProject }, search: %i[title status city state], order: :id },
      'company_sector_questions' => { model: -> { CompanySectorQuestion }, search: %i[prompt], order: :id },
      'company_services' => { model: -> { CompanyService }, search: %i[name slug status], order: :id },
      'content_lead_exports' => { model: -> { ContentLeadExport }, search: %i[status], order: :id },
      'content_lead_forms' => { model: -> { ContentLeadForm }, search: %i[name status], order: :id },
      'content_leads' => { model: -> { ContentLead }, search: %i[], order: :id },
      'content_moderation_decisions' => { model: -> { ContentModerationDecision }, search: %i[], order: :id },
      'contents' => { model: -> { Content }, search: %i[title format level], order: :id },
      'creator_leads' => { model: -> { CreatorLead }, search: %i[status], order: :id },
      'creator_tree_blocks' => { model: -> { CreatorTreeBlock }, search: %i[title block_type], order: :id },
      'digital_assets' => { model: -> { DigitalAsset }, search: %i[title kind status], order: :id },
      'downloadables' => { model: -> { Downloadable }, search: %i[title], order: :id },
      'faqs' => { model: -> { Faq }, search: %i[question category], order: :id },
      'feature_groups' => { model: -> { FeatureGroup }, search: %i[name], order: :id },
      'forum_answers' => { model: -> { ForumAnswer }, search: %i[status], order: :id },
      'forum_questions' => { model: -> { ForumQuestion }, search: %i[subject status], order: :id },
      'group_memberships' => { model: -> { GroupMembership }, search: %i[role status], order: :id },
      'groups' => { model: -> { Group }, search: %i[name slug status], order: :id },
      'knowledge_articles' => { model: -> { KnowledgeArticle }, search: %i[title slug status], order: :id },
      'lead_distributions' => { model: -> { LeadDistribution }, search: %i[status], order: :id },
      'lead_wizard_field_options' => { model: -> { LeadWizardFieldOption }, search: %i[label value], order: :id },
      'lead_wizard_fields' => { model: -> { LeadWizardField }, search: %i[key label field_type], order: :id },
      'lead_wizard_sections' => { model: -> { LeadWizardSection }, search: %i[key title], order: :id },
      'lead_wizard_versions' => { model: -> { LeadWizardVersion }, search: %i[status template_key], order: :id },
      'leads' => { model: -> { Lead }, search: %i[city state], order: :id },
      'localized_content_entries' => { model: -> { LocalizedContentEntry }, search: %i[entity_type locale status], order: :id },
      'market_company_presences' => { model: -> { MarketCompanyPresence }, search: %i[business_name business_slug market_code state_code city status], order: :id },
      'marketplace_proposals' => { model: -> { MarketplaceProposal }, search: %i[reference status], order: :id },
      'material_downloads' => { model: -> { MaterialDownload }, search: %i[], order: :id },
      'news_items' => { model: -> { NewsItem }, search: %i[title status], order: :id },
      'pending_changes' => { model: -> { PendingChange }, search: %i[change_type status], order: :id },
      'plans' => { model: -> { Plan }, search: %i[name], order: :id },
      'polls' => { model: -> { Poll }, search: %i[status], order: :id },
      'pricings' => { model: -> { Pricing }, search: %i[title state], order: :id },
      'product_accesses' => { model: -> { ProductAccess }, search: %i[status], order: :id },
      'product_offers' => { model: -> { ProductOffer }, search: %i[status], order: :id },
      'products' => { model: -> { Product }, search: %i[name sku status], order: :id },
      'recommendation_placements' => { model: -> { RecommendationPlacement }, search: %i[placement_type state_code], order: :id },
      'review_forms' => { model: -> { ReviewForm }, search: %i[name slug status], order: :id },
      'reviewer_profiles' => { model: -> { ReviewerProfile }, search: %i[profession company_name public_slug], order: :id },
      'reviewer_publication_comments' => { model: -> { ReviewerPublicationComment }, search: %i[], order: :id },
      'reviewer_publications' => { model: -> { ReviewerPublication }, search: %i[status], order: :id },
      'reviewer_solutions' => { model: -> { ReviewerSolution }, search: %i[name solution_type status], order: :id },
      'reviews' => { model: -> { Review }, search: %i[status verification_status], order: :id },
      'saas_leads' => { model: -> { SaasLead }, search: %i[status], order: :id },
      'sales_accounts' => { model: -> { SalesAccount }, search: %i[name segment status], order: :id },
      'sales_email_accounts' => { model: -> { ::Sales::EmailAccount }, search: %i[email provider connection_status], order: :id },
      'sales_email_messages' => { model: -> { ::Sales::EmailMessage }, search: %i[to_email from_email subject status], order: :id },
      'sales_email_suppressions' => { model: -> { ::Sales::EmailSuppression }, search: %i[email reason], order: :id },
      'sales_email_templates' => { model: -> { ::Sales::EmailTemplate }, search: %i[name subject_template status], order: :id },
      'sales_opportunities' => { model: -> { SalesOpportunity }, search: %i[name status], order: :id },
      'sales_tasks' => { model: -> { SalesTask }, search: %i[title status task_type], order: :id },
      'sector_ratings' => { model: -> { SectorRating }, search: %i[], order: :id },
      'seo_landing_pages' => { model: -> { SeoLandingPage }, search: %i[slug city_name state_abbr], order: :id },
      'sponsored_plans' => { model: -> { SponsoredPlan }, search: %i[], order: :id },
      'subscription_plans' => { model: -> { SubscriptionPlan }, search: %i[status], order: :id },
      'user_achievements' => { model: -> { UserAchievement }, search: %i[state], order: :id },
      'users' => { model: -> { User }, search: %i[role status], order: :id },
      'active_admin_comments' => { model: -> { ActiveAdmin::Comment }, search: %i[namespace resource_type], order: :id },
      'paper_trail_versions' => { model: -> { PaperTrail::Version }, search: %i[item_type event], order: :id }
    }.freeze

    INTENT_CATEGORIES = %w[
      profile pricing alternatives category compare
      sponsored licensed reference competitive product
    ].freeze

    def self.list(resource:, query: nil, page: 1, per_page: 20, filters: {})
      cfg = RESOURCES.fetch(resource.to_s) { raise InvalidResource }
      model = cfg[:model].call
      page = page.to_i.clamp(1, 10_000)
      per_page = per_page.to_i.clamp(1, 100)
      scope = model.order(cfg[:order] => :desc)

      if query.present? && cfg[:search].any?
        safe_q = "%#{ActiveRecord::Base.sanitize_sql_like(query.to_s.strip)}%"
        valid_cols = cfg[:search].select { |c| model.column_names.include?(c.to_s) }
        if valid_cols.any?
          clauses = valid_cols.map { |c| "#{model.table_name}.#{c}::text ILIKE :q" }.join(' OR ')
          scope = scope.where(clauses, q: safe_q)
        end
      end

      if filters.is_a?(Hash)
        filters.each do |k, v|
          next if v.blank?
          next unless %w[status moderation_status sales_status kind].include?(k.to_s) && model.column_names.include?(k.to_s)

          scope = scope.where(k => v.to_s)
        end
      end

      total = scope.count
      rows = scope.offset((page - 1) * per_page).limit(per_page).map do |record|
        SecretRedactor.redact_hash(record.attributes)
      end

      {
        resource: resource.to_s,
        items: rows,
        meta: { page: page, per_page: per_page, total: total },
        execution_enabled: false
      }
    end

    def self.show(resource:, id:)
      cfg = RESOURCES.fetch(resource.to_s) { raise InvalidResource }
      record = cfg[:model].call.find(id)
      {
        resource: resource.to_s,
        data: SecretRedactor.redact_hash(record.attributes),
        execution_enabled: false
      }
    end

    def self.hub_summary(hub:)
      case hub.to_s
      when 'dashboard'
        {
          hub: 'dashboard',
          companies_total: Company.count,
          companies_pending: Company.where(moderation_status: 'pending_review').count,
          products_total: Product.count,
          reviews_pending: Review.where(status: 'pending').count,
          pending_changes: PendingChange.where(status: 'pending').count,
          mission_tasks_open: MissionControlTask.where.not(status: %w[done cancelled compensated]).count
        }
      when 'buyer_intent'
        buyer_intent_diagnostics
      when 'global_markets'
        Markets::DomainReadiness.call
      else
        { hub: hub.to_s, available_resources: RESOURCES.keys.sort, note: 'Hub consolidado via Mission Control API' }
      end
    end

    def self.buyer_intent_diagnostics
      has_activities = ActiveRecord::Base.connection.data_source_exists?('intent_activities')
      counts = {}
      if has_activities
        INTENT_CATEGORIES.each do |kind|
          counts[kind] = ActiveRecord::Base.connection.select_value(
            ActiveRecord::Base.sanitize_sql_array(['SELECT COUNT(*) FROM intent_activities WHERE activity_type ILIKE ?', "%#{kind}%"])
          ).to_i
        end
      else
        INTENT_CATEGORIES.each { |kind| counts[kind] = 0 }
      end
      missing = counts.select { |_k, v| v.zero? }.keys
      {
        hub: 'buyer_intent',
        taxonomy: INTENT_CATEGORIES,
        event_counts: counts,
        missing_event_types: missing,
        instrumentation_ok: missing.empty?,
        fabricating_signals_prohibited: true
      }
    end
  end
end
