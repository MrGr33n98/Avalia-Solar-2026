# frozen_string_literal: true

module LocalizedContent
  module ProductSearch
    ORIGINAL_MATCH = 'products.name ILIKE :q OR products.description ILIKE :q OR brands.name ILIKE :q OR companies.name ILIKE :q'
    TRANSLATED_MATCH = <<~SQL.squish.freeze
      EXISTS (
        SELECT 1 FROM localized_content_entries translations
        WHERE translations.entity_type = 'Product'
          AND translations.entity_id = products.id
          AND translations.locale = :locale
          AND translations.status = 'published'
          AND translations.field IN ('description', 'short_description')
          AND translations.source_digest = encode(digest(convert_to(
            CASE translations.field WHEN 'description' THEN COALESCE(products.description, '')
            WHEN 'short_description' THEN COALESCE(products.short_description, '') END, 'UTF8'), 'sha256'), 'hex')
          AND translations.translated_text ILIKE :q
      )
    SQL

    module_function

    def apply(scope, query:, locale:)
      term = "%#{ActiveRecord::Base.sanitize_sql_like(query)}%"
      joined = scope.left_joins(:brand, :company)
      if ENV['LOCALIZED_CONTENT_PRODUCT_API_ENABLED'] == 'true' && Registry::LOCALES.include?(locale)
        joined.where("(#{ORIGINAL_MATCH}) OR #{TRANSLATED_MATCH}", q: term, locale: locale)
      else
        joined.where(ORIGINAL_MATCH, q: term)
      end
    end
  end
end
