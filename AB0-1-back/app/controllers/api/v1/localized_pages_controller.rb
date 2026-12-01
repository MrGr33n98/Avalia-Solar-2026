# frozen_string_literal: true

module Api
  module V1
    class LocalizedPagesController < BaseController
      TYPES = {
        'products' => 'Product', 'companies' => 'Company',
        'categories' => 'Category', 'blog' => 'Article'
      }.freeze

      def show
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Robots-Tag'] = 'noindex, nofollow'
        return head :not_found unless ENV['LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED'] == 'true'

        type = TYPES[params[:resource]]
        locale = params[:locale]
        slug = params[:slug].to_s
        return head :not_found unless type && ::LocalizedContent::Registry::LOCALES.include?(locale)
        return head :not_found unless slug.length <= 160 && slug.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)

        record = find_public_record(type, slug)
        return head :not_found unless record

        fields = ::LocalizedContent::Reader.overlays([record], locale).fetch(record.id, {})
        title, description = translated_page_fields(type, record, fields)
        return head :not_found if title.blank? || description.blank?

        # Only the approved, current text and minimal public identity are returned.
        render json: { resource: params[:resource], locale: locale, id: record.id,
                       original_name: type == 'Article' ? record.title : record.name,
                       title: title, description: description }
      end

      private

      def find_public_record(type, slug)
        scope = ::LocalizedContent::Registry.scope(type)
        case type
        when 'Product'
          id = slug.split('-').first
          return unless id.match?(/\A[1-9][0-9]{0,17}\z/)

          scope.find_by(id: id)
        when 'Category' then scope.find_by(seo_url: slug)
        else scope.find_by(slug: slug)
        end
      end

      def translated_page_fields(type, record, fields)
        case type
        when 'Product', 'Company' then [record.name, fields['description']]
        when 'Category' then [fields['name'], fields['description']]
        when 'Article' then [fields['title'], fields['excerpt']]
        end
      end
    end
  end
end
