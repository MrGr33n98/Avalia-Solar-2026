# frozen_string_literal: true

module MissionControl
  module Adapters
    module Handlers
      module AuxiliaryHandler
        module_function

        def preview(operation, record, input)
          spec = Adapters::Catalog.fetch(operation)
          id_key = spec[:id_key]

          if operation.start_with?('market_company_presence.') && !Markets::UsDirectory.enabled?
            raise TypedAdapters::Invalid
          end

          case operation
          when 'market_company_presence.create'
            candidate = MarketCompanyPresence.new(input.except('operation'))
            raise TypedAdapters::Invalid unless candidate.valid?

            input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'market_company_presence.update'
            candidate = MarketCompanyPresence.find(record.id)
            candidate.assign_attributes(input.except('operation', id_key))
            raise TypedAdapters::Invalid unless candidate.valid?

            # Validate on a separate instance without changing the execution record.
            changes = input.except('operation', id_key).filter_map do |field, value|
              before = record.read_attribute(field)
              { 'field' => field, 'before' => before, 'after' => value } unless before == value
            end
            raise TypedAdapters::Invalid if changes.empty?

            changes
          when 'review.approve_media'
            media = record.review_media.find(input.fetch('media_id'))
            [{ 'field' => 'media_moderation_status', 'before' => media.moderation_status.to_s, 'after' => 'approved' }]
          when 'review.reject_media'
            media = record.review_media.find(input.fetch('media_id'))
            [{ 'field' => 'media_moderation_status', 'before' => media.moderation_status.to_s, 'after' => 'rejected' }]
          when 'billing_subscription.force_downgrade'
            [{ 'field' => 'plan_tier', 'before' => record.plan&.name.to_s, 'after' => 'free_downgrade' }]
          when 'banner_addon_subscription.activate'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'active' }]
          when 'banner_addon_subscription.cancel', 'banner_addon_subscription.refund'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => operation.end_with?('refund') ? 'refunded' : 'cancelled' }]
          when 'banner_addon_subscription.extend_period'
            [{ 'field' => 'ends_at', 'before' => record.ends_at&.iso8601, 'after' => "+#{input.fetch('days')}d" }]
          when 'marketplace_proposal.close_after_selection'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'closed' }]
          when 'company_hero_slide.submit'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'pending_review' }]
          when 'company_hero_slide.archive'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'archived' }]
          when 'company_material.request_changes', 'company_project.request_changes'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'changes_requested' }]
          when 'company_material.submit_for_review'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'pending_review' }]
          when 'company_member.rollback'
            [{ 'field' => 'role', 'before' => record.role.to_s, 'after' => input.fetch('role') }]
          when 'lead_wizard_version.clone_draft'
            [{ 'field' => 'clone_draft', 'before' => record.version_number, 'after' => record.version_number + 1 }]
          when 'reviewer_solution.deactivate'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'inactive' }]
          when 'user_achievement.manual_grant'
            [{ 'field' => 'grant', 'before' => nil, 'after' => "user:#{input.fetch('user_id')}:badge:#{input.fetch('achievement_badge_id')}" }]
          when 'seo_landing_page.generate_capitals'
            [{ 'field' => 'generate_capitals', 'before' => nil, 'after' => "category:#{input.fetch('category_id')}" }]
          when 'group.delete_avatar'
            [{ 'field' => 'avatar', 'before' => 'attached', 'after' => 'purged' }]
          when 'group.delete_hero_image'
            [{ 'field' => 'hero_image', 'before' => 'attached', 'after' => 'purged' }]
          else
            if id_key.nil?
              input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
            else
              attrs = input.except('operation', id_key)
              changes = attrs.filter_map do |f, v|
                b = record.read_attribute(f)
                b = b.to_f if b.is_a?(BigDecimal) && v.is_a?(Numeric)
                { 'field' => f, 'before' => b, 'after' => v } unless b == v
              end
              raise TypedAdapters::Invalid if changes.empty?

              changes
            end
          end
        end

        def apply!(operation, record, input, planned, admin:)
          raise TypedAdapters::Invalid unless preview(operation, record, input) == planned

          spec = Adapters::Catalog.fetch(operation)
          id_key = spec[:id_key]

          case operation
          when 'review.approve_media'
            media = record.review_media.find(input.fetch('media_id'))
            media.update!(status: :ready, moderation_status: :approved, moderated_by: admin, moderated_at: Time.current, rejected_reason: nil)
          when 'review.reject_media'
            media = record.review_media.find(input.fetch('media_id'))
            media.update!(status: :rejected, moderation_status: :rejected, moderated_by: admin, moderated_at: Time.current, rejected_reason: input.fetch('reason'))
          when 'billing_subscription.force_downgrade'
            raise TypedAdapters::Invalid unless admin.respond_to?(:billing_finance?) && admin.billing_finance?

            Billing::AdminSubscriptionService.new(company: record.company, admin_user: admin,
                                                 justification: input.fetch('justification'), ip_address: '127.0.0.1').force_downgrade_to_free!(reason: input.fetch('justification'))
          when 'banner_addon_subscription.activate'
            record.update!(status: 'active', activated_at: Time.current)
          when 'banner_addon_subscription.cancel'
            record.update!(status: 'cancelled', cancelled_at: Time.current)
          when 'banner_addon_subscription.refund'
            record.update!(status: 'refunded', cancelled_at: Time.current)
          when 'banner_addon_subscription.extend_period'
            record.update!(ends_at: (record.ends_at || Time.current) + input.fetch('days').days)
          when 'marketplace_proposal.close_after_selection'
            record.update!(status: 'closed')
          when 'company_hero_slide.submit'
            record.update!(status: 'pending_review')
          when 'company_hero_slide.archive'
            record.update!(status: 'archived', archived_at: Time.current)
          when 'company_material.request_changes'
            record.update!(status: 'changes_requested', moderation_reason: input.fetch('reason'))
          when 'company_material.submit_for_review'
            record.update!(status: 'pending_review')
          when 'company_project.request_changes'
            record.update!(status: 'changes_requested', moderation_reason: input.fetch('reason'))
          when 'company_member.rollback'
            record.update!(role: input.fetch('role'))
          when 'lead_wizard_version.clone_draft'
            LeadWizardVersion.create!(
              company_id: record.company_id, category_id: record.category_id,
              template_key: record.template_key, template_version: record.template_version,
              version_number: record.version_number + 1, status: 'draft'
            )
          when 'reviewer_solution.deactivate'
            record.update!(status: 'inactive')
          when 'user_achievement.manual_grant'
            UserAchievement.create!(user_id: input.fetch('user_id'), achievement_badge_id: input.fetch('achievement_badge_id'),
                                    state: 'unlocked', unlocked_at: Time.current)
          when 'seo_landing_page.generate_capitals'
            cat = Category.find(input.fetch('category_id'))
            Locations::CoverageNormalizer::BRAZIL_CAPITALS.first(5).each do |cap|
              slug = "#{cat.seo_url}-#{cap[:city].parameterize}-#{cap[:state].downcase}"
              SeoLandingPage.find_or_create_by!(slug: slug) do |p|
                p.category_id = cat.id
                p.city_name = cap[:city]
                p.state_abbr = cap[:state]
              end
            end
          when 'group.delete_avatar'
            record.avatar.purge if record.respond_to?(:avatar) && record.avatar.attached?
          when 'group.delete_hero_image'
            record.hero_image.purge if record.respond_to?(:hero_image) && record.hero_image.attached?
          else
            model = Adapters::Catalog.model_class(operation)
            if id_key.nil?
              model.create!(input.except('operation'))
            else
              record.update!(planned.to_h { |c| [c.fetch('field'), c.fetch('after')] })
            end
          end
        end
      end
    end
  end
end

