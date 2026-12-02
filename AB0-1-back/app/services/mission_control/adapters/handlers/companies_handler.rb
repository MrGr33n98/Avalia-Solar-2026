# frozen_string_literal: true

module MissionControl
  module Adapters
    module Handlers
      module CompaniesHandler
        module_function

        def preview(operation, record, input)
          case operation
          when 'company.create'
            attrs = input.except('operation')
            attrs.map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'company.update_profile', 'company.update_commercial_info'
            diff_attributes(record, input.except('operation', 'company_id'))
          when 'company.approve'
            raise TypedAdapters::Invalid if record.moderation_status.to_s == 'approved'

            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'approved' },
             { 'field' => 'status', 'before' => record.status.to_s, 'after' => 'active' }]
          when 'company.reject'
            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'rejected' },
             { 'field' => 'rejected_reason', 'before' => record.rejected_reason, 'after' => input.fetch('reason') }]
          when 'company.suspend'
            raise TypedAdapters::Invalid if record.moderation_status.to_s == 'suspended'

            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'suspended' },
             { 'field' => 'rejected_reason', 'before' => record.rejected_reason, 'after' => input.fetch('reason') }]
          when 'company.reactivate'
            raise TypedAdapters::Invalid unless %w[suspended rejected].include?(record.moderation_status.to_s)

            [{ 'field' => 'moderation_status', 'before' => record.moderation_status.to_s, 'after' => 'approved' },
             { 'field' => 'status', 'before' => record.status.to_s, 'after' => 'active' }]
          when 'company.geocode'
            [{ 'field' => 'geocoding_status', 'before' => record.geocoding_status.to_s, 'after' => 'pending' }]
          when 'company.assign_categories'
            before_ids = record.category_ids.sort
            after_ids = input.fetch('category_ids').uniq.sort
            raise TypedAdapters::Invalid if before_ids == after_ids || Category.where(id: after_ids).count != after_ids.length

            [{ 'field' => 'category_ids', 'before' => before_ids, 'after' => after_ids }]
          when 'company_faq.create'
            input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'company_faq.update'
            diff_attributes(record, input.except('operation', 'company_faq_id'))
          when 'company_material.approve', 'company_hero_slide.approve', 'company_project.approve',
               'company_access_request.approve', 'pending_change.approve'
            raise TypedAdapters::Invalid if record.status.to_s == 'approved'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'approved' }]
          when 'company_material.reject', 'company_hero_slide.reject', 'company_project.reject',
               'company_access_request.reject', 'pending_change.reject'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'rejected' }]
          when 'company_material.archive'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'archived' }]
          else
            raise TypedAdapters::Invalid
          end
        end

        def apply!(operation, record, input, planned, admin:)
          raise TypedAdapters::Invalid unless preview(operation, record, input) == planned

          case operation
          when 'company.create'
            attrs = input.except('operation')
            attrs['status'] ||= 'active'
            Company.create!(attrs)
          when 'company.update_profile', 'company.update_commercial_info'
            expected = planned.to_h { |c| [c.fetch('field'), c.fetch('after')] }
            record.update!(expected)
          when 'company.approve'
            record.approve!(admin)
            record.update!(status: 'active') unless record.status == 'active'
          when 'company.reject'
            record.reject!(admin, input.fetch('reason'))
          when 'company.suspend'
            record.update!(moderation_status: :suspended, rejected_reason: input.fetch('reason'))
          when 'company.reactivate'
            record.approve!(admin)
            record.update!(status: 'active', rejected_reason: nil)
          when 'company.geocode'
            record.update!(geocoding_status: 'pending')
            GeocodeCompanyJob.perform_later(record.id, force: input['force'] == true) if defined?(GeocodeCompanyJob)
          when 'company.assign_categories'
            record.category_ids = input.fetch('category_ids').uniq
            record.save!
          when 'company_faq.create'
            CompanyFaq.create!(input.except('operation'))
          when 'company_faq.update'
            record.update!(planned.to_h { |c| [c.fetch('field'), c.fetch('after')] })
          when 'company_material.approve'
            CompanyMaterials::ModerationService.new(record, admin).approve!
          when 'company_material.reject'
            CompanyMaterials::ModerationService.new(record, admin).reject!(reason: input.fetch('reason'))
          when 'company_material.archive'
            record.update!(status: 'archived')
          when 'company_hero_slide.approve'
            record.update!(status: 'approved', reviewed_by_id: admin.id, approved_at: Time.current, rejection_reason: nil)
          when 'company_hero_slide.reject'
            record.update!(status: 'rejected', reviewed_by_id: admin.id, rejection_reason: input.fetch('reason'))
          when 'company_project.approve'
            record.update!(status: 'approved', moderation_reason: input['reason'], published_at: record.published_at || Time.current)
          when 'company_project.reject'
            record.update!(status: 'rejected', moderation_reason: input.fetch('reason'))
          when 'company_access_request.approve'
            CompanyClaims::DecideRequest.call(request: record, admin: admin, note: input['note'])
          when 'company_access_request.reject'
            CompanyClaims::DecideRequest.reject!(request: record, admin: admin, reason: input.fetch('reason'))
          when 'pending_change.approve'
            record.update!(status: 'approved', approved_at: Time.current, approved_by: admin)
            record.apply_changes!
          when 'pending_change.reject'
            record.update!(status: 'rejected', rejected_at: Time.current, rejection_reason: input.fetch('reason'))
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

