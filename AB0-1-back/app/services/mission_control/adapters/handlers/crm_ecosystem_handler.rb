# frozen_string_literal: true

module MissionControl
  module Adapters
    module Handlers
      module CRMEcosystemHandler
        module_function

        def preview(operation, record, input)
          case operation
          when 'creator_lead.mark_contacted'
            [{ 'field' => 'status', 'before' => record.try(:status).to_s, 'after' => 'contacted' }]
          when 'creator_lead.mark_qualified'
            [{ 'field' => 'status', 'before' => record.try(:status).to_s, 'after' => 'qualified' }]
          when 'sales_account.update', 'sales_opportunity.update_stage', 'seo_landing_page.update'
            diff_attributes(record, input.except('operation', 'sales_account_id', 'sales_opportunity_id', 'seo_landing_page_id'))
          when 'sales_task.create'
            input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'crm_email.send', 'crm_email.send_template'
            CRMEmailDispatcher.preview(operation, record, input)
          when 'banner.approve'
            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'approved' }]
          when 'banner.reject'
            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'rejected' },
             { 'field' => 'rejected_reason', 'before' => record.rejected_reason, 'after' => input.fetch('reason') }]
          when 'banner_audit_log.resolve', 'digital_asset.approve'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => operation == 'banner_audit_log.resolve' ? 'resolved' : 'approved' }]
          when 'digital_asset.quarantine'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'quarantined' }]
          when 'media.attach'
            raise TypedAdapters::Invalid if record.status == 'quarantined' || record.checksum_sha256 != input.fetch('checksum_sha256')

            [{ 'field' => 'target', 'before' => "#{record.target_type}:#{record.target_id}", 'after' => "#{input.fetch('target_type')}:#{input.fetch('target_id')}:#{input.fetch('attachment_name')}" }]
          when 'lead_wizard_version.publish', 'reviewer_publication.publish'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'published' }]
          when 'lead_wizard_version.archive', 'reviewer_publication.archive'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'archived' }]
          when 'reviewer_publication_comment.hide'
            [{ 'field' => 'hidden', 'before' => record.try(:hidden), 'after' => true }]
          when 'reviewer_publication_comment.unhide'
            [{ 'field' => 'hidden', 'before' => record.try(:hidden), 'after' => false }]
          when 'reviewer_solution.verify'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'verified' }]
          when 'reviewer_solution.reject'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'rejected' }]
          when 'user.approve'
            [{ 'field' => 'approved_by_admin', 'before' => record.try(:approved_by_admin), 'after' => true }]
          when 'user.reject'
            [{ 'field' => 'status', 'before' => record.try(:status).to_s, 'after' => 'rejected' }]
          when 'user_achievement.revoke'
            [{ 'field' => 'status', 'before' => record.try(:status).to_s, 'after' => 'revoked' }]
          when 'user_achievement.reinstate'
            [{ 'field' => 'status', 'before' => record.try(:status).to_s, 'after' => 'granted' }]
          when 'billing_subscription.sync_stripe'
            [{ 'field' => 'sync_stripe', 'before' => record.last_synced_at&.iso8601, 'after' => 'requested' }]
          when 'billing_subscription.mark_enterprise'
            [{ 'field' => 'is_enterprise_manual', 'before' => record.is_enterprise_manual, 'after' => true }]
          when 'billing_subscription.cancel_at_period_end'
            [{ 'field' => 'cancel_at_period_end', 'before' => record.cancel_at_period_end, 'after' => true }]
          when 'subscription_plan.activate'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'active' }]
          when 'subscription_plan.expire'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'expired' }]
          else
            raise TypedAdapters::Invalid
          end
        end

        def apply!(operation, record, input, planned, admin:)
          raise TypedAdapters::Invalid unless preview(operation, record, input) == planned

          case operation
          when 'creator_lead.mark_contacted'
            record.update!(status: 'contacted')
          when 'creator_lead.mark_qualified'
            record.update!(status: 'qualified')
          when 'sales_account.update', 'sales_opportunity.update_stage', 'seo_landing_page.update'
            record.update!(planned.to_h { |c| [c.fetch('field'), c.fetch('after')] })
          when 'sales_task.create'
            SalesTask.create!(input.except('operation').merge('status' => 'pending'))
          when 'crm_email.send', 'crm_email.send_template'
            CRMEmailDispatcher.apply!(operation, record, input, admin: admin)
          when 'banner.approve'
            record.approve!(admin)
          when 'banner.reject'
            record.reject!(admin, input.fetch('reason'))
          when 'banner_audit_log.resolve'
            record.update!(status: 'resolved')
          when 'digital_asset.approve'
            record.update!(status: 'approved')
          when 'digital_asset.quarantine'
            record.update!(status: 'quarantined')
          when 'media.attach'
            MediaEngine.attach!(upload: record, target_type: input.fetch('target_type'),
                                target_id: input.fetch('target_id'), attachment_name: input.fetch('attachment_name'))
          when 'lead_wizard_version.publish'
            record.update!(status: 'published')
          when 'lead_wizard_version.archive'
            record.update!(status: 'archived')
          when 'reviewer_publication.publish'
            record.publish!
          when 'reviewer_publication.archive'
            record.update!(status: 'archived')
          when 'reviewer_publication_comment.hide'
            record.update!(hidden: true)
          when 'reviewer_publication_comment.unhide'
            record.update!(hidden: false)
          when 'reviewer_solution.verify'
            record.update!(status: 'verified')
          when 'reviewer_solution.reject'
            record.update!(status: 'rejected')
          when 'user.approve'
            record.update!(approved_by_admin: true)
          when 'user.reject'
            record.update!(status: 'rejected')
          when 'user_achievement.revoke'
            record.revoke!
          when 'user_achievement.reinstate'
            record.reinstate!
          when 'billing_subscription.sync_stripe'
            raise TypedAdapters::Invalid unless admin.respond_to?(:billing_support?) && admin.billing_support?

            Billing::AdminSubscriptionService.new(company: record.company, admin_user: admin,
                                                 justification: input.fetch('justification'), ip_address: '127.0.0.1').sync_with_stripe!
          when 'billing_subscription.mark_enterprise'
            raise TypedAdapters::Invalid unless admin.respond_to?(:billing_finance?) && admin.billing_finance?

            Billing::AdminSubscriptionService.new(company: record.company, admin_user: admin,
                                                 justification: input.fetch('justification'), ip_address: '127.0.0.1').mark_as_enterprise!(notes: input['notes'])
          when 'billing_subscription.cancel_at_period_end'
            raise TypedAdapters::Invalid unless admin.respond_to?(:billing_finance?) && admin.billing_finance?

            Billing::AdminSubscriptionService.new(company: record.company, admin_user: admin,
                                                 justification: input.fetch('justification'), ip_address: '127.0.0.1').cancel_at_period_end!
          when 'subscription_plan.activate'
            record.update!(status: 'active')
          when 'subscription_plan.expire'
            record.update!(status: 'expired')
          else
            raise TypedAdapters::Invalid
          end
        end

        def diff_attributes(record, attrs)
          changes = attrs.filter_map do |field, value|
            before = record.read_attribute(field)
            { 'field' => field, 'before' => before, 'after' => value } unless before == value
          end
          raise TypedAdapters::Invalid if changes.empty?

          changes
        end
      end
    end
  end
end
