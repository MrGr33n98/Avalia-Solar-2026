# frozen_string_literal: true

module LocalizedContent
  module SuggestionPayload
    # Localized suggestions expose only fields used by the public search UI.
    FIELDS = {
      companies: %w[id name slug description short_description address rating_avg verified],
      products: %w[id name description short_description],
      categories: %w[id name seo_url short_description description],
      articles: %w[id title slug excerpt]
    }.freeze

    module_function

    def build(results, locale)
      FIELDS.to_h do |group, fields|
        records = Array(results[group])
        overlays = Reader.overlays(records, locale)
        payload = records.map do |record|
          data = record.attributes.slice(*fields)
          localized = overlays.fetch(record.id, {}).slice(*fields)
          data.merge(localized).merge('translation' => {
            'requested_locale' => locale,
            'translated_fields' => localized.keys
          })
        end
        [group, payload]
      end
    end
  end
end
