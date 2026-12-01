# frozen_string_literal: true

module LocalizedContent
  module CompanySearch
    ORIGINAL_MATCH = 'companies.name ILIKE :q OR companies.slug ILIKE :q'
    TRANSLATED_MATCH = <<~SQL.squish.freeze
      EXISTS (
        SELECT 1 FROM localized_content_entries translations
        WHERE translations.entity_type = 'Company'
          AND translations.entity_id = companies.id
          AND translations.locale = :locale
          AND translations.field = 'description'
          AND translations.status = 'published'
          AND translations.source_digest = encode(digest(convert_to(
            COALESCE(companies.description, ''), 'UTF8'), 'sha256'), 'hex')
          AND translations.translated_text ILIKE :q
      )
    SQL

    module_function

    def apply(scope, query:, locale:)
      term = "%#{ActiveRecord::Base.sanitize_sql_like(query)}%"
      if ENV['MCP_PUBLIC_LOCALIZATION_ENABLED'] == 'true' && Registry::LOCALES.include?(locale)
        scope.where("(#{ORIGINAL_MATCH}) OR #{TRANSLATED_MATCH}", q: term, locale: locale)
      else
        scope.where(ORIGINAL_MATCH, q: term)
      end
    end
  end
end
