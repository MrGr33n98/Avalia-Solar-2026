# frozen_string_literal: true

require 'csv'

module MissionControl
  # Discovers and classifies 100% of ActiveAdmin resources, pages, CRUD, member, collection, and batch actions.
  class AdminParityMatrix
    ADAPTER_ACTION_MAP = {
      'Company#approve' => ['company.approve', 'R3', 'Moderation#approve!'],
      'Company#reject' => ['company.reject', 'R3', 'Moderation#reject!'],
      'Company#suspend' => ['company.suspend', 'R3', 'Company#update!'],
      'Company#geocodificar' => ['company.geocode', 'R2', 'GeocodeCompanyJob'],
      'Company#materials' => ['resource.read', 'R0', 'MissionControl::ResourceReader'],
      'Company#import_csv' => ['bulk.company.create', 'R3', 'MissionControl::BulkEngine'],
      'Company#batch:approve' => ['bulk.company.approve', 'R3', 'MissionControl::BulkEngine'],
      'Company#batch:ativar' => ['bulk.company.approve', 'R3', 'MissionControl::BulkEngine'],
      'Company#batch:reject_with_reason' => ['bulk.company.reject', 'R3', 'MissionControl::BulkEngine'],
      'Company#rollback' => ['recovery.rollback', 'R4', 'MissionControl::RecoveryEngine'],
      'Product#toggle_featured' => ['product.toggle_featured', 'R2', 'Product#update!'],
      'Category#publish_revision' => ['category.publish_revision', 'R3', 'CategoryEditorial::PublishRevision'],
      'Category#rollback_revision' => ['category.rollback_revision', 'R3', 'CategoryEditorial::RollbackRevision'],
      'Category#import_csv' => ['bulk.category.create', 'R3', 'MissionControl::BulkEngine'],
      'Review#approve' => ['review.approve', 'R3', 'ReviewDecisionService#approve!'],
      'Review#reject' => ['review.reject', 'R3', 'ReviewDecisionService#reject!'],
      'Review#analyze' => ['review.request_analysis', 'R2', 'Review#update!'],
      'Review#verify_manual' => ['review.verify_manual', 'R3', 'Reviews::WorkflowService#verify!'],
      'Review#review_verification' => ['review.review_verification', 'R2', 'Reviews::WorkflowService#verify!'],
      'Review#reject_verification' => ['review.reject_verification', 'R3', 'Reviews::WorkflowService#verify!'],
      'Review#approve_media' => ['review.approve_media', 'R3', 'ReviewMedium#update!'],
      'Review#reject_media' => ['review.reject_media', 'R3', 'ReviewMedium#update!'],
      'Review#batch:approve' => ['bulk.review.approve', 'R3', 'MissionControl::BulkEngine'],
      'Review#batch:reject' => ['bulk.review.reject', 'R3', 'MissionControl::BulkEngine'],
      'ChatLead#change_status' => ['chat_lead.qualify', 'R2', 'ChatLead#change_status!'],
      'CompanyService#approve' => ['company_service.approve', 'R3', 'CompanyService#update!'],
      'CompanyService#suspend' => ['company_service.suspend', 'R3', 'CompanyService#update!'],
      'CompanyMaterial#approve' => ['company_material.approve', 'R3', 'CompanyMaterials::ModerationService'],
      'CompanyMaterial#reject' => ['company_material.reject', 'R3', 'CompanyMaterials::ModerationService'],
      'CompanyMaterial#request_changes' => ['company_material.request_changes', 'R2', 'CompanyMaterial#update!'],
      'CompanyMaterial#submit_for_review' => ['company_material.submit_for_review', 'R2', 'CompanyMaterial#update!'],
      'CompanyMaterial#archive' => ['company_material.archive', 'R2', 'CompanyMaterial#update!'],
      'CompanyHeroSlide#submit' => ['company_hero_slide.submit', 'R2', 'CompanyHeroSlide#update!'],
      'CompanyHeroSlide#approve' => ['company_hero_slide.approve', 'R3', 'CompanyHeroSlide#update!'],
      'CompanyHeroSlide#reject' => ['company_hero_slide.reject', 'R3', 'CompanyHeroSlide#update!'],
      'CompanyHeroSlide#archive' => ['company_hero_slide.archive', 'R2', 'CompanyHeroSlide#update!'],
      'CompanyProject#approve' => ['company_project.approve', 'R3', 'CompanyProject#update!'],
      'CompanyProject#reject' => ['company_project.reject', 'R3', 'CompanyProject#update!'],
      'CompanyProject#request_changes' => ['company_project.request_changes', 'R2', 'CompanyProject#update!'],
      'CompanyMember#rollback' => ['company_member.rollback', 'R3', 'CompanyMember#update!'],
      'CompanyAccessRequest#approve' => ['company_access_request.approve', 'R3', 'CompanyClaims::DecideRequest'],
      'CompanyAccessRequest#reject' => ['company_access_request.reject', 'R3', 'CompanyClaims::DecideRequest'],
      'PendingChange#approve' => ['pending_change.approve', 'R3', 'PendingChange#apply_changes!'],
      'PendingChange#reject' => ['pending_change.reject', 'R2', 'PendingChange#update!'],
      'Banner#approve' => ['banner.approve', 'R3', 'Banner#approve!'],
      'Banner#reject' => ['banner.reject', 'R3', 'Banner#reject!'],
      'BannerAddonSubscription#activate' => ['banner_addon_subscription.activate', 'R3', 'BannerAddonSubscription#update!'],
      'BannerAddonSubscription#cancel' => ['banner_addon_subscription.cancel', 'R3', 'BannerAddonSubscription#update!'],
      'BannerAddonSubscription#refund' => ['banner_addon_subscription.refund', 'R4', 'BannerAddonSubscription#update!'],
      'BannerAddonSubscription#extend_period' => ['banner_addon_subscription.extend_period', 'R3', 'BannerAddonSubscription#update!'],
      'BannerAuditLog#resolve' => ['banner_audit_log.resolve', 'R2', 'BannerAuditLog#update!'],
      'DigitalAsset#approve' => ['digital_asset.approve', 'R3', 'DigitalAsset#update!'],
      'DigitalAsset#quarantine' => ['digital_asset.quarantine', 'R3', 'DigitalAsset#update!'],
      'Group#delete_avatar' => ['group.delete_avatar', 'R3', 'ActiveStorage::Attachment#purge'],
      'Group#delete_hero_image' => ['group.delete_hero_image', 'R3', 'ActiveStorage::Attachment#purge'],
      'User#approve' => ['user.approve', 'R4', 'User#update!'],
      'User#reject' => ['user.reject', 'R4', 'User#update!'],
      'User#batch:aprovar' => ['bulk.user.approve', 'R4', 'MissionControl::BulkEngine'],
      'UserAchievement#revoke' => ['user_achievement.revoke', 'R3', 'UserAchievement#revoke!'],
      'UserAchievement#reinstate' => ['user_achievement.reinstate', 'R3', 'UserAchievement#reinstate!'],
      'UserAchievement#manual_grant' => ['user_achievement.manual_grant', 'R3', 'UserAchievement#create!'],
      'LeadWizardVersion#publish' => ['lead_wizard_version.publish', 'R3', 'LeadWizardVersion#update!'],
      'LeadWizardVersion#archive' => ['lead_wizard_version.archive', 'R3', 'LeadWizardVersion#update!'],
      'LeadWizardVersion#clone_draft' => ['lead_wizard_version.clone_draft', 'R2', 'LeadWizardVersion#create!'],
      'LocalizedContentEntry#publish' => ['localized_content_entry.publish', 'R3', 'LocalizedContent::Workflow'],
      'LocalizedContentEntry#revoke' => ['localized_content_entry.revoke', 'R3', 'LocalizedContent::Workflow'],
      'MarketplaceProposal#close_after_selection' => ['marketplace_proposal.close_after_selection', 'R3', 'MarketplaceProposal#update!'],
      'NewsItem#publish' => ['news_item.publish', 'R3', 'NewsItem#publish!'],
      'Poll#publish' => ['poll.publish', 'R3', 'Poll#publish!'],
      'RecommendationPlacement#preview' => ['resource.read', 'R0', 'MissionControl::ResourceReader'],
      'SeoLandingPage#generate_capitals' => ['seo_landing_page.generate_capitals', 'R2', 'SeoLandingPage#find_or_create_by!'],
      'CreatorLead#mark_contacted' => ['creator_lead.mark_contacted', 'R2', 'CreatorLead#update!'],
      'CreatorLead#mark_qualified' => ['creator_lead.mark_qualified', 'R2', 'CreatorLead#update!'],
      'ReviewerPublication#publish' => ['reviewer_publication.publish', 'R3', 'ReviewerPublication#publish!'],
      'ReviewerPublication#archive' => ['reviewer_publication.archive', 'R2', 'ReviewerPublication#update!'],
      'ReviewerPublicationComment#hide' => ['reviewer_publication_comment.hide', 'R2', 'ReviewerPublicationComment#update!'],
      'ReviewerPublicationComment#unhide' => ['reviewer_publication_comment.unhide', 'R2', 'ReviewerPublicationComment#update!'],
      'ReviewerSolution#verify' => ['reviewer_solution.verify', 'R3', 'ReviewerSolution#update!'],
      'ReviewerSolution#reject' => ['reviewer_solution.reject', 'R3', 'ReviewerSolution#update!'],
      'ReviewerSolution#deactivate' => ['reviewer_solution.deactivate', 'R3', 'ReviewerSolution#update!'],
      'Billing::CompanySubscription#sync_stripe' => ['billing_subscription.sync_stripe', 'R4', 'Billing::AdminSubscriptionService'],
      'Billing::CompanySubscription#mark_enterprise' => ['billing_subscription.mark_enterprise', 'R4', 'Billing::AdminSubscriptionService'],
      'Billing::CompanySubscription#force_downgrade' => ['billing_subscription.force_downgrade', 'R4', 'Billing::AdminSubscriptionService'],
      'Billing::CompanySubscription#cancel_at_period_end' => ['billing_subscription.cancel_at_period_end', 'R4', 'Billing::AdminSubscriptionService'],
      'SubscriptionPlan#batch:ativar' => ['subscription_plan.activate', 'R4', 'SubscriptionPlan#update!'],
      'SubscriptionPlan#batch:expirar' => ['subscription_plan.expire', 'R4', 'SubscriptionPlan#update!']
    }.freeze

    RESOURCE_READER_KEYS = {
      'AdminUser' => 'admin_users',
      'AuditLog' => 'audit_logs',
      'Billing::AdminAction' => 'billing_admin_actions',
      'Billing::CompanySubscription' => 'billing_company_subscriptions',
      'Comment' => 'active_admin_comments',
      'Version' => 'paper_trail_versions'
    }.freeze

    EXCLUDED_MUTATION_RESOURCES = %w[AdminUser Comment Lead].freeze

    def self.call
      rows = []
      ActiveAdmin.application.namespaces[:admin].resources.each do |res|
        if res.is_a?(ActiveAdmin::Page)
          rows << build_page_row(res)
        elsif res.is_a?(ActiveAdmin::Resource)
          rows.concat(build_resource_rows(res))
        end
      end
      rows.sort_by! { |r| [r[:resource], r[:action]] }

      total = rows.length
      classified = rows.count { |r| r[:status].present? }
      required = rows.reject { |r| %w[NOT_APPLICABLE EXCLUDED_BY_POLICY BLOCKED].include?(r[:status]) }
      implemented = required.count { |r| r[:status] == 'IMPLEMENTED' }

      {
        schema_version: 2,
        inventory_type: 'activeadmin_parity_matrix',
        discovered_actions: total,
        classified_actions: classified,
        inventory_coverage_percent: total.positive? ? ((classified.to_f / total) * 100).round(2) : 0.0,
        required_authorized_actions: required.length,
        validated_implementations: implemented,
        authorized_functional_coverage_percent: required.any? ? ((implemented.to_f / required.length) * 100).round(2) : 0.0,
        rows: rows
      }
    end

    def self.to_csv
      data = call
      headers = %w[
        resource action route domain_service cli_command tui_screen adapter
        risk_level authorization approval_required mfa_required test_coverage
        rollback_supported status evidence exception_reason
      ]
      CSV.generate(headers: true) do |csv|
        csv << headers
        data[:rows].each { |row| csv << headers.map { |h| row[h.to_sym] } }
      end
    end

    def self.build_page_row(page)
      {
        resource: "Page:#{page.name}",
        action: 'index',
        route: "/admin/#{page.name.parameterize(separator: '_')}",
        domain_service: 'MissionControl::ResourceReader.hub_summary',
        cli_command: "avalia mission hub #{page.name.parameterize(separator: '_')}",
        tui_screen: 'CommandCenter',
        adapter: 'resource.hub_summary',
        risk_level: 'R0',
        authorization: 'AdminUser/OperatorJWT',
        approval_required: false,
        mfa_required: false,
        test_coverage: 'mission_control_parity_spec.rb',
        rollback_supported: false,
        status: 'IMPLEMENTED',
        evidence: 'ResourceReader#hub_summary',
        exception_reason: ''
      }
    end

    def self.build_resource_rows(res)
      name = res.resource_name.name
      rows = []
      res.defined_actions.each { |act| rows << classify_standard_action(name, act.to_s) }
      res.member_actions.each { |ma| rows << classify_custom_action(name, ma.name.to_s, 'member') }
      res.collection_actions.each { |ca| rows << classify_custom_action(name, ca.name.to_s, 'collection') }
      res.batch_actions.each { |ba| rows << classify_custom_action(name, "batch:#{ba.sym}", 'batch') }
      rows
    end

    def self.reader_key_for(resource)
      RESOURCE_READER_KEYS.fetch(resource) { resource.tableize.tr('/', '_') }
    end

    def self.classify_standard_action(resource, action)
      key = reader_key_for(resource)
      readable = ResourceReader::RESOURCES.key?(key)
      case action
      when 'index', 'show'
        {
          resource: resource, action: action, route: "/admin/#{key}",
          domain_service: readable ? 'MissionControl::ResourceReader' : 'AdminController',
          cli_command: readable ? "avalia resource #{action == 'index' ? 'list' : 'show'} #{key}" : 'N/A',
          tui_screen: 'ResourceInspector', adapter: readable ? "resource.#{action}" : 'none',
          risk_level: 'R0', authorization: 'AdminUser/OperatorJWT',
          approval_required: false, mfa_required: false,
          test_coverage: readable ? 'mission_control_parity_spec.rb' : 'none',
          rollback_supported: false,
          status: readable ? 'IMPLEMENTED' : 'PARTIAL',
          evidence: readable ? 'ResourceReader' : 'ActiveAdmin read-only fallback',
          exception_reason: readable ? '' : 'Unmapped read resource'
        }
      when 'new', 'edit'
        {
          resource: resource, action: action, route: "/admin/#{key}/#{action}",
          domain_service: 'UI Form View', cli_command: 'N/A (CLI uses create/update flags)',
          tui_screen: 'PlanInspector', adapter: 'none', risk_level: 'R0',
          authorization: 'AdminUser', approval_required: false, mfa_required: false,
          test_coverage: 'covered_by_create_update', rollback_supported: false,
          status: 'NOT_APPLICABLE', evidence: 'HTML form view only',
          exception_reason: "ActiveAdmin HTML form GET view; mutation covered by #{action == 'new' ? 'create' : 'update'}"
        }
      when 'destroy'
        {
          resource: resource, action: 'destroy', route: "/admin/#{key}/:id",
          domain_service: 'PROHIBITED_HARD_DELETE',
          cli_command: 'BLOCKED (use archive/suspend/revoke adapter)',
          tui_screen: 'Executions', adapter: 'BLOCKED',
          risk_level: 'BLOCKED', authorization: 'Denied by policy',
          approval_required: false, mfa_required: false,
          test_coverage: 'mission_control_security_spec.rb', rollback_supported: false,
          status: 'EXCLUDED_BY_POLICY',
          evidence: 'Security Policy §4.4 / §19',
          exception_reason: 'Hard deletion prohibited via CLI/agents; replaced by safe archive/suspend/revoke workflows'
        }
      else # create, update
        if EXCLUDED_MUTATION_RESOURCES.include?(resource)
          return {
            resource: resource, action: action, route: "/admin/#{key}",
            domain_service: 'PROHIBITED', cli_command: 'BLOCKED',
            tui_screen: 'N/A', adapter: 'BLOCKED', risk_level: 'BLOCKED',
            authorization: 'Denied', approval_required: false, mfa_required: false,
            test_coverage: 'mission_control_security_spec.rb', rollback_supported: false,
            status: 'EXCLUDED_BY_POLICY', evidence: 'Security Policy §4.4',
            exception_reason: "#{resource} #{action} excluded from agent/CLI parity (admin elevation, internal comments, or consumer lead fabrication)"
          }
        end

        has_adapter = Adapters::Catalog::OPERATIONS.values.any? { |op| op[:model_name] == resource }
        {
          resource: resource, action: action, route: "/admin/#{key}",
          domain_service: has_adapter ? 'MissionControl::TypedAdapters' : 'ActiveAdmin',
          cli_command: has_adapter ? "avalia mission plan-build (#{key})" : 'ActiveAdmin',
          tui_screen: 'PlanInspector', adapter: has_adapter ? 'TypedAdapters' : 'none',
          risk_level: 'R2', authorization: 'AdminUser+OperatorJWT+Approval',
          approval_required: true, mfa_required: true,
          test_coverage: has_adapter ? 'mission_control_adapters_spec.rb' : 'none',
          rollback_supported: true,
          status: has_adapter ? 'IMPLEMENTED' : 'PARTIAL',
          evidence: has_adapter ? 'TypedAdapters::Catalog' : 'Pending typed schema',
          exception_reason: has_adapter ? '' : 'Auxiliary table pending schema'
        }
      end
    end

    def self.classify_custom_action(resource, action, kind)
      lookup = "#{resource}##{action}"
      if action == 'batch:destroy'
        return {
          resource: resource, action: action, route: "/admin/#{resource.tableize}/batch_action",
          domain_service: 'PROHIBITED', cli_command: 'BLOCKED', tui_screen: 'N/A',
          adapter: 'BLOCKED', risk_level: 'BLOCKED', authorization: 'Denied',
          approval_required: false, mfa_required: false, test_coverage: 'mission_control_security_spec.rb',
          rollback_supported: false, status: 'EXCLUDED_BY_POLICY',
          evidence: 'Bulk hard-destroy disabled for CLI/agents',
          exception_reason: 'Batch hard delete prohibited by safety policy (§4.4)'
        }
      end

      if action.in?(%w[upload_csv import_csv_form import_json])
        return {
          resource: resource, action: action, route: "/admin/#{resource.tableize}/#{action}",
          domain_service: 'UI Form View', cli_command: 'avalia bulk validate', tui_screen: 'Bulk',
          adapter: 'none', risk_level: 'R0', authorization: 'AdminUser',
          approval_required: false, mfa_required: false, test_coverage: 'test_bulk.py',
          rollback_supported: false, status: 'NOT_APPLICABLE',
          evidence: 'HTML upload form covered by avalia bulk',
          exception_reason: 'ActiveAdmin HTML file upload form superseded by avalia bulk'
        }
      end

      mapped = ADAPTER_ACTION_MAP[lookup]
      if mapped
        op, risk, service = mapped
        {
          resource: resource, action: action, route: "/admin/#{resource.tableize}/#{action}",
          domain_service: service, cli_command: "avalia mission plan-build (#{op})",
          tui_screen: kind == 'batch' ? 'Bulk' : 'PlanInspector', adapter: op,
          risk_level: risk, authorization: 'AdminUser+OperatorJWT+MFA',
          approval_required: true, mfa_required: RiskPolicy.mfa_required?(risk),
          test_coverage: 'mission_control_adapters_spec.rb', rollback_supported: risk != 'R4',
          status: 'IMPLEMENTED', evidence: "TypedAdapters(#{op})", exception_reason: ''
        }
      else
        {
          resource: resource, action: action, route: "/admin/#{resource.tableize}/#{action}",
          domain_service: 'ActiveAdmin', cli_command: 'ActiveAdmin', tui_screen: 'N/A',
          adapter: 'none', risk_level: 'R3', authorization: 'AdminUser',
          approval_required: true, mfa_required: true, test_coverage: 'none',
          rollback_supported: false, status: 'PARTIAL',
          evidence: 'Discovered custom action',
          exception_reason: 'Auxiliary action pending typed adapter'
        }
      end
    end
  end
end
