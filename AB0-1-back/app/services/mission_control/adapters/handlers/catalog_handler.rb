# frozen_string_literal: true

module MissionControl
  module Adapters
    module Handlers
      module CatalogHandler
        module_function

        def preview(operation, record, input)
          case operation
          when 'product.create', 'product_offer.create', 'category.create', 'company_service.create', 'brand.create'
            input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'product.update_pricing', 'product.update_stock', 'product.update_status',
               'product.update_description', 'product.toggle_featured', 'category.update_metadata',
               'brand.update_aliases'
            diff_attributes(record, input.except('operation', 'product_id', 'category_id', 'brand_id'))
          when 'product.archive'
            raise TypedAdapters::Invalid if record.status == 'archived'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'archived' }]
          when 'category.reparent'
            parent_id = input.fetch('parent_id')
            raise TypedAdapters::Invalid if parent_id == record.id || creates_category_cycle?(record, parent_id)

            [{ 'field' => 'parent_id', 'before' => record.parent_id, 'after' => parent_id }]
          when 'category.publish_revision'
            rev = record.category_editorial_revisions.find(input.fetch('revision_id'))
            [{ 'field' => 'editorial_status', 'before' => record.editorial_status.to_s, 'after' => "published_v#{rev.version_number}" }]
          when 'category.rollback_revision'
            rev = record.category_editorial_revisions.find(input.fetch('revision_id'))
            [{ 'field' => 'editorial_status', 'before' => record.editorial_status.to_s, 'after' => "rollback_v#{rev.version_number}" }]
          when 'company_service.approve'
            raise TypedAdapters::Invalid if record.status.to_s == 'active'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'active' }]
          when 'company_service.suspend'
            raise TypedAdapters::Invalid if record.status.to_s == 'suspended'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'suspended' }]
          else
            raise TypedAdapters::Invalid
          end
        end

        def apply!(operation, record, input, planned, admin:)
          raise TypedAdapters::Invalid unless preview(operation, record, input) == planned

          case operation
          when 'product.create'
            attrs = input.except('operation')
            attrs['status'] ||= 'draft'
            Product.create!(attrs)
          when 'product.update_pricing', 'product.update_stock', 'product.update_status',
               'product.update_description', 'product.toggle_featured', 'category.update_metadata',
               'brand.update_aliases'
            record.update!(planned.to_h { |c| [c.fetch('field'), c.fetch('after')] })
          when 'product.archive'
            record.update!(status: 'archived')
          when 'product_offer.create'
            ProductOffer.create!(input.except('operation'))
          when 'category.create'
            Category.create!(input.except('operation'))
          when 'category.reparent'
            record.update!(parent_id: input.fetch('parent_id'))
          when 'category.publish_revision'
            rev = record.category_editorial_revisions.find(input.fetch('revision_id'))
            res = CategoryEditorial::PublishRevision.call(revision: rev, actor_id: admin.id)
            raise TypedAdapters::Invalid unless res.success?
          when 'category.rollback_revision'
            rev = record.category_editorial_revisions.find(input.fetch('revision_id'))
            res = CategoryEditorial::RollbackRevision.call(category: record, target_revision: rev, actor_id: admin.id)
            raise TypedAdapters::Invalid unless res.success?
          when 'company_service.create'
            CompanyService.create!(input.except('operation'))
          when 'company_service.approve'
            record.update!(status: 'active')
          when 'company_service.suspend'
            record.update!(status: 'suspended')
          when 'brand.create'
            Brand.create!(input.except('operation'))
          else
            raise TypedAdapters::Invalid
          end
        end

        def creates_category_cycle?(category, new_parent_id)
          cursor = Category.find_by(id: new_parent_id)
          raise TypedAdapters::Invalid unless cursor

          seen = { category.id => true }
          while cursor
            return true if seen[cursor.id]

            seen[cursor.id] = true
            cursor = cursor.parent
          end
          false
        end

        def diff_attributes(record, attrs)
          changes = attrs.filter_map do |field, value|
            before = record.read_attribute(field)
            before = before.to_f if before.is_a?(BigDecimal) && value.is_a?(Numeric)
            { 'field' => field, 'before' => before, 'after' => value } unless before == value
          end
          raise TypedAdapters::Invalid if changes.empty?

          changes
        end
      end
    end
  end
end

