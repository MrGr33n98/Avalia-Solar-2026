# frozen_string_literal: true

module LocalizedContent
  module Workflow
    module_function

    def stage!(type:, id:, field:, locale:, text:, expected_digest:, provider: 'manual', create_only: false, actor: nil, reason: nil)
      raise ArgumentError, 'Idioma não permitido' unless Registry::LOCALES.include?(locale)

      record = Registry.scope(type).find(id)
      record.with_lock do
        source = Registry.source(record, field)
        validate_pair!(source, text, expected_digest, type: type, field: field)
        entry = LocalizedContentEntry.find_or_initialize_by(
          entity_type: type, entity_id: id, field: field, locale: locale, source_digest: expected_digest
        )
        raise ArgumentError, 'Tradução já existe; use revisão' if create_only && entry.persisted?
        return entry if entry.persisted? && entry.status == 'published'

        before = entry.persisted? ? event_state(entry) : {}

        entry.update!(translated_text: text, provider: provider, status: 'draft', reviewed_by: nil, reviewed_at: nil)
        record_event!(entry, 'stage', actor || "provider:#{provider}", reason, before)
        entry
      end
    end

    def revise!(entry, text:, reviewer:, expected_digest:, reason: nil)
      raise ArgumentError, 'Revisor obrigatório' if reviewer.to_s.strip.blank?

      record = Registry.scope(entry.entity_type).find(entry.entity_id)
      record.with_lock do
        entry.with_lock do
          raise ArgumentError, 'Somente rascunhos podem ser editados' unless entry.status == 'draft'
          raise ArgumentError, 'Rascunho alterado por outro operador' unless Registry.digest(entry.translated_text) == expected_digest

          validate_pair!(Registry.source(record, entry.field), text, entry.source_digest, type: entry.entity_type, field: entry.field)
          before = event_state(entry)
          entry.update!(translated_text: text, provider: 'manual', reviewed_by: nil, reviewed_at: nil)
          record_event!(entry, 'revise', reviewer, reason, before)
        end
      end
      Rails.logger.info("localized_content.revise entry_id=#{entry.id} reviewer=#{reviewer}")
      entry
    end

    def publish!(entry, reviewer:, expected_text_digest: nil, reason: nil)
      raise ArgumentError, 'Revisor obrigatório' if reviewer.to_s.strip.blank?

      record = Registry.scope(entry.entity_type).find(entry.entity_id)
      record.with_lock do
        entry.with_lock do
          raise ArgumentError, 'Somente rascunhos podem ser publicados' unless entry.status == 'draft'
          verify_text_digest!(entry, expected_text_digest) if expected_text_digest

          validate_pair!(Registry.source(record, entry.field), entry.translated_text, entry.source_digest, type: entry.entity_type, field: entry.field)
          before = event_state(entry)
          entry.update!(status: 'published', reviewed_by: reviewer, reviewed_at: Time.current)
          record_event!(entry, 'publish', reviewer, reason, before)
        end
      end
      entry
    end

    def revoke!(entry, reviewer:, expected_text_digest: nil, reason: nil)
      raise ArgumentError, 'Revisor obrigatório' if reviewer.to_s.strip.blank?

      entry.with_lock do
        if expected_text_digest
          raise ArgumentError, 'Somente traduções publicadas podem ser revogadas' unless entry.status == 'published'
          verify_text_digest!(entry, expected_text_digest)
        end
        before = event_state(entry)
        entry.update!(status: 'revoked', reviewed_by: reviewer, reviewed_at: Time.current)
        record_event!(entry, 'revoke', reviewer, reason, before)
      end
      entry
    end

    def event_state(entry)
      { status: entry.status, text_digest: Registry.digest(entry.translated_text) }
    end

    def record_event!(entry, action, actor, reason, before)
      after = event_state(entry)
      LocalizedContentEvent.create!(
        localized_content_entry: entry, action: action, actor: actor.to_s, reason: reason,
        before_status: before[:status], before_text_digest: before[:text_digest],
        after_status: after[:status], after_text_digest: after[:text_digest]
      )
    end

    def verify_text_digest!(entry, expected_text_digest)
      raise ArgumentError, 'Texto alterado desde a revisão' unless Registry.digest(entry.translated_text) == expected_text_digest
    end

    def validate_pair!(source, text, expected_digest, type: nil, field: nil)
      raise ArgumentError, 'Origem alterada' unless Registry.digest(source) == expected_digest
      return ArticleBody.validate!(source, text) if ArticleBody.field?(type, field)
      valid_text = [source, text].all? { |value| Registry.safe_plain_text?(value) }
      raise ArgumentError, 'Texto vazio, HTML ou acima do limite' unless valid_text
      raise ArgumentError, 'Números divergentes' unless Registry.numbers(source) == Registry.numbers(text)
    end
  end
end
