# frozen_string_literal: true

namespace :companies do
  desc 'Backfill idempotente de companies.country_code a partir de city/state (DRY_RUN=true por padrão)'
  task backfill_country_code: :environment do
    dry_run = ENV.fetch('DRY_RUN', 'true') != 'false'
    report_path = ENV.fetch('REPORT_PATH', Rails.root.join('tmp/company_country_backfill_ambiguous.csv').to_s)

    stats = Locations::CountryBackfillService.new(dry_run: dry_run, report_path: report_path).call
    puts({
      dry_run: dry_run,
      scanned: stats[:scanned],
      updated_br: stats[:updated_br],
      updated_intl: stats[:updated_intl],
      unchanged: stats[:unchanged],
      ambiguous_count: stats[:ambiguous].size,
      report_path: report_path
    }.to_json)
  end
end
