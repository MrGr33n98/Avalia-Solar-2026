# frozen_string_literal: true

module Mcp
  module Public
    # Read-only facades over existing Company and Category bounded contexts.
    # Never call the legacy internal MCP dispatcher: it includes admin tools.
    class DirectoryService
      class NotFound < StandardError; end

      PROFILE_ORIGIN = 'https://www.avaliasolar.com.br'
      PROFILE_PREVIEW_BUDGET = 32 * 1024
      OPTIONAL_PROFILE_FIELDS = %i[gallery_preview catalog_preview trust_preview portfolio_preview hero_carousel].freeze
      ORDERS = {
        'relevance' => 'companies.name ASC, companies.id ASC',
        'rating' => 'companies.rating_avg DESC NULLS LAST, companies.id ASC',
        'review_count' => 'companies.rating_count DESC NULLS LAST, companies.id ASC'
      }.freeze

      def initialize(principal:)
        @principal = principal.to_s
      end

      def call(name:, arguments:)
        args = InputValidator.normalize(name, arguments)
        case name
        when 'list_integrators'
          list_integrators(args)
        when 'show_integrator_profile'
          show_integrator_profile(args)
        when 'list_solar_categories'
          list_solar_categories(args)
        else
          raise InputValidator::Invalid, 'Tool not implemented as a public directory operation.'
        end
      end

      private

      def envelope(source_type:, data:, limitations:)
        {
          schema_version: Mcp::PublicToolRegistry::CONTRACT_VERSION,
          data_as_of: Time.current.utc.iso8601,
          source_type: source_type,
          data: data,
          limitations: limitations
        }
      end

      def safe_logo_url(company)
        url = company.logo_url.to_s.strip
        url.start_with?('https://') ? url : nil
      rescue StandardError
        nil
      end

      def active_scope
        Company.active.preload(:categories)
      end

      def company_reference(args)
        scope = active_scope
        company = args.key?('company_id') ? scope.find_by(id: args.fetch('company_id')) :
                  scope.find_by(slug: args.fetch('slug'))
        raise NotFound, 'Company not found.' unless company

        company
      end

      def public_company(company, detailed: false, locale: nil, category_overlays: {})
        categories = company.categories.select { |cat| cat.status == 'active' }
                            .sort_by { |cat| [cat.name.to_s, cat.id] }
                            .first(20)
                            .map do |cat|
                              LocalizedCategories.apply({ id: cat.id, name: cat.name, slug: cat.seo_url },
                                                        locale, category_overlays)
                            end
        result = {
          id: company.id, name: company.name.to_s.first(160),
          slug: company.slug, profile_url: "#{PROFILE_ORIGIN}/companies/#{company.slug}",
          logo_url: safe_logo_url(company),
          headquarters: { city: company.city, state: company.state },
          geo_metadata: company_geo_metadata(company),
          declared_coverage: {
            states: company.coverage_state_list.first(27),
            cities: company.coverage_city_list.first(80)
          },
          verification_state: company.verified? ? 'platform_verified' : 'unverified',
          rating_average: company.rating_count.to_i.positive? ? company.rating_avg&.to_f : nil,
          rating_count: company.rating_count.to_i,
          categories: categories
        }
        if detailed
          if ENV['MCP_BRAND_PROFILE_HERO_ENABLED'] == 'true'
            result[:hero_carousel] = BrandHeroSnapshot.call(company)
          end
          if ENV['MCP_BRAND_PROFILE_PORTFOLIO_ENABLED'] == 'true'
            result[:portfolio_preview] = ProjectPortfolioSnapshot.call(company)
          end
          if ENV['MCP_BRAND_PROFILE_GALLERY_ENABLED'] == 'true'
            result[:gallery_preview] = CompanyGallerySnapshot.call(company)
          end
          if ENV['MCP_BRAND_PROFILE_CATALOG_ENABLED'] == 'true'
            result[:catalog_preview] = CatalogPreviewSnapshot.call(company)
          end
          if ENV['MCP_BRAND_PROFILE_TRUST_ENABLED'] == 'true'
            result[:trust_preview] = TrustPreviewSnapshot.call(company)
          end
          result[:description] = ActionController::Base.helpers.strip_tags(company.description.to_s).first(1200)
          result[:services] = Array(company.services_offered).select { |item| item.is_a?(String) }
                                               .map { |item| item.first(120) }.first(20)
        end
        result
      end

      def list_integrators(args)
        filters = args.except('limit', 'cursor')
        limit = args.fetch('limit')
        offset = Cursor.decode(args['cursor'], scope: 'list_integrators',
                              filters: filters, principal: @principal)
        scope = active_scope
        if args['query'].present?
          q = "%#{ActiveRecord::Base.sanitize_sql_like(args['query'])}%"
          scope = scope.where('companies.name ILIKE :q OR companies.slug ILIKE :q', q: q)
        end
        if args['category_slug'].present?
          category = Category.active.find_by(seo_url: args['category_slug'])
          raise InputValidator::Invalid, 'Unknown category slug.' unless category

          scope = scope.where(id: category.companies.select(:id))
        end
        if args['headquarters_city'].present?
          scope = scope.where('LOWER(companies.city) = LOWER(?)', args['headquarters_city'])
        end
        scope = scope.where('UPPER(companies.state) = ?', args['state']) if args['state'].present?
        scope = scope.where(verified: args['verified']) if args.key?('verified')
        sorted = scope.order(Arel.sql(ORDERS.fetch(args.fetch('sort'))))
        page = sorted.offset(offset).limit(limit + 1).to_a
        has_more = page.length > limit
        next_cursor = if has_more
                        Cursor.encode(offset: offset + limit, scope: 'list_integrators',
                                      filters: filters, principal: @principal)
                      end
        records = page.first(limit)
        locale = args['locale']
        translations = LocalizedCategories.overlays(records, locale)
        envelope(
          source_type: 'company_declared',
          data: { integrators: records.map { |company| public_company(company, locale: locale, category_overlays: translations) },
                  next_cursor: next_cursor },
          limitations: [LocalizedCopy.text('Cidade da sede não comprova cobertura de atendimento.', locale),
                        LocalizedCopy.text('Informações declaradas e avaliações devem ser verificadas na página pública.', locale)]
        )
      end

      def show_integrator_profile(args)
        company = company_reference(args)
        locale = args['locale']
        translations = LocalizedCategories.overlays([company], locale)
        integrator = public_company(company, detailed: true, locale: locale, category_overlays: translations)
        if LocalizedContent::Registry::LOCALES.include?(locale)
          overlays = LocalizedContent::Reader.overlays([company], locale)
          localize_fields(integrator, overlays.fetch(company.id, {}), locale, { description: 1200 })
        end
        payload = envelope(
          source_type: 'company_declared',
          data: { integrator: integrator },
          limitations: [LocalizedCopy.text('Cobertura geográfica informada pela empresa, não necessariamente verificada.', locale)]
        )
        enforce_preview_budget(payload)
      end

      def enforce_preview_budget(payload)
        integrator = payload.fetch(:data).fetch(:integrator)
        OPTIONAL_PROFILE_FIELDS.each do |field|
          break if JSON.generate(payload).bytesize <= PROFILE_PREVIEW_BUDGET
          next unless integrator.key?(field)

          integrator.delete(field)
          payload[:limitations] << "Prévia #{field} omitida pelo limite de tamanho; consulte o perfil oficial."
        end
        payload
      end

      def company_geo_metadata(company)
        valid_ufs = Locations::BrLocations.states.map { |s| s['acronym'] }
        state = company.state.to_s.strip.upcase
        lat = company.latitude&.to_f
        lng = company.longitude&.to_f
        outside_br = lat && lng && (lat < -34.0 || lat > 5.5 || lng < -74.5 || lng > -32.0)
        is_international = outside_br || (state.present? && !valid_ufs.include?(state))
        precision = if lat.nil? || lng.nil?
                      'unknown'
                    elsif is_international
                      company.city.present? ? 'municipality' : 'country'
                    elsif company.geocoding_status == 'success' && company.address.present?
                      'address'
                    else
                      'municipality'
                    end
        limitations = []
        limitations << 'Coordenadas aproximadas em nível municipal; não representam endereço exato.' if precision == 'municipality'
        limitations << 'Sede internacional; área de atendimento no Brasil deve ser validada em declared_coverage.' if is_international
        limitations << 'Empresa sem coordenadas geocodificadas.' if precision == 'unknown'
        {
          precision: precision,
          is_international: is_international,
          service_area_independent: true,
          geocoding_status: company.geocoding_status || 'pending',
          limitations: limitations
        }
      end

      # Metadados por objeto identificam fallback sem alterar o envelope público.
      def localize_fields(payload, overlays, locale, limits)
        translated = []
        fallback = []
        limits.each do |field, max|
          if overlays.key?(field.to_s)
            payload[field] = overlays.fetch(field.to_s).first(max)
            translated << field.to_s
          elsif payload[field].present?
            fallback << field.to_s
          end
        end
        payload[:translation] = {
          requested_locale: locale, source_locale: 'pt-BR',
          translated_fields: translated, fallback_fields: fallback
        }
      end

      def list_solar_categories(args)
        filters = args.except('limit', 'cursor')
        limit = args.fetch('limit')
        offset = Cursor.decode(args['cursor'], scope: 'list_solar_categories',
                              filters: filters, principal: @principal)
        scope = Category.active
        scope = scope.where(parent_id: args['parent_id']) if args.key?('parent_id')
        page = scope.order(name: :asc, id: :asc).offset(offset).limit(limit + 1).to_a
        has_more = page.length > limit
        next_cursor = if has_more
                        Cursor.encode(offset: offset + limit, scope: 'list_solar_categories',
                                      filters: filters, principal: @principal)
                      end
        records = page.first(limit)
        locale = args['locale']
        overlays = LocalizedContent::Reader.overlays(records, locale)
        categories = records.map do |category|
          payload = {
            id: category.id, name: category.name, slug: category.seo_url,
            description: ActionController::Base.helpers.strip_tags(category.description.to_s).first(500),
            parent_id: category.parent_id, vertical: nil
          }
          if LocalizedContent::Registry::LOCALES.include?(locale)
            localize_fields(payload, overlays.fetch(category.id, {}), locale, { name: 200, description: 500 })
          end
          payload
        end
        envelope(source_type: 'platform_derived',
                 data: { categories: categories, next_cursor: next_cursor },
                 limitations: [LocalizedCopy.text('O campo vertical é desconhecido até que a taxonomia seja formalmente validada.', locale)])
      end
    end
  end
end
