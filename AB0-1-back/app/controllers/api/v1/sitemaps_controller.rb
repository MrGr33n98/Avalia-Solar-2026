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
        per_page = [[params[:per_page].to_i, 1].max, 1000].min

        scope = ::Company.where(status: 'active')
                         .where.not(slug: [nil, ''])
                         .order('id ASC')

        records = scope.limit(per_page).offset((page - 1) * per_page)
                       .pluck(:id, :slug, :name, :updated_at)

        response.headers['Cache-Control'] = 'public, max-age=1800, stale-while-revalidate=86400'
        render json: {
          data: records.map do |id, slug, name, updated_at|
            { id: id, slug: slug, name: name, updated_at: updated_at }
          end
        }, status: :ok
      rescue StandardError => e
        Rails.logger.error("[SitemapsController#companies] #{e.class}: #{e.message}")
        render json: { data: [] }, status: :service_unavailable
      end

      def local_rankings
        begin
          data = Rails.cache.fetch('sitemap_local_rankings', expires_in: 1.hour) do
            fetch_local_rankings
          end

          render json: { data: data }, status: :ok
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

          render json: { data: data }, status: :ok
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
        render json: {
          data: records.filter_map do |company_slug, service_slug, updated_at|
            next if company_slug.blank? || service_slug.blank?
            { company_slug: company_slug, service_slug: service_slug, updated_at: updated_at }
          end
        }, status: :ok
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

      private

      def fetch_local_rankings
        # Combinações categoria × UF × cidade com pelo menos 3 empresas ativas.
        # Os dois `where.not` precisam ser separados: com um hash único o Rails (>= 6.1)
        # gera NOT (city vazia AND state vazio), deixando passar empresas com cidade e sem
        # UF (ex.: empresas internacionais), o que derrubava o sitemap inteiro com 503.
        results = ::Company.joins(:categories)
                           .where(companies: { status: 'active' }, categories: { status: 'active' })
                           .where.not(companies: { city: [nil, ''] })
                           .where.not(companies: { state: [nil, ''] })
                           .group('categories.seo_url', 'companies.state', 'companies.city')
                           .having('COUNT(companies.id) >= 3')
                           .pluck('categories.seo_url', 'companies.state', 'companies.city', 'MAX(companies.updated_at)', 'COUNT(companies.id)')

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
    end
  end
end
