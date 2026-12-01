# frozen_string_literal: true

module Mcp
  module Public
    # Only translates names already selected for the public result, retaining IDs,
    # original sort order and the existing visibility contract.
    module LocalizedCategories
      module_function

      def overlays(companies, locale)
        return {} unless LocalizedContent::Registry::LOCALES.include?(locale)

        categories = companies.flat_map { |company| company.categories.select { |cat| cat.status == 'active' } }
                              .uniq(&:id)
        LocalizedContent::Reader.overlays(categories, locale)
      end

      def apply(payload, locale, translations)
        return payload unless LocalizedContent::Registry::LOCALES.include?(locale)

        translated = translations.fetch(payload.fetch(:id), {})['name']
        payload[:name] = translated.first(200) if translated.present?
        payload[:translation] = {
          requested_locale: locale, source_locale: 'pt-BR',
          translated_fields: translated.present? ? ['name'] : [],
          fallback_fields: translated.present? ? [] : ['name']
        }
        payload
      end
    end
  end
end
