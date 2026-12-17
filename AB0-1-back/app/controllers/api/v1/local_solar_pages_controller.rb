# frozen_string_literal: true

module Api
  module V1
    class LocalSolarPagesController < BaseController
      include Paginatable

      EARTH_RADIUS_KM = 6371.0

      def show
        state = ::Locations::CoverageNormalizer.normalize_state(params[:state])
        return render json: { error: 'Localidade não encontrada' }, status: :not_found if state.blank?

        city = resolve_city(state)
        if params[:city].present? && city.blank?
          return render json: { error: 'Localidade não encontrada' },
                        status: :not_found
        end

        vertical = resolved_vertical
        base_scope = local_base_scope(state, city, vertical)
        filtered_scope = apply_filters(base_scope)
        filtered_scope = apply_sort(filtered_scope, state: state, city: city, vertical: vertical)
        paginated = paginate(filtered_scope)
        set_pagination_headers(paginated)

        sidebar_data = cached_sidebar_payload(state, city, vertical)

        local_decision = ::CategoryDiscovery::LocalPagePolicy.evaluate(
          scope: base_scope,
          state: state,
          city: city
        )

        render json: {
          location: location_payload(state, city),
          seo: seo_payload(state, city, local_decision),
          stats: sidebar_data[:stats],
          market_intelligence: sidebar_data[:market_intelligence],
          categories: sidebar_data[:categories],
          project_types: sidebar_data[:project_types],
          sponsored_companies: sponsored_companies_payload(filtered_scope, state: state, city: city),
          featured_companies: featured_companies_payload(filtered_scope, state: state, city: city),
          companies: paginated.map { |company| company_card_payload(company, state: state, city: city) },
          nearby_locations: sidebar_data[:nearby_locations],
          filters: filters_payload,
          pagination: pagination_metadata(paginated)
        }, status: :ok
      end

      private

      def resolved_vertical
        params[:vertical].presence || 'energia-solar'
      end

      def cached_sidebar_payload(state, city, vertical)
        cache_key = "local_solar_pages/#{vertical}/#{state}/#{city.presence || 'all'}/sidebar_v2"
        Rails.cache.fetch(cache_key, expires_in: 12.hours) do
          base_scope = local_base_scope(state, city, vertical)
          {
            stats: stats_payload(base_scope),
            market_intelligence: market_intelligence_payload(base_scope, state: state, city: city),
            categories: categories_payload(base_scope),
            project_types: project_types_payload(base_scope),
            nearby_locations: nearby_locations_payload(state, city, vertical)
          }
        end
      end

      def resolve_city(state)
        return nil if params[:city].blank?

        ::Locations::CoverageNormalizer.resolve_city_slug(state, params[:city])
      end

      def local_base_scope(state, city, vertical = resolved_vertical)
        relation = ::Company.active.includes(
          :categories,
          :badges,
          :company_buttons,
          :plan,
          :company_financing_profile,
          billing_company_subscriptions: :plan,
          logo_attachment: :blob,
          banner_attachment: :blob
        )

        ::CategoryDiscovery::LocalSolarScope.for_location(
          state: state,
          city: city,
          vertical: vertical,
          relation: relation
        )
      end

      def company_ids_for(scope)
        scope.except(:includes, :preload, :eager_load, :order)
             .reselect('companies.id')
             .distinct
      end

      def companies_matching_category_ids(category_ids)
        ::Company.joins(:categories)
                 .where(categories: { id: category_ids })
                 .select(:id)
      end

      def apply_filters(scope)
        filtered = scope

        if params[:q].present?
          term = params[:q].to_s.strip
          filtered = filtered.search_by_text(term) if term.present?
        end

        if params[:featured].present?
          filtered = filtered.where(companies: { featured: ActiveModel::Type::Boolean.new.cast(params[:featured]) })
        end

        if params[:verified].present?
          filtered = filtered.where(companies: { verified: ActiveModel::Type::Boolean.new.cast(params[:verified]) })
        end

        if params[:segment].present? && ::Company::SEGMENTS.include?(params[:segment].to_s)
          filtered = filtered.where(companies: { segment: params[:segment].to_s })
        end

        filtered = filtered.where('companies.rating_avg >= ?', params[:min_rating].to_f) if params[:min_rating].present?

        category_ids = parsed_category_ids
        filtered = filtered.where(id: companies_matching_category_ids(category_ids)) if category_ids.any?

        project_types = parsed_project_types
        if project_types.any?
          conditions = project_types.map { 'companies.project_types @> ?::jsonb' }.join(' OR ')
          values = project_types.map { |type| [type].to_json }
          filtered = filtered.where(conditions, *values)
        end

        filtered
      end

      def apply_sort(scope, state:, city:, vertical:)
        case params[:sort].to_s
        when 'rating', 'rating_avg', 'rating_desc'
          scope.reorder(rating_avg: :desc, rating_count: :desc, name: :asc)
        when 'reviews_desc'
          scope.reorder(rating_count: :desc, rating_avg: :desc, name: :asc)
        when 'name', 'name_asc'
          scope.reorder(name: :asc)
        when 'newest', 'created_at'
          scope.reorder(created_at: :desc)
        else
          scope.reorder(
            ::CategoryDiscovery::LocalSolarScope.organic_order_sql(
              state: state,
              city: city,
              vertical: vertical
            )
          )
        end
      end

      def parsed_category_ids
        Array(params[:category_ids]).flat_map { |value| value.to_s.split(',') }
                                    .map(&:to_i)
                                    .select(&:positive?)
                                    .uniq
      end

      def parsed_project_types
        requested = Array(params[:project_types]).flat_map { |value| value.to_s.split(',') }
                                                 .map(&:strip)
                                                 .reject(&:blank?)

        requested.filter_map do |value|
          ::Company::PROJECT_TYPES.find { |project_type| same_project_type?(project_type, value) }
        end.uniq
      end

      def location_payload(state, city)
        vertical_slug = resolved_vertical
        if city.present?
          slug = ::Locations::CoverageNormalizer.city_slug(city)
          {
            scope: 'city',
            state: state,
            state_name: state_name(state),
            city: city,
            city_slug: slug,
            canonical_path: "/companies/#{vertical_slug}/#{state.downcase}/#{slug}",
            ranking_path: "/melhores-empresas/#{vertical_slug}/#{state.downcase}/#{slug}"
          }
        else
          {
            scope: 'state',
            state: state,
            state_name: state_name(state),
            city: nil,
            city_slug: nil,
            canonical_path: "/companies/#{vertical_slug}/#{state.downcase}",
            ranking_path: "/melhores-empresas/#{vertical_slug}/#{state.downcase}"
          }
        end
      end

      def seo_payload(state, city, local_decision)
        locality = city.present? ? "#{city}/#{state}" : state_name(state)
        vertical_name = 'energia solar'
        if params[:vertical].present?
          vertical_cat = ::Category.main_categories.active.find_by(seo_url: params[:vertical])
          vertical_name = vertical_cat.name.downcase if vertical_cat.present?
        end
        title = "Empresas de #{vertical_name} em #{locality} | Avalia Solar"
        description = "Compare empresas de #{vertical_name} que atendem #{locality}. " \
                      'Veja reputação, serviços, localização e canais oficiais no Avalia Solar.'

        indexable = local_decision.respond_to?(:indexable) ? local_decision.indexable : !!local_decision
        fallback_robots = indexable ? 'index,follow' : 'noindex,follow'
        robots = local_decision.respond_to?(:robots) ? local_decision.robots : fallback_robots
        reason_codes = local_decision.respond_to?(:reason_codes) ? local_decision.reason_codes : []

        {
          title: title,
          description: description,
          indexable: indexable,
          robots: robots,
          reason_codes: reason_codes,
          quality_score: local_decision.respond_to?(:quality_score) ? local_decision.quality_score : nil,
          publication_tier: local_decision.respond_to?(:publication_tier) ? local_decision.publication_tier : nil
        }
      end

      def stats_payload(scope)
        clean = scope.except(:includes, :preload, :eager_load, :order)
        {
          total_companies: clean.distinct.count('companies.id'),
          verified_companies: clean.where(companies: { verified: true }).distinct.count('companies.id'),
          featured_companies: clean.where(companies: { featured: true }).distinct.count('companies.id'),
          sponsored_companies: clean.where(companies: { sponsored: true }).distinct.count('companies.id'),
          installers_count: clean.where(companies: { segment: %w[installer integrator] })
                                 .distinct.count('companies.id'),
          generated_at: Time.current.iso8601
        }
      end

      def market_intelligence_payload(scope, state:, city:)
        rows = ::Company.where(id: company_ids_for(scope))
                        .pluck(
                          :segment, :state, :city, :verified,
                          :rating_avg, :rating_count, :founded_year, :services_offered
                        )

        installers_count = rows.count { |row| %w[installer integrator].include?(row[0].to_s) }
        local_hq_count = if city.present?
                           rows.count { |row| row[1].to_s.upcase == state && same_city?(row[2], city) }
                         else
                           rows.count { |row| row[1].to_s.upcase == state }
                         end
        regional_coverage_count = [rows.size - local_hq_count, 0].max

        review_counts = rows.map { |row| row[5].to_i }.select(&:positive?)
        total_reviews = review_counts.sum
        weighted_sum = rows.sum do |row|
          row[5].to_i.positive? && row[4].to_f.positive? ? row[4].to_f * row[5].to_i : 0.0
        end
        weighted_avg = total_reviews.positive? && weighted_sum.positive? ? (weighted_sum / total_reviews).round(1) : nil

        current_year = Time.current.year
        founded_years = rows.filter_map do |row|
          yr = row[6].to_i
          yr if yr.between?(1980, current_year)
        end

        service_counts = Hash.new(0)
        rows.each do |row|
          Array(row[7]).each do |svc|
            label = svc.to_s.strip
            service_counts[label] += 1 if label.present?
          end
        end
        top_services = service_counts.sort_by { |name, cnt| [-cnt, name] }
                                     .first(5)
                                     .map { |name, cnt| { name: name, count: cnt } }
        avg_years = if founded_years.size >= 2
                      ((founded_years.sum { |y| current_year - y }).to_f / founded_years.size).round
                    end

        {
          sample_size: rows.size,
          installers_count: installers_count,
          local_hq_count: local_hq_count,
          regional_coverage_count: regional_coverage_count,
          approved_reviews_count: total_reviews,
          weighted_avg_rating: weighted_avg,
          oldest_founded_year: founded_years.size >= 2 ? founded_years.min : nil,
          avg_years_active: avg_years,
          top_services: top_services,
          provenance: {
            source: 'Avalia Solar Marketplace Database',
            organic_ranking_policy: 'Meritocracia orgânica sem interferência comercial',
            updated_at: Time.current.iso8601
          }
        }
      end

      def categories_payload(scope)
        ::Category.joins(:companies)
                  .where(companies: { id: company_ids_for(scope) })
                  .group('categories.id')
                  .select('categories.*, COUNT(DISTINCT companies.id) AS local_companies_count')
                  .order(Arel.sql('local_companies_count DESC, categories.name ASC'))
                  .limit(12)
                  .map do |category|
                    {
                      id: category.id,
                      name: category.name,
                      seo_url: category.seo_url,
                      companies_count: category.read_attribute(:local_companies_count).to_i
                    }
        end
      end

      def project_types_payload(scope)
        counts = Hash.new(0)

        ::Company.where(id: company_ids_for(scope)).pluck(:project_types).each do |values|
          Array(values).each do |value|
            canonical = ::Company::PROJECT_TYPES.find { |project_type| same_project_type?(project_type, value) }
            counts[canonical] += 1 if canonical.present?
          end
        end

        ::Company::PROJECT_TYPES.map do |project_type|
          {
            name: project_type,
            companies_count: counts[project_type]
          }
        end
      end

      def sponsored_companies_payload(scope, state:, city:)
        scope.where('companies.sponsored = ? OR companies.featured = ?', true, true)
             .reorder(::CategoryDiscovery::LocalSolarScope.sponsored_order_sql)
             .limit(4)
             .map { |company| company_card_payload(company, state: state, city: city) }
      end

      def featured_companies_payload(scope, state:, city:)
        scope.where('companies.featured = ? OR companies.sponsored = ? OR companies.verified = ?', true, true, true)
             .reorder(::CategoryDiscovery::LocalSolarScope.sponsored_order_sql)
             .limit(6)
             .map { |company| company_card_payload(company, state: state, city: city) }
      end

      def nearby_locations_payload(state, city, vertical = resolved_vertical)
        scope = ::CategoryDiscovery::LocalSolarScope.base_for_vertical(vertical: vertical)
                                                    .where(state: state)
                                                    .where.not(city: [nil, ''])

        rows = scope.group(:city).pluck(
          :city,
          Arel.sql('COUNT(DISTINCT companies.id)'),
          Arel.sql('COUNT(DISTINCT CASE WHEN companies.verified THEN companies.id END)'),
          Arel.sql('AVG(companies.latitude)'),
          Arel.sql('AVG(companies.longitude)')
        )

        origin_coords = if city.present?
                          match = rows.find { |row| same_city?(row[0], city) }
                          [match[3]&.to_f, match[4]&.to_f] if match && match[3].present? && match[4].present?
                        end

        candidates = rows.filter_map do |name, count, verified_count, avg_lat, avg_lng|
          next if city.present? && same_city?(name, city)

          decision = ::CategoryDiscovery::LocalPagePolicy.evaluate_counts(
            total_count: count.to_i,
            verified_count: verified_count.to_i,
            state: state,
            city: name
          )
          next unless decision.indexable

          distance_km = if origin_coords && avg_lat.present? && avg_lng.present?
                          haversine_km(origin_coords[0], origin_coords[1], avg_lat.to_f, avg_lng.to_f).round(1)
                        end

          {
            state: state,
            city: name,
            href: "/companies/#{vertical}/#{state.downcase}/#{::Locations::CoverageNormalizer.city_slug(name)}",
            companies_count: count.to_i,
            distance_km: distance_km
          }
        end

        candidates.sort_by do |item|
          if item[:distance_km].present?
            [0, item[:distance_km], -item[:companies_count], item[:city].to_s]
          else
            [1, 0, -item[:companies_count], item[:city].to_s]
          end
        end.first(8)
      end

      def haversine_km(lat1, lng1, lat2, lng2)
        rad_per_deg = Math::PI / 180.0
        dlat = (lat2 - lat1) * rad_per_deg
        dlng = (lng2 - lng1) * rad_per_deg
        a = Math.sin(dlat / 2)**2 +
            Math.cos(lat1 * rad_per_deg) * Math.cos(lat2 * rad_per_deg) * Math.sin(dlng / 2)**2
        2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt([a, 1.0].min))
      end

      def filters_payload
        {
          q: params[:q].to_s,
          category_ids: parsed_category_ids,
          featured: params[:featured],
          verified: params[:verified],
          segment: params[:segment],
          min_rating: params[:min_rating],
          sort: params[:sort].presence || 'recommended'
        }
      end

      def company_card_payload(company, state: nil, city: nil)
        categories = company.categories.to_a
        city_hq_match = if city.present? && state.present?
                          company.state.to_s.upcase == state && same_city?(company.city, city)
                        else
                          state.present? && company.state.to_s.upcase == state
                        end

        {
          id: company.id,
          slug: company.slug,
          name: company.name,
          city: company.city,
          state: company.state,
          segment: company.respond_to?(:segment) ? company.segment : nil,
          founded_year: company.respond_to?(:founded_year) ? company.founded_year : nil,
          services_offered: company.respond_to?(:services_offered) ? (company.services_offered || []) : [],
          city_hq_match: city_hq_match,
          rating_avg: company.rating_avg,
          rating_count: company.rating_count,
          featured: company.featured,
          verified: company.verified,
          sponsored: company.sponsored,
          logo_url: company.logo_url,
          banner_url: company.banner_url,
          primary_category: categories.first&.name,
          category_ids: categories.take(5).map(&:id),
          project_types: company.project_types || [],
          feature_access: company.respond_to?(:feature_access) ? company.feature_access : {}
        }
      end

      def same_city?(left, right)
        ::Locations::CoverageNormalizer.city_slug(left) == ::Locations::CoverageNormalizer.city_slug(right)
      end

      def same_project_type?(left, right)
        normalize_project_type(left) == normalize_project_type(right)
      end

      def normalize_project_type(value)
        safe_value = value.to_s.encode('UTF-8', invalid: :replace, undef: :replace, replace: '')
        I18n.transliterate(safe_value).downcase.gsub(/[^a-z0-9]+/, ' ').squish
      end

      def state_name(state)
        ::Locations::BrLocations.states.find { |item| item['acronym'] == state }&.fetch('name', state) || state
      end
    end
  end
end
