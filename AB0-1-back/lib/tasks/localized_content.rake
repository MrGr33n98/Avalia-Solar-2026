# frozen_string_literal: true

namespace :localized_content do
  desc 'Exibe contagens por tipo, idioma e status'
  task status: :environment do
    rows = LocalizedContentEntry.group(:entity_type, :locale, :status).count
    puts JSON.pretty_generate(rows.map { |(type, locale, status), count| { type: type, locale: locale, status: status, count: count } })
  end

  desc 'Gera um rascunho por campo (simulação por padrão; exige APPLY=true e REASON)'
  task generate: :environment do
    type, id, field, locale = ENV.values_at('ENTITY_TYPE', 'ENTITY_ID', 'FIELD', 'LOCALE')
    abort 'Idioma inválido' unless LocalizedContent::Registry::LOCALES.include?(locale)
    record = LocalizedContent::Registry.scope(type).find(id)
    source = LocalizedContent::Registry.source(record, field)
    unless ENV['APPLY'] == 'true'
      puts({ dry_run: true, entity_type: type, entity_id: record.id, field: field, locale: locale,
             source_digest: LocalizedContent::Registry.digest(source), bytes: source.bytesize }.to_json)
      next
    end
    abort 'REASON obrigatório (mínimo 10 caracteres)' if ENV['REASON'].to_s.strip.length < 10

    entry = LocalizedContent::Generator.call(type: type, id: record.id, field: field, locale: locale)
    puts({ id: entry.id, status: entry.status, reason: ENV['REASON'] }.to_json)
  end
  desc 'Planeja ou enfileira lote limitado (dry-run por padrão)'
  task batch: :environment do
    type, locale = ENV.values_at('ENTITY_TYPE', 'LOCALE')
    plan = LocalizedContent::BatchPlan.call(
      type: type, locale: locale, after_id: Integer(ENV.fetch('AFTER_ID', '0')),
      record_limit: Integer(ENV.fetch('RECORD_LIMIT', '25')), job_limit: Integer(ENV.fetch('JOB_LIMIT', '25'))
    )
    apply = ENV['APPLY'] == 'true'
    if apply
      abort 'Geração desativada' unless ENV['LOCALIZED_CONTENT_GENERATION_ENABLED'] == 'true'
      abort 'REASON obrigatório (mínimo 10 caracteres)' if ENV['REASON'].to_s.strip.length < 10
      abort 'Limite diário não configurado' if LocalizedContent::AttemptBudget.limit.zero?
      LocalizedContent::CostBudget.configuration!

      plan.fetch(:jobs).each { |args| LocalizedContentGenerateJob.perform_later(*args) }
    end
    puts JSON.pretty_generate(plan.merge(dry_run: !apply, reason: apply ? ENV['REASON'] : nil))
  end

  desc 'Importa uma tradução manual revisável de um arquivo JSON (dry-run por padrão)'
  task stage: :environment do
    payload = JSON.parse(File.read(ENV.fetch('TRANSLATION_FILE'), 20_000))
    args = payload.slice('type', 'id', 'field', 'locale', 'text', 'expected_digest').symbolize_keys
    abort 'Idioma inválido' unless LocalizedContent::Registry::LOCALES.include?(args[:locale])
    original = LocalizedContent::Registry.scope(args[:type]).find(args[:id])
    LocalizedContent::Workflow.validate_pair!(
      LocalizedContent::Registry.source(original, args[:field]), args[:text], args[:expected_digest]
    )
    unless ENV['APPLY'] == 'true'
      puts({ dry_run: true, entity_type: args[:type], entity_id: original.id, field: args[:field],
             locale: args[:locale], source_digest: args[:expected_digest] }.to_json)
      next
    end
    abort 'REASON obrigatório (mínimo 10 caracteres)' if ENV['REASON'].to_s.strip.length < 10
    entry = LocalizedContent::Workflow.stage!(**args.merge(id: original.id))
    puts({ id: entry.id, status: entry.status, reason: ENV['REASON'] }.to_json)
  end
end
