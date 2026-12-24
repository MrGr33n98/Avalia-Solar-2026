module Api
  module V1
    class SitemapsController < ApplicationController
      # Ignorar autenticação/autorização para sitemap endpoints
      skip_before_action :authenticate_request, raise: false
      skip_before_action :authorize_request, raise: false

      def categories
        # O exportador avalia a indexabilidade categoria a categoria e levava ~4 s, perto do
        # timeout de 6 s do front; logo após um deploy (app frio) estourava e o sitemap saía 503.
        # Cache curto, versionado pela última alteração de categoria.
        cache_key = [
          'sitemap_categories/v1', ::Category.maximum(:updated_at)&.to_i,
          params[:cursor].to_s, (params[:limit] || params[:per_page]).to_s
        ]
        result = Rails.cache.fetch(cache_key, expires_in: 10.minutes) do
          ::CategoryDiscovery::SitemapExporter.call(
            cursor: params[:cursor],
            limit: params[:limit] || params[:per_page]
          )
        end

        Rails.logger.info(
          "[SitemapsController#categories] count=#{result.dig(:meta, :count)} " \
          "has_more=#{result.dig(:meta, :has_more)} duration_ms=#{result.dig(:meta, :duration_ms)}"
        )

        render json: result, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#categories] #{e.class}: #{e.message}")
        Sentry.capture_exception(e) if defined?(Sentry)
        render json: { error: 'Falha ao exportar sitemap de categorias' }, status: :service_unavailable
      end

      # Feed leve e ultra-rápido de empresas para sitemaps, sem carregar relacionamentos pesados.
      def companies
        page = [params[:page].to_i, 1].max
        per_page = (params[:per_page].presence || 500).to_i.clamp(1, 1000)

        cache_key = ['sitemap_companies/v2', ::Company.maximum(:updated_at)&.to_i, page, per_page]
        payload = Rails.cache.fetch(cache_key, expires_in: 30.minutes) do
          build_companies_sitemap_payload(page: page, per_page: per_page)
        end

        response.headers['Cache-Control'] = 'public, max-age=1800, stale-while-revalidate=86400'
        render json: payload, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#companies] #{e.class}: #{e.message}")
        response.headers['Cache-Control'] = 'no-store'
        render json: { data: [] }, status: :service_unavailable
      end

      def products
        page = [params[:page].to_i, 1].max
        per_page = [[params[:per_page].to_i, 1].max, 1000].min
        curated_only = ActiveModel::Type::Boolean.new.cast(
          params[:curated_only].presence || ENV.fetch('SITEMAP_PRODUCTS_CURATED_ONLY', 'false')
        )

        cache_key = [
          'sitemap_products/v2',
          ::Product.maximum(:updated_at)&.to_i,
          page,
          per_page,
          curated_only
        ]
        payload = Rails.cache.fetch(cache_key, expires_in: 30.minutes) do
          scope = ::Product.left_joins(:company)
                           .where(products: { status: 'active' })
                           .where('products.company_id IS NULL OR companies.status = ?', 'active')

          if curated_only
            scope = scope.where("COALESCE(products.image_url, '') <> '' OR products.company_id IS NOT NULL")
          end

          priority_order = Arel.sql(
            "CASE WHEN products.company_id IS NOT NULL THEN 0 WHEN COALESCE(products.image_url, '') <> '' THEN 1 ELSE 2 END, products.id ASC"
          )
          records = scope.order(priority_order)
                         .limit(per_page)
                         .offset((page - 1) * per_page)
                         .pluck('products.id', 'products.name', 'products.updated_at', 'products.image_url')
          last_modified = records.filter_map { |row| row[2] }.max&.iso8601

          {
            data: records.map do |id, name, updated_at, image_url|
              {
                id: id,
                slug: ::Seo::ProductPath.slug(id, name),
                name: name,
                updated_at: updated_at,
                image_url: safe_https_url(image_url)
              }
            end,
            meta: { count: records.size, page: page, per_page: per_page, last_modified: last_modified }
          }
        end

        response.headers['Cache-Control'] = 'public, max-age=1800, stale-while-revalidate=86400'
        render json: payload, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#products] #{e.class}: #{e.message}")
        response.headers['Cache-Control'] = 'no-store'
        render json: { error: 'Products sitemap temporarily unavailable' }, status: :service_unavailable
      end

      def local_rankings
        begin
          data = Rails.cache.fetch('sitemap_local_rankings', expires_in: 1.hour) do
            fetch_local_rankings
          end
          last_modified = data.filter_map { |row| row[:updated_at] }.max&.iso8601

          render json: { data: data, meta: { count: data.size, last_modified: last_modified } }, status: :ok
        rescue StandardError => e
          Rails.logger.error("[SitemapsController] Failed to generate local rankings: #{e.message}")
          response.headers['Cache-Control'] = 'no-store'
          render json: { error: 'Local rankings sitemap temporarily unavailable' }, status: :service_unavailable
        end
      end

      def group_posts
        begin
          data = Rails.cache.fetch('sitemap_group_posts', expires_in: 1.hour) do
            fetch_group_posts_data
          end
          last_modified = data.filter_map { |row| row[:updated_at] }.max&.iso8601

          render json: { data: data, meta: { count: data.size, last_modified: last_modified } }, status: :ok
        rescue StandardError => e
          Rails.logger.error("[SitemapsController] Failed to generate group posts sitemap: #{e.message}")
          response.headers['Cache-Control'] = 'no-store'
          render json: { error: 'Group posts sitemap temporarily unavailable' }, status: :service_unavailable
        end
      end

      # Paginação cursor-like por página, somente empresas e serviços publicados.
      def services
        page = [params[:page].to_i, 1].max
        per_page = [[params[:per_page].to_i, 1].max, 500].min

        scope = ::CompanyService.joins(:company)
                                .where(company_services: { status: 'active' }, companies: { status: 'active' })
                                .order('company_services.id ASC')

        records = scope.limit(per_page).offset((page - 1) * per_page)
                       .pluck('companies.slug', 'company_services.slug', 'company_services.updated_at')
        items = records.filter_map do |company_slug, service_slug, updated_at|
          next if company_slug.blank? || service_slug.blank?

          { company_slug: company_slug, service_slug: service_slug, updated_at: updated_at }
        end
        last_modified = items.filter_map { |row| row[:updated_at] }.max&.iso8601
        render json: { data: items, meta: { count: items.size, last_modified: last_modified } }, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#services] #{e.class}: #{e.message}")
        render json: { data: [] }, status: :service_unavailable
      end

      def local_solar_pages
        result = ::CategoryDiscovery::LocalSolarSitemapExporter.call
        response.headers['Cache-Control'] = 'public, max-age=900, stale-while-revalidate=3600'
        render json: result, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#local_solar_pages] #{e.class}: #{e.message}")
        response.headers['Cache-Control'] = 'no-store'
        render json: { error: 'Local solar sitemap temporarily unavailable' }, status: :service_unavailable
      end

      def aeo_summary
        payload = Rails.cache.fetch('sitemap_aeo_summary_v1', expires_in: 1.day) do
          top_categories = ::Category.where(status: 'active')
                                     .order(companies_count: :desc, id: :asc)
                                     .limit(12)
                                     .pluck(:id, :name, :seo_url, :companies_count)
                                     .map do |id, name, seo_url, count|
                                       { id: id, name: name, slug: seo_url, companies_count: count.to_i }
                                     end

          {
            data: {
              reference_date: Date.current.iso8601,
              companies_count: ::Company.where(status: 'active').count,
              categories_count: ::Category.where(status: 'active').count,
              approved_reviews_count: ::Review.approved_only.count,
              top_categories: top_categories,
              local_rankings: fetch_local_rankings.first(50)
            }
          }
        end

        response.headers['Cache-Control'] = 'public, max-age=3600, stale-while-revalidate=86400'
        render json: payload, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#aeo_summary] #{e.class}: #{e.message}")
        response.headers['Cache-Control'] = 'no-store'
        render json: { error: 'AEO summary temporarily unavailable' }, status: :service_unavailable
      end

      private

      def build_companies_sitemap_payload(page:, per_page:)
        scope = ::Company.where(status: 'active')
                         .where.not(slug: [nil, ''])
                         .order('id ASC')

        records = scope.limit(per_page).offset((page - 1) * per_page)
                       .pluck(:id, :slug, :name, :updated_at)
        last_modified = records.filter_map { |row| row[3] }.max&.iso8601

        {
          data: records.map do |id, slug, name, updated_at|
            { id: id, slug: slug, name: name, updated_at: updated_at, logo_url: nil }
          end,
          meta: { count: records.size, page: page, per_page: per_page, last_modified: last_modified }
        }
      end

      def fetch_local_rankings
        min_companies = ENV.fetch('SEO_LOCAL_RANKING_MIN_COMPANIES', 3).to_i
        min_reviews = ENV.fetch('SEO_LOCAL_RANKING_MIN_REVIEWS', 1).to_i

        # Combinações categoria × UF × cidade com pelo menos min_companies empresas ativas
        # e min_reviews avaliações aprovadas acumuladas (critério anti-thin-page).
        results = ::Company.joins(:categories)
                           .where(companies: { status: 'active' }, categories: { status: 'active' })
                           .where.not(companies: { city: [nil, ''] })
                           .where.not(companies: { state: [nil, ''] })
                           .group('categories.seo_url', 'companies.state', 'companies.city')
                           .having('COUNT(companies.id) >= ? AND COALESCE(SUM(companies.rating_count), 0) >= ?',
                                   min_companies, min_reviews)
                           .pluck(
                             'categories.seo_url',
                             'companies.state',
                             'companies.city',
                             'MAX(companies.updated_at)',
                             'COUNT(companies.id)'
                           )

        # A página /melhores-empresas/:categoria/:uf/:cidade consulta por UF: somente
        # UFs brasileiras válidas e cidades com slug entram; o restante é ignorado em vez
        # de invalidar o sitemap.
        results.filter_map { |row| local_ranking_entry(*row) }
               .uniq { |r| "#{r[:category_slug]}-#{r[:state]}-#{r[:city_slug]}" }
      end

      def local_ranking_entry(category_slug, state, city, updated_at, companies_count = nil)
        uf = state.to_s.strip.upcase
        city_slug = ::Locations::CoverageNormalizer.city_slug(city)
        return if category_slug.blank? || city_slug.blank? || !::Locations::BrLocations.valid_state?(uf)

        {
          category_slug: category_slug,
          state: uf.downcase,
          city_slug: city_slug,
          city_name: city.to_s.strip,
          companies_count: companies_count.to_i,
          updated_at: updated_at
        }
      end

      def fetch_group_posts_data
        ::GroupPost.joins(:group)
                   .where(groups: { visibility: 'public', status: 'active' })
                   .where(group_posts: { status: 'published' })
                   .pluck('groups.slug', 'group_posts.id', 'group_posts.updated_at')
                   .map do |group_slug, post_id, updated_at|
                     {
                       group_slug: group_slug,
                       post_id: post_id,
                       updated_at: updated_at
                     }
                   end
      end
      def safe_https_url(value)
        url = value.to_s.strip
        url.start_with?('https://') ? url : nil
      end
    end
  end
end
