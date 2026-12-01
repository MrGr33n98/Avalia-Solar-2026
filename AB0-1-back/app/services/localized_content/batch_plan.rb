# frozen_string_literal: true

require 'set'

module LocalizedContent
  module BatchPlan
    MAX_RECORDS = 100
    MAX_JOBS = 50
    module_function

    # A paginação por id torna o backfill previsível e retomável.
    def call(type:, locale:, after_id: 0, record_limit: 25, job_limit: 25)
      raise ArgumentError, 'Tipo fora do piloto de IA' unless %w[Product Category].include?(type)
      raise ArgumentError, 'Idioma não permitido' unless Registry::LOCALES.include?(locale)
      raise ArgumentError, 'Limite de registros inválido' unless (1..MAX_RECORDS).cover?(record_limit)
      raise ArgumentError, 'Limite de jobs inválido' unless (1..MAX_JOBS).cover?(job_limit)

      records = Registry.scope(type).where('id > ?', after_id).order(:id).limit(record_limit).to_a
      entries = LocalizedContentEntry.where(entity_type: type, entity_id: records.map(&:id), locale: locale)
                                     .pluck(:entity_id, :field, :source_digest).to_set
      jobs = []
      last_complete_id = after_id
      records.each do |record|
        pending = missing_fields(record, type, entries)
        # Não avançar o cursor além de um registro parcialmente processado.
        if jobs.size + pending.size > job_limit
          raise ArgumentError, 'Limite insuficiente para um registro' if jobs.empty?

          break
        end
        jobs.concat(pending.map { |field, digest| [type, record.id, field, locale, digest] })
        last_complete_id = record.id
      end
      { jobs: jobs, next_after_id: last_complete_id,
        has_more: records.any? && (last_complete_id != records.last.id || records.size == record_limit) }
    end

    def missing_fields(record, type, entries)
      Registry::FIELDS.fetch(type).filter_map do |field|
        source = Registry.source(record, field)
        next unless Registry.safe_plain_text?(source) && source.bytesize <= Generator::MAX_SOURCE_BYTES

        digest = Registry.digest(source)
        [field, digest] unless entries.include?([record.id, field, digest])
      end
    end
  end
end
