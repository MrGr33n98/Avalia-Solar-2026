# frozen_string_literal: true

module LocalizedContent
  module TranslationMemory
    MAX_CANDIDATES = 20
    module_function

    # Reutilização conservadora: mesma entidade lógica/campo/idioma e origem byte a byte.
    # Somente candidatos atuais publicados; divergência entre candidatos impede reutilização.
    def find(type:, id:, field:, locale:, source:)
      return unless ENV['LOCALIZED_CONTENT_MEMORY_ENABLED'] == 'true'
      return unless %w[Product Category].include?(type) && Registry::LOCALES.include?(locale)
      return unless Registry::FIELDS.fetch(type).include?(field) && Registry.safe_plain_text?(source)

      digest = Registry.digest(source)
      candidates = LocalizedContentEntry.where(entity_type: type, field: field, locale: locale,
                                               source_digest: digest, status: 'published')
                                        .where.not(entity_id: id).order(:id).limit(MAX_CANDIDATES + 1).to_a
      return if candidates.empty? || candidates.size > MAX_CANDIDATES

      originals = Registry.scope(type).where(id: candidates.map(&:entity_id)).index_by(&:id)
      eligible = candidates.select do |entry|
        original = originals[entry.entity_id]
        original && Registry.source(original, field) == source &&
          Registry.safe_plain_text?(entry.translated_text) &&
          Registry.numbers(source) == Registry.numbers(entry.translated_text)
      end
      return unless eligible.map(&:translated_text).uniq.one?

      eligible.first
    end
  end
end
