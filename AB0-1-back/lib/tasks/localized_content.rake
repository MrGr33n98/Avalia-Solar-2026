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
end
