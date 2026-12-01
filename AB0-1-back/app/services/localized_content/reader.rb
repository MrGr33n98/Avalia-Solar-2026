# frozen_string_literal: true

module LocalizedContent
  module Reader
    module_function

    # Uma consulta por coleção; só usa traduções publicadas da versão atual.
    def overlays(records, locale)
      return {} unless Registry::LOCALES.include?(locale)

      items = records.to_a
      return {} if items.empty?

      type = items.first.class.name
      raise ArgumentError, 'Coleção heterogênea' unless items.all? { |record| record.class.name == type }

      originals = items.index_by(&:id)
      result = {}
      LocalizedContentEntry.where(entity_type: type, entity_id: originals.keys,
                                  locale: locale, status: 'published').find_each do |entry|
        next unless Registry::FIELDS.fetch(type, []).include?(entry.field)
        next unless Registry.digest(Registry.source(originals.fetch(entry.entity_id), entry.field)) == entry.source_digest

        (result[entry.entity_id] ||= {})[entry.field] = entry.translated_text
      end
      result
    end
  end
end
