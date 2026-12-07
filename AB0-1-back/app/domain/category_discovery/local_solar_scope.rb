# frozen_string_literal: true

module CategoryDiscovery
  # Single source of truth for local SEO scope, vertical segment relevance,
  # organic-first ranking, and all-Brazil sitemap eligibility discovery.
  class LocalSolarScope
    SOLAR_VERTICALS = %w[
      energia-solar
      energia-solar-residencial
      energia-solar-comercial
      instaladores
    ].freeze

    MOBILITY_VERTICALS = %w[
      mobilidade-eletrica
      frotas-eletricas
      hubs-eletromobilidade
      wallbox
    ].freeze

    SOLAR_DELIVERY_SEGMENTS = %w[installer integrator].freeze
    SOLAR_EXCLUDED_SEGMENTS = %w[mobility finance].freeze

    class << self
      def solar_vertical?(vertical)
        slug = vertical.to_s.strip.downcase
        slug.blank? || SOLAR_VERTICALS.include?(slug)
      end

      def mobility_vertical?(vertical)
        MOBILITY_VERTICALS.include?(vertical.to_s.strip.downcase)
      end

      def vertical_category_ids(vertical)
        slug = vertical.to_s.strip
        return [] if slug.blank?

        vertical_cat = ::Category.main_categories.active.find_by(seo_url: slug)
        return [] if vertical_cat.blank?

        [vertical_cat.id] + vertical_cat.children.active.pluck(:id)
      end

      # Authoritative company scope shared by LocalSolarPagesController and LocalSolarSitemapExporter.
      def base_for_vertical(vertical: 'energia-solar', relation: ::Company.active)
        scope = relation

        if vertical.present?
          cat_ids = vertical_category_ids(vertical)
          if cat_ids.any?
            scope = scope.where(
              id: ::Company.joins(:categories).where(categories: { id: cat_ids }).select(:id)
            )
          end
        end

        if solar_vertical?(vertical) && ::Company.column_names.include?('segment')
          scope = scope.where('companies.segment IS NULL OR companies.segment NOT IN (?)', SOLAR_EXCLUDED_SEGMENTS)
        end

        scope
      end

      def for_location(state:, city: nil, vertical: 'energia-solar', relation: ::Company.active)
        scope = base_for_vertical(vertical: vertical, relation: relation)
        if city.present?
          scope.serving_city_strict(city, state)
        else
          scope.serving_state(state)
        end
      end

      # Organic-first ordering: ZERO paid/sponsored boost in the organic list.
      # Prioritizes segment relevance (local installers/integrators) -> local HQ ->
      # real review merit -> trust/priority score -> verified -> alphabetical.
      def organic_order_sql(state:, city: nil, vertical: 'energia-solar')
        clauses = []

        if solar_vertical?(vertical) && ::Company.column_names.include?('segment')
          clauses << "CASE WHEN companies.segment IN ('installer', 'integrator') THEN 1 ELSE 0 END DESC"
        end

        if city.present? && state.present?
          sanitized_state = ::ActiveRecord::Base.connection.quote(state.to_s.upcase)
          sanitized_city = ::ActiveRecord::Base.connection.quote(city.to_s.downcase)
          clauses << "CASE WHEN UPPER(COALESCE(companies.state, '')) = #{sanitized_state} " \
                     "AND LOWER(COALESCE(companies.city, '')) = #{sanitized_city} THEN 1 ELSE 0 END DESC"
        end

        clauses << 'CASE WHEN COALESCE(companies.rating_count, 0) > 0 THEN 1 ELSE 0 END DESC'
        clauses << 'COALESCE(companies.rating_avg, 0) DESC'
        clauses << 'COALESCE(companies.rating_count, 0) DESC'
        clauses << 'COALESCE(companies.priority_score, 0) DESC'
        clauses << 'CASE WHEN companies.verified THEN 1 ELSE 0 END DESC'
        clauses << 'companies.name ASC'

        Arel.sql(clauses.join(', '))
      end

      # Commercial highlight ordering (kept strictly separate from organic ranking).
      def sponsored_order_sql
        Arel.sql(<<~SQL.squish)
          CASE WHEN companies.sponsored THEN 1 ELSE 0 END DESC,
          CASE WHEN companies.featured THEN 1 ELSE 0 END DESC,
          CASE WHEN companies.verified THEN 1 ELSE 0 END DESC,
          COALESCE(companies.rating_avg, 0) DESC,
          COALESCE(companies.rating_count, 0) DESC,
          companies.name ASC
        SQL
      end

      # Dynamically discovers ALL eligible Brazilian states & municipalities (not only 27 capitals)
      # using the exact same vertical + segment + LocalPagePolicy rules as the API controller.
      def discover_eligible_locations(vertical: 'energia-solar')
        companies = base_for_vertical(vertical: vertical)
                    .select(
                      :id, :state, :city, :coverage_states, :coverage_cities,
                      :verified, :segment, :rating_count, :updated_at
                    )
                    .to_a

        state_buckets = Hash.new { |h, k| h[k] = [] }
        city_buckets = Hash.new { |h, k| h[k] = [] }

        companies.each do |company|
          primary_state = ::Locations::CoverageNormalizer.normalize_state(company.state)
          served_states = ::Locations::CoverageNormalizer.normalize_states(company.coverage_states)
          all_states = ([primary_state] + served_states).compact.uniq

          all_states.each do |uf|
            state_buckets[uf] << company
          end

          if primary_state.present? && company.city.present?
            canonical_city = ::Locations::CoverageNormalizer.normalize_city(company.city, state: primary_state)
            city_buckets[[primary_state, canonical_city]] << company if canonical_city.present?
          end

          next if company.coverage_cities.blank?

          all_states.each do |uf|
            cov_cities = ::Locations::CoverageNormalizer.normalize_cities(company.coverage_cities, state: uf)
            cov_cities.each do |cov_city|
              city_buckets[[uf, cov_city]] << company
            end
          end
        end

        states = state_buckets.keys.sort.filter_map do |uf|
          uniq_companies = state_buckets[uf].uniq(&:id)
          decision = evaluate_bucket(uniq_companies, state: uf, city: nil)
          next unless decision.indexable

          {
            state: uf,
            city: nil,
            decision: decision,
            lastmod: uniq_companies.filter_map(&:updated_at).max
          }
        end

        cities = city_buckets.keys.sort.filter_map do |(uf, city_name)|
          uniq_companies = city_buckets[[uf, city_name]].uniq(&:id)
          decision = evaluate_bucket(uniq_companies, state: uf, city: city_name)
          next unless decision.indexable

          {
            state: uf,
            city: city_name,
            decision: decision,
            lastmod: uniq_companies.filter_map(&:updated_at).max
          }
        end

        { states: states, cities: cities }
      end

      private

      def evaluate_bucket(companies, state:, city:)
        installers_count = companies.count { |c| SOLAR_DELIVERY_SEGMENTS.include?(c.segment.to_s) }
        reviews_count = companies.sum { |c| c.rating_count.to_i }

        ::CategoryDiscovery::LocalPagePolicy.evaluate_counts(
          total_count: companies.size,
          verified_count: companies.count { |c| c.verified == true },
          installers_count: installers_count,
          reviews_count: reviews_count,
          state: state,
          city: city
        )
      end
    end
  end
end
