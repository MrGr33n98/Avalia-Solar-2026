# frozen_string_literal: true

module LocalizedContent
  module Workflow
    module_function

    def stage!(type:, id:, field:, locale:, text:, expected_digest:, provider: 'manual')
      raise ArgumentError, 'Idioma não permitido' unless Registry::LOCALES.include?(locale)

      record = Registry.scope(type).find(id)
      record.with_lock do
        source = Registry.source(record, field)
        validate_pair!(source, text, expected_digest)
        entry = LocalizedContentEntry.find_or_initialize_by(
          entity_type: type, entity_id: id, field: field, locale: locale, source_digest: expected_digest
        )
        return entry if entry.persisted? && entry.status == 'published'

        entry.update!(translated_text: text, provider: provider, status: 'draft', reviewed_by: nil, reviewed_at: nil)
        entry
      end
    end

    def publish!(entry, reviewer:)
      raise ArgumentError, 'Revisor obrigatório' if reviewer.to_s.strip.blank?

      record = Registry.scope(entry.entity_type).find(entry.entity_id)
      record.with_lock do
        entry.with_lock do
          raise ArgumentError, 'Somente rascunhos podem ser publicados' unless entry.status == 'draft'

          validate_pair!(Registry.source(record, entry.field), entry.translated_text, entry.source_digest)
          entry.update!(status: 'published', reviewed_by: reviewer, reviewed_at: Time.current)
        end
      end
      entry
    end

    def revoke!(entry, reviewer:)
      raise ArgumentError, 'Revisor obrigatório' if reviewer.to_s.strip.blank?

      entry.with_lock do
        entry.update!(status: 'revoked', reviewed_by: reviewer, reviewed_at: Time.current)
      end
      entry
    end

    def validate_pair!(source, text, expected_digest)
      raise ArgumentError, 'Origem alterada' unless Registry.digest(source) == expected_digest
      valid_text = [source, text].all? { |value| Registry.safe_plain_text?(value) }
      raise ArgumentError, 'Texto vazio, HTML ou acima do limite' unless valid_text
      raise ArgumentError, 'Números divergentes' unless Registry.numbers(source) == Registry.numbers(text)
    end
  end
end
