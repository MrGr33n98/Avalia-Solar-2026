# frozen_string_literal: true

module CategoryDiscovery
  class LocalSolarSitemapExporter
    CACHE_KEY = 'sitemap_local_solar_v2'
    CACHE_TTL = 15.minutes

    class << self
      def call(vertical: 'energia-solar')
        started_at = monotonic_time
        cache_key = vertical == 'energia-solar' ? CACHE_KEY : "#{CACHE_KEY}_#{vertical}"
        cache_hit = Rails.cache.exist?(cache_key)
        data = Rails.cache.fetch(cache_key, expires_in: CACHE_TTL) { build_entries(vertical: vertical) }
        duration_ms = ((monotonic_time - started_at) * 1000).round(2)

        Rails.logger.info(
          "[SEO][local_solar_sitemap] vertical=#{vertical} count=#{data.size} " \
          "cache=#{cache_hit ? 'hit' : 'miss'} duration_ms=#{duration_ms}"
        )

        {
          data: data,
          meta: {
            vertical: vertical,
            count: data.size,
            states_count: data.count { |entry| entry[:scope] == 'state' },
            cities_count: data.count { |entry| entry[:scope] == 'city' },
            cache_hit: cache_hit,
            duration_ms: duration_ms,
            generated_at: Time.current.iso8601
          }
        }
      end

      private

      def build_entries(vertical:)
        discovered = ::CategoryDiscovery::LocalSolarScope.discover_eligible_locations(vertical: vertical)

        state_entries = discovered[:states].map do |item|
          entry_for(
            state: item[:state],
            city: nil,
            vertical: vertical,
            decision: item[:decision],
            lastmod: item[:lastmod]
          )
        end

        city_entries = discovered[:cities].map do |item|
          entry_for(
            state: item[:state],
            city: item[:city],
            vertical: vertical,
            decision: item[:decision],
            lastmod: item[:lastmod]
          )
        end

        state_entries + city_entries
      end

      def entry_for(state:, city:, vertical:, decision:, lastmod:)
        path = if city.present?
                 "/companies/#{vertical}/#{state.downcase}/#{::Locations::CoverageNormalizer.city_slug(city)}"
               else
                 "/companies/#{vertical}/#{state.downcase}"
               end

        priority = priority_for(city: city, count: decision.eligible_companies_count, tier: decision.publication_tier)

        {
          path: path,
          priority: priority,
          scope: city.present? ? 'city' : 'state',
          companies_count: decision.eligible_companies_count,
          verified_count: decision.verified_companies_count,
          quality_score: decision.quality_score,
          publication_tier: decision.publication_tier,
          lastmod: lastmod&.iso8601
        }
      end

      def priority_for(city:, count:, tier:)
        return 0.72 if city.blank?
        return 0.85 if tier == 'gold' || count >= 10
        return 0.78 if tier == 'silver' || count >= 5

        0.72
      end

      def monotonic_time
        Process.clock_gettime(Process::CLOCK_MONOTONIC)
      end
    end
  end
end
