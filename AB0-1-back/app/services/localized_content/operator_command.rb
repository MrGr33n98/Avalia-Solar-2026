# frozen_string_literal: true

module LocalizedContent
  # Interface para operadores com acesso ao container Rails, não exposta por HTTP ou MCP.
  module OperatorCommand
    ACTIONS = %w[inspect source generate batch publish revoke import revise inventory readiness].freeze
    READ_ONLY_ACTIONS = %w[inspect source inventory readiness].freeze
    module_function

    def call(payload)
      raise ArgumentError, 'Operação inválida' unless payload.is_a?(Hash) && ACTIONS.include?(payload['action'])
      action = payload.fetch('action')
      apply = payload.fetch('apply', false)
      raise ArgumentError, 'apply inválido' unless [true, false].include?(apply)
      raise ArgumentError, 'Inspeção é somente leitura' if READ_ONLY_ACTIONS.include?(action) && apply

      operator = validate_operator!(payload) if apply
      result = case action
               when 'inspect' then snapshot(entry_for(payload))
               when 'source' then source_snapshot(payload)
               when 'inventory'
                 Operations.inventory(type: payload['type'], locale: payload['locale'],
                                      after_id: payload.fetch('after_id', 0), limit: payload.fetch('limit', 25))
               when 'readiness' then Operations.readiness
               when 'generate' then generate(payload, apply)
               when 'batch' then batch(payload, apply)
               when 'publish', 'revoke' then review(payload, apply, operator)
               when 'import' then import_draft(payload, apply, operator)
               when 'revise' then revise_draft(payload, apply, operator)
               end
      Rails.logger.info({ event: 'localized_content.operator', action: action, operator: operator,
                          reason: payload['reason'], result_id: result[:id] }.to_json) if apply
      result.merge(applied: apply, action: action)
    end

    def validate_operator!(payload)
      raise ArgumentError, 'Escrita CLI desativada' unless ENV['LOCALIZED_CONTENT_CLI_WRITE_ENABLED'] == 'true'

      operator = payload['operator']
      reason = payload['reason']
      unless operator.is_a?(String) && operator.match?(/\A[a-zA-Z0-9_.@-]{3,80}\z/) &&
             reason.is_a?(String) && reason.strip.length.between?(10, 300) && !reason.match?(/[\r\n]/)
        raise ArgumentError, 'Operador e motivo válidos são obrigatórios'
      end
      "cli:#{operator}"
    end

    def entry_for(payload)
      LocalizedContentEntry.find(positive_integer(payload.fetch('entry_id')))
    end

    def positive_integer(value)
      raise ArgumentError, 'ID inválido' unless value.is_a?(Integer) && value.positive? && value < 10**18

      value
    end

    def snapshot(entry)
      { id: entry.id, entity_type: entry.entity_type, entity_id: entry.entity_id,
        field: entry.field, locale: entry.locale, status: entry.status,
        source_digest: entry.source_digest, text_digest: Registry.digest(entry.translated_text) }
    end

    def source_snapshot(payload)
      type, field = payload.values_at('type', 'field')
      record = Registry.scope(type).find(positive_integer(payload.fetch('entity_id')))
      source = Registry.source(record, field)
      eligible = if ArticleBody.field?(type, field)
                   ArticleBody.enabled? && ArticleBody.safe?(source)
                 else
                   Registry.safe_plain_text?(source)
                 end
      { entity_type: type, entity_id: record.id, field: field, source_digest: Registry.digest(source),
        bytes: source.bytesize, eligible: eligible, source: eligible ? source : nil }
    end

    def generate(payload, apply)
      type, field, locale = payload.values_at('type', 'field', 'locale')
      raise ArgumentError, 'Tipo fora do piloto de IA' unless %w[Product Category].include?(type)
      raise ArgumentError, 'Idioma inválido' unless Registry::LOCALES.include?(locale)

      record = Registry.scope(type).find(positive_integer(payload.fetch('entity_id')))
      source = Registry.source(record, field)
      unless Registry.safe_plain_text?(source) && source.bytesize <= Generator::MAX_SOURCE_BYTES
        raise ArgumentError, 'Origem fora dos limites da geração'
      end
      digest = Registry.digest(source)
      return { entity_type: type, entity_id: record.id, field: field, locale: locale, source_digest: digest } unless apply

      expected = payload['source_digest']
      raise ArgumentError, 'Hash da origem divergente' unless expected == digest

      snapshot(Generator.call(type: type, id: record.id, field: field, locale: locale, expected_digest: digest))
    end

    def batch(payload, apply)
      plan = BatchPlan.call(type: payload['type'], locale: payload['locale'],
                            after_id: payload.fetch('after_id', 0),
                            record_limit: payload.fetch('record_limit', 25),
                            job_limit: payload.fetch('job_limit', 25))
      digest = Registry.digest(plan.to_json)
      if apply
        raise ArgumentError, 'Plano alterado; simule novamente' unless payload['plan_digest'] == digest
        raise ArgumentError, 'Geração desativada' unless ENV['LOCALIZED_CONTENT_GENERATION_ENABLED'] == 'true'
        raise ArgumentError, 'Limite diário não configurado' if AttemptBudget.limit.zero?
        CostBudget.configuration!

        plan.fetch(:jobs).each { |args| LocalizedContentGenerateJob.perform_later(*args) }
      end
      plan.merge(plan_digest: digest)
    end

    def import_draft(payload, apply, operator)
      type, field, locale, text = payload.values_at('type', 'field', 'locale', 'text')
      raise ArgumentError, 'Idioma inválido' unless Registry::LOCALES.include?(locale)

      record = Registry.scope(type).find(positive_integer(payload.fetch('entity_id')))
      source = Registry.source(record, field)
      source_digest = Registry.digest(source)
      Workflow.validate_pair!(source, text, payload['source_digest'], type: type, field: field)
      args = { type: type, id: record.id, field: field, locale: locale,
               text: text, expected_digest: source_digest }
      existing = LocalizedContentEntry.exists?(entity_type: type, entity_id: record.id, field: field,
                                               locale: locale, source_digest: source_digest)
      raise ArgumentError, 'Tradução já existe; use revisão' if existing

      digest = Registry.digest(args.to_json)
      result = { entity_type: type, entity_id: record.id, field: field, locale: locale,
                 source_digest: source_digest, text_digest: Registry.digest(text), plan_digest: digest }
      return result unless apply

      raise ArgumentError, 'Plano alterado; simule novamente' unless payload['plan_digest'] == digest

      entry = Workflow.stage!(**args, create_only: true, actor: operator, reason: payload['reason'])
      snapshot(entry).merge(plan_digest: digest)
    end

    def revise_draft(payload, apply, operator)
      entry = entry_for(payload)
      raise ArgumentError, 'Somente rascunhos podem ser editados' unless entry.status == 'draft'

      text = payload['text']
      record = Registry.scope(entry.entity_type).find(entry.entity_id)
      Workflow.validate_pair!(Registry.source(record, entry.field), text, entry.source_digest, type: entry.entity_type, field: entry.field)
      old_digest = Registry.digest(entry.translated_text)
      digest = Registry.digest([entry.id, entry.source_digest, old_digest, Registry.digest(text)].to_json)
      return snapshot(entry).merge(plan_digest: digest, proposed_text_digest: Registry.digest(text)) unless apply

      raise ArgumentError, 'Plano alterado; simule novamente' unless payload['plan_digest'] == digest

      Workflow.revise!(entry, text: text, reviewer: operator, expected_digest: old_digest, reason: payload['reason'])
      snapshot(entry).merge(plan_digest: digest)
    end

    def review(payload, apply, operator)
      entry = entry_for(payload)
      action = payload.fetch('action')
      expected_status = action == 'publish' ? 'draft' : 'published'
      raise ArgumentError, 'Status incompatível' unless entry.status == expected_status

      if action == 'publish'
        record = Registry.scope(entry.entity_type).find(entry.entity_id)
        Workflow.validate_pair!(Registry.source(record, entry.field), entry.translated_text, entry.source_digest, type: entry.entity_type, field: entry.field)
      end
      if apply
        digest = payload['text_digest']
        Workflow.verify_text_digest!(entry, digest)
        if action == 'publish'
          Workflow.publish!(entry, reviewer: operator, expected_text_digest: digest, reason: payload['reason'])
        else
          Workflow.revoke!(entry, reviewer: operator, expected_text_digest: digest, reason: payload['reason'])
        end
      end
      snapshot(entry)
    end
  end
end
