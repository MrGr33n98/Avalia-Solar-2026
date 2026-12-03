# frozen_string_literal: true

module MissionControl
  module Adapters
    module Handlers
      module ModerationContentHandler
        module_function

        def preview(operation, record, input)
          case operation
          when 'review.approve'
            raise TypedAdapters::Invalid if record.status == 'approved'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'approved' }]
          when 'review.reject'
            raise TypedAdapters::Invalid if record.status == 'rejected'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'rejected' }]
          when 'review.verify_manual'
            [{ 'field' => 'verification_status', 'before' => record.verification_status.to_s, 'after' => 'manually_verified' }]
          when 'review.review_verification'
            [{ 'field' => 'verification_status', 'before' => record.verification_status.to_s, 'after' => 'in_review' }]
          when 'review.reject_verification'
            [{ 'field' => 'verification_status', 'before' => record.verification_status.to_s, 'after' => 'rejected' }]
          when 'review.flag_contested'
            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'contested' }]
          when 'review.toggle_featured'
            featured = input.fetch('featured')
            raise TypedAdapters::Invalid if record.featured == featured

            [{ 'field' => 'featured', 'before' => record.featured, 'after' => featured }]
          when 'article.create_draft', 'knowledge_article.create_draft'
            input.except('operation').map { |k, v| { 'field' => k, 'before' => nil, 'after' => v } }
          when 'article.update_content'
            attrs = input.except('operation', 'article_id')
            changes = attrs.filter_map do |f, v|
              b = record.read_attribute(f)
              { 'field' => f, 'before' => b, 'after' => v } unless b == v
            end
            raise TypedAdapters::Invalid if changes.empty?

            changes
          when 'article.publish', 'knowledge_article.publish', 'news_item.publish',
               'localized_content_entry.publish', 'poll.publish'
            raise TypedAdapters::Invalid if record.status.to_s == 'published'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'published' }]
          when 'article.unpublish'
            raise TypedAdapters::Invalid unless record.status.to_s == 'published'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'draft' }]
          when 'localized_content_entry.revoke'
            raise TypedAdapters::Invalid if record.status.to_s == 'revoked'

            [{ 'field' => 'status', 'before' => record.status.to_s, 'after' => 'revoked' }]
          else
            raise TypedAdapters::Invalid
          end
        end

        def apply!(operation, record, input, planned, admin:)
          raise TypedAdapters::Invalid unless preview(operation, record, input) == planned

          case operation
          when 'review.approve'
            ReviewDecisionService.new(review: record, admin_user: admin, notes: input['notes'], lock_version: record.lock_version).approve!
          when 'review.reject'
            ReviewDecisionService.new(review: record, admin_user: admin, notes: input.fetch('notes'), lock_version: record.lock_version).reject!
          when 'review.verify_manual'
            Reviews::WorkflowService.new(review: record, actor: admin).verify!(status: 'manually_verified', notes: input['notes'])
          when 'review.review_verification'
            Reviews::WorkflowService.new(review: record, actor: admin).verify!(status: 'in_review', notes: input['notes'])
          when 'review.reject_verification'
            Reviews::WorkflowService.new(review: record, actor: admin).verify!(status: 'rejected', notes: input.fetch('notes'))
          when 'review.flag_contested'
            Reviews::WorkflowService.new(review: record, actor: admin).moderate!(status: 'contested', notes: input.fetch('notes'))
          when 'review.toggle_featured'
            record.update!(featured: input.fetch('featured'))
          when 'article.create_draft'
            attrs = input.except('operation')
            attrs['status'] = 'draft'
            attrs['content'] = ActionController::Base.helpers.sanitize(attrs['content'])
            Article.create!(attrs)
          when 'article.update_content'
            attrs = planned.to_h { |c| [c.fetch('field'), c.fetch('after')] }
            attrs['content'] = ActionController::Base.helpers.sanitize(attrs['content']) if attrs.key?('content')
            record.update!(attrs)
          when 'article.publish'
            raise TypedAdapters::Invalid if record.title.blank? || record.content.blank?

            record.update!(status: 'published', published_at: record.published_at || Time.current)
          when 'article.unpublish'
            record.update!(status: 'draft')
          when 'knowledge_article.create_draft'
            attrs = input.except('operation')
            attrs['status'] = 'draft'
            KnowledgeArticle.create!(attrs)
          when 'knowledge_article.publish'
            record.update!(status: 'published', published_at: record.published_at || Time.current)
          when 'news_item.publish'
            record.publish!(actor: admin)
          when 'localized_content_entry.publish'
            LocalizedContent::Workflow.publish!(record, reviewer: admin, reason: input['reason'])
          when 'localized_content_entry.revoke'
            LocalizedContent::Workflow.revoke!(record, reviewer: admin, reason: input.fetch('reason'))
          when 'poll.publish'
            record.publish!(actor: admin)
          else
            raise TypedAdapters::Invalid
          end
        end
      end
    end
  end
end

