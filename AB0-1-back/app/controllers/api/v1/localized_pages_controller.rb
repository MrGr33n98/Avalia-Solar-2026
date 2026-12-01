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
                       title: title, description: description,
                       company_profile: type == 'Company' ? company_profile(record) : nil,
                       specifications: ::LocalizedContent::PublicTechnicalCatalog.specifications(record),
                       catalog_products: ::LocalizedContent::PublicTechnicalCatalog.company_products(record, locale),
                       available_locales: available_locales(type, record, locale),
                       faqs: ::LocalizedContent::PublicPageSections.faqs(record, locale),
                       services: ::LocalizedContent::PublicPageSections.services(record, locale),
                       reviews: ::LocalizedContent::PublicPageSections.reviews(record, locale),
                       article_body: type == 'Article' ? ::LocalizedContent::ArticleBody.published_body(record, fields['content']) : nil }
      end

      # Paginação por ID, apenas candidatos com campos publicados; Reader descarta versões obsoletas.
      def index
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Robots-Tag'] = 'noindex, nofollow'
        return head :not_found unless ENV['LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED'] == 'true'

        type = TYPES[params[:resource]]
        locale = params[:locale]
        cursor = params[:after_id].presence || '0'
        return head :not_found unless type && ::LocalizedContent::Registry::LOCALES.include?(locale)
        return head :bad_request unless cursor.is_a?(String) && cursor.match?(/\A(?:0|[1-9][0-9]{0,15})\z/)

        required = case type
                   when 'Category' then %w[name description]
                   when 'Article' then %w[title excerpt]
                   else %w[description]
                   end
        eligible_ids = LocalizedContentEntry.where(entity_type: type, locale: locale, status: 'published', field: required)
                                            .group(:entity_id).having('COUNT(DISTINCT field) = ?', required.size)
                                            .select(:entity_id)
        page = ::LocalizedContent::Registry.scope(type).where(id: eligible_ids)
                                 .where('id > ?', cursor.to_i).reorder(id: :asc).limit(26).to_a
        records = page.first(25)
        overlays = ::LocalizedContent::Reader.overlays(records, locale)
        items = records.filter_map { |record| list_item(type, record, overlays.fetch(record.id, {})) }
        render json: { resource: params[:resource], locale: locale, items: items,
                       next_after_id: page.size > 25 ? records.last.id : nil }
      end

      private

      # Explicit allowlist of public, language-neutral profile facts. Never serialize
      # the Company record or expose contact details, plan configuration or API keys.
      def company_profile(record)
        count = record.rating_count.to_i
        rating = record.rating_avg.to_f
        rated = count.positive? && rating.positive? && rating <= 5
        {
          city: record.city.presence,
          state: record.state.presence,
          verified: record.verified == true,
          rating: rated ? rating : nil,
          rating_count: rated ? count : nil
        }
      end

      # Navigation only: available reviewed previews are not SEO alternates.
      def available_locales(type, record, current_locale)
        ['pt-BR', *::LocalizedContent::Registry::LOCALES.select do |locale|
          next true if locale == current_locale

          fields = ::LocalizedContent::Reader.overlays([record], locale).fetch(record.id, {})
          translated_page_fields(type, record, fields).all?(&:present?)
        end]
      end

      def list_item(type, record, fields)
        title, description = translated_page_fields(type, record, fields)
        return if title.blank? || description.blank?

        original_name = type == 'Article' ? record.title : record.name
        slug = case type
               when 'Product' then nil
               when 'Category' then record.seo_url
               else record.slug
               end
        return if type != 'Product' && !slug.to_s.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)

        { id: record.id, original_name: original_name, slug: slug,
          title: title, description: description }
      end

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
