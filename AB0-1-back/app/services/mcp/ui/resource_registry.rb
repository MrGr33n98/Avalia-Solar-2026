# frozen_string_literal: true

require 'uri'

module Mcp
  module Ui
    # Allowlisted registry and static HTML bundle reader for MCP Apps UI surfaces.
    # Feature-flagged OFF by default in production; never accepts arbitrary file paths.
    class ResourceRegistry
      MIME_TYPE = 'text/html;profile=mcp-app'
      UI_FLAG = 'MCP_UI_ENABLED'

      SURFACES = {
        'list_integrators' => {
          key: 'search',
          file: 'search.v1.html',
          uri: 'ui://avalia-solar/search/v1.html',
          name: 'Avalia Solar Search',
          description: 'Grade interativa com empresas integradoras, notas, cidade/UF e verificação no Avalia Solar.',
          flag: 'MCP_UI_SEARCH_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'show_integrator_profile' => {
          key: 'profile',
          file: 'profile.v1.html',
          uri: 'ui://avalia-solar/profile/v1.html',
          name: 'Avalia Solar Profile',
          description: 'Perfil completo do integrador solar com serviços, região atendida e selo de verificação.',
          flag: 'MCP_UI_PROFILE_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'get_integrator_reputation' => {
          key: 'reputation',
          file: 'reputation.v1.html',
          uri: 'ui://avalia-solar/reputation/v1.html',
          name: 'Avalia Solar Reputation',
          description: 'Painel de reputação do integrador com média de notas, total de avaliações e distribuição.',
          flag: 'MCP_UI_REPUTATION_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'compare_integrators' => {
          key: 'compare',
          file: 'compare.v1.html',
          uri: 'ui://avalia-solar/compare/v1.html',
          name: 'Avalia Solar Compare',
          description: 'Tabela comparativa lado a lado entre 2 ou 3 empresas integradoras.',
          flag: 'MCP_UI_COMPARE_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'list_solar_categories' => {
          key: 'categories',
          file: 'categories.v1.html',
          uri: 'ui://avalia-solar/categories/v1.html',
          name: 'Avalia Solar Categories',
          description: 'Diretório interativo de categorias solares e filtro rápido para pesquisar integradores.',
          flag: 'MCP_UI_CATEGORIES_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'show_storefront_profile' => {
          key: 'storefront',
          file: 'storefront.v1.html',
          uri: 'ui://avalia-solar/storefront/v1.html',
          name: 'Avalia Solar Storefront',
          description: 'Vitrine digital completa do integrador solar com catálogo de produtos, projetos executados e simulador.',
          flag: 'MCP_UI_STOREFRONT_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'compare_battlecard' => {
          key: 'battlecard',
          file: 'battlecard.v1.html',
          uri: 'ui://avalia-solar/battlecard/v2.html',
          name: 'Avalia Solar Battlecard',
          description: 'Matriz comparativa v2 lado a lado entre integradores e marcas solares com evidências verificadas.',
          flag: 'MCP_UI_BATTLECARD_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_market_radar' => {
          key: 'market-radar',
          file: 'market-radar.v1.html',
          uri: 'ui://avalia-solar/market-radar/v2.html',
          name: 'Avalia Solar Market Radar',
          description: 'Radar competitivo de mercado solar com quadrantes de reputação, catálogo e cobertura regional.',
          flag: 'MCP_UI_MARKET_RADAR_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_reputation_intelligence' => {
          key: 'reputation-intelligence',
          file: 'reputation-intelligence.v1.html',
          uri: 'ui://avalia-solar/reputation-intelligence/v2.html',
          name: 'Avalia Solar Reputation Intelligence',
          description: 'Benchmark de reputação e confiança da marca solar frente à coorte da categoria.',
          flag: 'MCP_UI_REPUTATION_INTELLIGENCE_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_company_copilot' => {
          key: 'company-copilot',
          file: 'company-copilot.v1.html',
          uri: 'ui://avalia-solar/company-copilot/v2.html',
          name: 'Avalia Solar Company Copilot',
          description: 'Copiloto executivo da empresa com resumo operacional, alertas de perfil e plano de ação.',
          flag: 'MCP_UI_COMPANY_COPILOT_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_company_operations' => {
          key: 'company-operations',
          file: 'company-operations.v1.html',
          uri: 'ui://avalia-solar/company-operations/v2.html',
          name: 'Avalia Solar Company Operations',
          description: 'Painel operacional de leads, catálogo, saúde da Brand Page e recomendações acionáveis.',
          flag: 'MCP_UI_COMPANY_OPERATIONS_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_enterprise_analytics' => {
          key: 'enterprise-analytics',
          file: 'enterprise-analytics.v1.html',
          uri: 'ui://avalia-solar/enterprise-analytics/v2.html',
          name: 'Avalia Solar Enterprise Analytics',
          description: 'Inteligência competitiva de lacunas frente a concorrentes diretos da mesma categoria.',
          flag: 'MCP_UI_ENTERPRISE_ANALYTICS_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_enterprise_simulator' => {
          key: 'enterprise-simulator',
          file: 'enterprise-simulator.v1.html',
          uri: 'ui://avalia-solar/enterprise-simulator/v2.html',
          name: 'Avalia Solar Enterprise Simulator',
          description: 'Simulador interativo de conversão, volume de visitas e ticket médio para integradores solares.',
          flag: 'MCP_UI_ENTERPRISE_SIMULATOR_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'get_enterprise_review' => {
          key: 'enterprise-review',
          file: 'enterprise-review.v1.html',
          uri: 'ui://avalia-solar/enterprise-review/v2.html',
          name: 'Avalia Solar Enterprise Review',
          description: 'Revisão executiva de valor da assinatura, KPIs verificados e histórico de performance.',
          flag: 'MCP_UI_ENTERPRISE_REVIEW_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'smart_company_match' => {
          key: 'public-commerce-match',
          file: 'public-commerce-match.v1.html',
          uri: 'ui://avalia-solar/public-commerce-match/v2.html',
          name: 'Avalia Solar Commerce Match',
          description: 'Correspondência inteligente de empresas e marcas solares com cobertura regional e critérios.',
          flag: 'MCP_UI_COMMERCE_MATCH_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'analyze_solar_quote' => {
          key: 'public-quote-analyzer',
          file: 'public-quote-analyzer.v1.html',
          uri: 'ui://avalia-solar/public-quote-analyzer/v2.html',
          name: 'Avalia Solar Quote Analyzer',
          description: 'Analisador de orçamento solar com detecção de marcas no catálogo e checklist de compatibilidade.',
          flag: 'MCP_UI_QUOTE_ANALYZER_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze,
        'search_products' => {
          key: 'products',
          file: 'products.v1.html',
          uri: 'ui://avalia-solar/products/v1.html',
          name: 'Avalia Solar Products',
          description: 'Catálogo interativo de produtos solares e EV com filtros técnicos, especificações declaradas e seleção para comparação.',
          flag: 'MCP_UI_PRODUCTS_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'get_product_facets' => {
          key: 'products',
          file: 'products.v1.html',
          uri: 'ui://avalia-solar/products/v1.html',
          name: 'Avalia Solar Products',
          description: 'Explorador interativo de famílias técnicas, categorias, marcas e facetas do catálogo de produtos.',
          flag: 'MCP_UI_PRODUCTS_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'get_product_details' => {
          key: 'product',
          file: 'product.v1.html',
          uri: 'ui://avalia-solar/product/v1.html',
          name: 'Avalia Solar Product Passport',
          description: 'Ficha técnica detalhada do produto com separação entre marca, fabricante, vínculos declarados e oferta comercial.',
          flag: 'MCP_UI_PRODUCT_DETAILS_ENABLED',
          display_modes: %w[inline fullscreen]
        }.freeze,
        'compare_products' => {
          key: 'product-compare',
          file: 'product-compare.v1.html',
          uri: 'ui://avalia-solar/product-compare/v1.html',
          name: 'Avalia Solar Product Compare',
          description: 'Comparador técnico de 2 a 4 produtos separando evidências verificadas de valores declarados sem ranking automático.',
          flag: 'MCP_UI_PRODUCT_COMPARE_ENABLED',
          display_modes: %w[fullscreen inline]
        }.freeze
      }.freeze

      PROFILE_V2 = SURFACES.fetch('show_integrator_profile').merge(
        uri: 'ui://avalia-solar/profile/v2.html'
      ).freeze
      URI_INDEX = SURFACES.values.index_by { |entry| entry[:uri] }.freeze

      # Superfícies novas ficam desligadas até o canary (ENV == 'true').
      CANARY_FLAGS = %w[
        MCP_UI_STOREFRONT_ENABLED
        MCP_UI_BATTLECARD_ENABLED
        MCP_UI_MARKET_RADAR_ENABLED
        MCP_UI_REPUTATION_INTELLIGENCE_ENABLED
        MCP_UI_COMPANY_COPILOT_ENABLED
        MCP_UI_COMPANY_OPERATIONS_ENABLED
        MCP_UI_ENTERPRISE_ANALYTICS_ENABLED
        MCP_UI_ENTERPRISE_SIMULATOR_ENABLED
        MCP_UI_ENTERPRISE_REVIEW_ENABLED
        MCP_UI_COMMERCE_MATCH_ENABLED
        MCP_UI_QUOTE_ANALYZER_ENABLED
        MCP_UI_PRODUCTS_ENABLED
        MCP_UI_PRODUCT_DETAILS_ENABLED
        MCP_UI_PRODUCT_COMPARE_ENABLED
      ].freeze

      class << self
        def enabled?
          ENV[UI_FLAG] == 'true'
        end

        def surface_enabled?(entry)
          return false unless enabled? && entry.present?

          if CANARY_FLAGS.include?(entry[:flag])
            ENV[entry[:flag]] == 'true'
          else
            ENV[entry[:flag]] != 'false'
          end
        end

        def server_capabilities
          return { tools: {} } unless enabled?

          {
            tools: {},
            resources: { listChanged: false },
            extensions: {
              'io.modelcontextprotocol/ui' => {
                mimeTypes: [MIME_TYPE]
              }
            }
          }
        end

        def list
          return [] unless enabled?

          SURFACES.keys.filter_map do |name|
            entry = surface_for(name)
            next unless surface_enabled?(entry) && safe_bundle_path(entry)

            {
              'uri' => entry[:uri],
              'name' => entry[:name],
              'mimeType' => MIME_TYPE,
              '_meta' => resource_meta(entry)
            }
          end.uniq { |resource| resource['uri'] }
        end

        # Public transport must never discover tenant-scoped resource bundles, even
        # when their independent canary flags are enabled.
        def public_list
          list.select { |resource| public_resource_uris.include?(resource['uri']) }
        end

        def public_read(uri)
          return nil unless public_resource_uris.include?(uri)

          read(uri)
        end

        def read(uri)
          return nil unless enabled? && uri.is_a?(String)

          entry = if uri == PROFILE_V2[:uri] && profile_v2_enabled?
                    PROFILE_V2
                  else
                    URI_INDEX[uri]
                  end
          return nil unless surface_enabled?(entry)

          path = safe_bundle_path(entry)
          return nil unless path

          {
            'uri' => entry[:uri],
            'mimeType' => MIME_TYPE,
            'text' => File.binread(path).force_encoding('UTF-8'),
            '_meta' => resource_meta(entry)
          }
        end

        def tool_meta(tool_name)
          entry = surface_for(tool_name.to_s)
          return nil unless surface_enabled?(entry) && safe_bundle_path(entry)

          {
            'ui' => {
              'resourceUri' => entry[:uri],
              'visibility' => %w[model app]
            },
            'ui/resourceUri' => entry[:uri],
            'openai/outputTemplate' => entry[:uri],
            'openai/widgetAccessible' => true,
            'openai/widgetPrefersBorder' => true,
            'openai/widgetDescription' => entry[:description]
          }
        end

        private

        def public_resource_uris
          Mcp::PublicToolRegistry.names.flat_map do |name|
            entry = SURFACES[name]
            next [] unless surface_enabled?(entry)

            [entry[:uri], surface_for(name)[:uri]]
          end.uniq
        end

        def profile_v2_enabled?
          %w[
            MCP_BRAND_PROFILE_HERO_ENABLED MCP_BRAND_PROFILE_PORTFOLIO_ENABLED
            MCP_BRAND_PROFILE_GALLERY_ENABLED MCP_BRAND_PROFILE_CATALOG_ENABLED MCP_BRAND_PROFILE_TRUST_ENABLED
          ]
            .any? { |flag| ENV[flag] == 'true' }
        end

        def surface_for(name)
          return PROFILE_V2 if name == 'show_integrator_profile' && profile_v2_enabled?

          SURFACES[name]
        end

        def base_dir
          raw = ENV['MCP_UI_DIST_DIR'].to_s.strip
          Pathname.new(raw.presence || Rails.root.join('public', 'mcp-ui').to_s)
        end

        def safe_bundle_path(entry)
          dir = base_dir
          return nil unless File.directory?(dir)

          real_dir = File.realpath(dir)
          candidate = File.join(real_dir, entry[:file])
          return nil unless File.file?(candidate)

          real_file = File.realpath(candidate)
          real_file.start_with?("#{real_dir}/") ? real_file : nil
        rescue SystemCallError
          nil
        end

        def resource_meta(entry)
          resource_domains = allowed_resource_domains
          ui_meta = {
            'prefersBorder' => true,
            'csp' => {
              'connectDomains' => [],
              'resourceDomains' => resource_domains,
              'frameDomains' => []
            }
          }
          origin = safe_https_origin(ENV.fetch('MCP_UI_ORIGIN', nil))
          ui_meta['domain'] = origin if origin

          {
            'ui' => ui_meta,
            'openai/widgetCSP' => {
              'connect_domains' => [],
              'resource_domains' => resource_domains,
              'frame_domains' => []
            },
            'openai/ui' => { 'availableDisplayModes' => entry[:display_modes] },
            'openai/widgetPrefersBorder' => true,
            'openai/widgetDescription' => entry[:description]
          }
        end

        def allowed_resource_domains
          configured = ENV['MCP_UI_RESOURCE_DOMAINS'].to_s.split(',').filter_map do |raw|
            safe_https_origin(raw)
          end
          derived = derived_storage_resource_domains
          (configured + derived + public_logo_resource_domains).uniq
        end

        # Explicit public asset origins returned by the live company catalog, even when
        # a deployment still supplies an older MCP_UI_RESOURCE_DOMAINS value.
        def public_logo_resource_domains
          %w[
            https://avalia-backups.nyc3.digitaloceanspaces.com
            https://avalia-backups.nyc3.cdn.digitaloceanspaces.com
            https://www.avaliasolar.com.br
            https://api.avaliasolar.com.br
          ]
        end

        def derived_storage_resource_domains
          # SPACES_CDN_HOST é o host que Company#direct_public_spaces_url usa nas logos; fora
          # do CSP o host MCP bloqueia o <img> e o widget mostra só as iniciais.
          candidates = [ENV.fetch('SPACES_ENDPOINT', nil), ENV.fetch('ACTIVE_STORAGE_HOST', nil), cdn_origin]
          bucket = ENV['SPACES_BUCKET'].to_s.strip
          region = ENV['SPACES_REGION'].to_s.strip.presence || 'nyc3'
          if bucket.present? && region.present?
            candidates << "https://#{bucket}.#{region}.digitaloceanspaces.com"
            candidates << "https://#{bucket}.#{region}.cdn.digitaloceanspaces.com"
          end
          candidates.filter_map { |raw| safe_https_origin(raw) }
        end

        def cdn_origin
          host = ENV['SPACES_CDN_HOST'].to_s.strip
          return nil if host.empty?

          host.match?(%r{\Ahttps?://}i) ? host : "https://#{host}"
        end

        def safe_https_origin(raw)
          value = raw.to_s.strip
          return nil if value.empty? || value.include?('*')

          uri = URI.parse(value)
          return nil unless uri.is_a?(URI::HTTPS) && uri.host.present?

          format_https_origin(uri)
        rescue URI::InvalidURIError
          nil
        end

        def format_https_origin(uri)
          return "https://#{uri.host}" if uri.port.nil? || uri.port == 443

          "https://#{uri.host}:#{uri.port}"
        end
      end
    end
  end
end
