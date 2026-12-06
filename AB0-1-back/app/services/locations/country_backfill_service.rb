# frozen_string_literal: true

require 'csv'

module Locations
  # Backfill idempotente de country_code a partir de city ("Cidade (País)") e state.
  class CountryBackfillService
    CITY_COUNTRY_REGEX = /\A(.+?)\s*\(([^()]+)\)\s*\z/

    COUNTRY_ALIASES = {
      'brasil' => 'BR', 'brazil' => 'BR',
      'holanda' => 'NL', 'paises baixos' => 'NL', 'netherlands' => 'NL',
      'alemanha' => 'DE', 'germany' => 'DE',
      'estados unidos' => 'US', 'eua' => 'US', 'usa' => 'US', 'united states' => 'US',
      'china' => 'CN',
      'suica' => 'CH', 'switzerland' => 'CH',
      'dinamarca' => 'DK', 'denmark' => 'DK',
      'italia' => 'IT', 'italy' => 'IT',
      'espanha' => 'ES', 'spain' => 'ES',
      'franca' => 'FR', 'france' => 'FR',
      'reino unido' => 'GB', 'uk' => 'GB', 'united kingdom' => 'GB', 'inglaterra' => 'GB',
      'japao' => 'JP', 'japan' => 'JP',
      'coreia do sul' => 'KR', 'south korea' => 'KR',
      'austria' => 'AT',
      'belgica' => 'BE', 'belgium' => 'BE',
      'canada' => 'CA',
      'australia' => 'AU',
      'india' => 'IN',
      'israel' => 'IL',
      'noruega' => 'NO', 'norway' => 'NO',
      'polonia' => 'PL', 'poland' => 'PL',
      'portugal' => 'PT',
      'singapura' => 'SG', 'singapore' => 'SG',
      'suecia' => 'SE', 'sweden' => 'SE',
      'taiwan' => 'TW',
      'finlandia' => 'FI', 'finland' => 'FI',
      'servia' => 'RS', 'serbia' => 'RS',
      'turquia' => 'TR', 'turkey' => 'TR',
      'paquistao' => 'PK', 'pakistan' => 'PK',
      'filipinas' => 'PH', 'philippines' => 'PH',
      'mexico' => 'MX',
      'chile' => 'CL',
      'argentina' => 'AR',
      'colombia' => 'CO'
    }.freeze

    def self.normalize_key(value)
      I18n.transliterate(value.to_s).downcase.strip.gsub(/\s+/, ' ')
    end

    def self.iso_for_country_name(name)
      COUNTRY_ALIASES[normalize_key(name)]
    end

    def initialize(dry_run: true, report_path: nil)
      @dry_run = dry_run
      @report_path = report_path
    end

    def call
      stats = { scanned: 0, updated_br: 0, updated_intl: 0, unchanged: 0, ambiguous: [] }

      Company.find_each do |company|
        stats[:scanned] += 1
        process_company(company, stats)
      end

      write_csv_report(stats[:ambiguous]) if @report_path.present?
      stats
    end

    private

    def process_company(company, stats)
      match = company.city.to_s.match(CITY_COUNTRY_REGEX)
      if match
        clean_city = match[1].strip
        iso = self.class.iso_for_country_name(match[2])
        if iso
          apply_update(company, country_code: iso, city: clean_city, stats: stats)
          return
        end

        stats[:ambiguous] << ambiguous_row(company, "unmapped_country_in_city:#{match[2]}")
        return
      end

      if Locations::BrLocations.valid_state?(company.state)
        if company.country_code != 'BR'
          apply_update(company, country_code: 'BR', city: company.city, stats: stats)
        else
          stats[:unchanged] += 1
        end
        return
      end

      if company.country_code.present? && company.country_code != 'BR'
        stats[:unchanged] += 1
        return
      end

      stats[:ambiguous] << ambiguous_row(company, 'missing_or_non_br_state_without_country')
    end

    def apply_update(company, country_code:, city:, stats:)
      changed = company.country_code != country_code || company.city != city
      if !changed
        stats[:unchanged] += 1
        return
      end

      unless @dry_run
        company.update_columns(country_code: country_code, city: city, updated_at: Time.current)
      end
      country_code == 'BR' ? stats[:updated_br] += 1 : stats[:updated_intl] += 1
    end

    def ambiguous_row(company, reason)
      { id: company.id, name: company.name, slug: company.slug, state: company.state,
        city: company.city, country_code: company.country_code, reason: reason }
    end

    def write_csv_report(rows)
      FileUtils.mkdir_p(File.dirname(@report_path))
      CSV.open(@report_path, 'w') do |csv|
        csv << %w[id name slug state city country_code reason]
        rows.each { |row| csv << row.values_at(:id, :name, :slug, :state, :city, :country_code, :reason) }
      end
    end
  end
end
