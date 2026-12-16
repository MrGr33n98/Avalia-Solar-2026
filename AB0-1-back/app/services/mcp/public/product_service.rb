# frozen_string_literal: true

module Mcp
  module Public
    # Read-only MCP adapter for active products, technical specs, facets, and comparisons.
    # Preserves draft isolation and separates source_reported vs verified evidence.
    class ProductService
      class NotFound < DirectoryService::NotFound; end

      CURSOR_SCOPE = 'search_products_v1'
      SORT_ORDERS = {
        'relevance' => 'products.featured DESC, products.name ASC, products.id ASC',
        'name_asc' => 'products.name ASC, products.id ASC',
        'newest' => 'products.created_at DESC, products.id DESC'
      }.freeze

      def call(name:, arguments:, principal:)
        args = InputValidator.normalize(name, arguments)
        case name
        when 'search_products' then search_products(args, principal)
        when 'get_product_details' then get_product_details(args)
        when 'compare_products' then compare_products(args)
        when 'get_product_facets' then get_product_facets(args)
        else raise InputValidator::Invalid, 'Unknown public product tool.'
        end
      end

      private

      def active_scope
        base = Product.active_status
        base.where(company_id: nil).or(base.where(company_id: Company.active_status.select(:id)))
      end

      def preload_product_relations(scope)
        scope.preload(
          :categories,
          { company: { logo_attachment: :blob } },
          { brand: { logo_attachment: :blob } },
          { company_products: [:product_offers, { company: { logo_attachment: :blob } }] },
          { images_attachments: :blob },
          { product_specifications: [:spec_template, :product_specification_evidences] }
        )
      end

      def search_products(args, principal)
        limit = args.fetch('limit', 10)
        filters = args.except('cursor', 'limit', 'locale')
        offset = Cursor.decode(args['cursor'], scope: CURSOR_SCOPE, filters: filters, principal: principal.to_s)
        filtered = apply_search_filters(active_scope, args)
        total_count = filtered.distinct.count(:id)
        rows = preload_product_relations(filtered).order(Arel.sql(SORT_ORDERS.fetch(args.fetch('sort', 'relevance'))))
                                                 .offset(offset).limit(limit + 1).to_a
        page = rows.first(limit)
        next_cursor = rows.size > limit ? Cursor.encode(offset: offset + limit, scope: CURSOR_SCOPE, filters: filters, principal: principal.to_s) : nil
        envelope(
          source_type: 'company_declared',
          data: {
            products: page.map { |product| ProductSerializer.summary(product) },
            total_count: total_count,
            next_cursor: next_cursor,
            applied_filters: filters
          },
          limitations: search_limitations
        )
      end

      def apply_search_filters(scope, args)
        scope = apply_text_filter(scope, args['query']) if args['query'].present?
        scope = scope.joins(:categories).where(categories: { id: args['category_id'], status: 'active' }).distinct if args['category_id']
        if args['brand_slug'].present?
          scope = scope.joins(:brand).where(brands: { slug: args['brand_slug'], status: 'active' })
        end
        if args['product_type'].present? || args['specs'].present?
          scope = ProductSpecifications::FilterQuery.call(scope, family: args['product_type'], filters: args['specs'])
        end
        scope
      rescue ProductSpecifications::FilterQuery::InvalidFilter => e
        raise InputValidator::Invalid, e.message
      end

      def apply_text_filter(scope, query)
        term = "%#{ActiveRecord::Base.sanitize_sql_like(query)}%"
        scope.left_joins(:brand, :categories).where(
          'unaccent(lower(products.name)) LIKE unaccent(lower(:term)) OR ' \
          "unaccent(lower(COALESCE(products.short_description, ''))) LIKE unaccent(lower(:term)) OR " \
          "unaccent(lower(COALESCE(brands.name, ''))) LIKE unaccent(lower(:term)) OR " \
          "unaccent(lower(COALESCE(categories.name, ''))) LIKE unaccent(lower(:term))",
          term: term
        ).distinct
      end

      def get_product_details(args)
        scope = preload_product_relations(active_scope)
        product = if args.key?('product_id')
                    scope.find_by(id: args['product_id'])
                  else
                    find_product_by_slug(scope, args['slug'])
                  end
        raise NotFound, 'Product not found.' unless product

        variants = find_sibling_variants(product)
        envelope(
          source_type: 'company_declared',
          data: { product: ProductSerializer.detail(product, variants: variants) },
          limitations: detail_limitations(product)
        )
      end

      def find_product_by_slug(scope, raw_slug)
        slug = raw_slug.to_s.strip
        candidate_id = slug[/\A(\d+)(?:-|\z)/, 1]&.to_i
        return nil unless candidate_id&.positive?

        product = scope.find_by(id: candidate_id)
        return nil unless product && Seo::ProductPath.slug(product.id, product.name) == slug

        product
      end

      def find_sibling_variants(product)
        return [] unless product.brand_id.present?

        scope = preload_product_relations(active_scope).where(brand_id: product.brand_id).where.not(id: product.id)
        scope.order(:name, :id).limit(5).to_a
      end

      def compare_products(args)
        result = ::ProductComparisonService.call(args.fetch('product_ids'))
        raise NotFound, result[:body][:error] if result[:status] == :not_found
        raise InputValidator::Invalid, result[:body][:error] unless result[:status] == :ok

        body = result.fetch(:body)
        products = preload_product_relations(active_scope).where(id: args.fetch('product_ids')).index_by(&:id)
        ordered_identities = args.fetch('product_ids').map { |id| ProductSerializer.identity(products.fetch(id)) }
        conclusive = body.fetch(:comparisons).map { |row| format_comparison_row(row, conclusive: true) }
        descriptive = body.fetch(:presentation_rows).map { |row| format_comparison_row(row, conclusive: row[:reason].nil?) }

        envelope(
          source_type: conclusive.any? ? 'platform_verified' : 'company_declared',
          data: {
            comparison_mode: body.fetch(:comparison_mode),
            conclusive_comparison_allowed: conclusive.any?,
            descriptive_display_allowed: true,
            ranking_disabled_reason: 'Comparação técnica descritiva sem vencedor automático ou ranking conclusivo.',
            products: ordered_identities,
            conclusive_rows: conclusive,
            descriptive_rows: descriptive,
            non_comparable: body.fetch(:non_comparable),
            technical_coverage: body.fetch(:technical_coverage).transform_keys(&:to_s)
          },
          limitations: comparison_limitations(conclusive, body)
        )
      end

      def format_comparison_row(row, conclusive:)
        {
          key: row[:key],
          label: row[:label],
          family: row[:family] || 'unknown',
          unit: row[:unit],
          type: row[:type],
          conclusive_comparable: conclusive,
          non_comparable_reason: row[:reason],
          values: row.fetch(:values).map { |val| format_comparison_cell(val, unit: row[:unit], conclusive: conclusive) }
        }
      end

      def format_comparison_cell(val, unit:, conclusive:)
        status = val[:status] || (val[:evidence] ? 'verified' : (val[:value].nil? ? 'missing' : 'source_reported'))
        ev = val[:evidence]
        {
          product_id: val[:product_id],
          value: val[:value],
          original_unit: val[:unit],
          normalized_unit: unit,
          verification_status: status,
          measurement_condition: ev&.dig(:measurement_condition),
          comparison_eligible: conclusive && status == 'verified',
          ranking_eligible: false,
          evidence: ev ? ev.merge(source_locator: nil, observed_at: nil, verified_at: nil) : nil
        }
      end

      def get_product_facets(args)
        scope = apply_search_filters(active_scope, args.except('product_type', 'specs'))
        families = build_families_summary
        facets = args['product_type'].present? ? ProductSpecifications::FacetQuery.call(scope, family: args['product_type'], filters: args['specs']) : []
        envelope(
          source_type: 'platform_derived',
          data: {
            product_type: args['product_type'],
            families: families,
            facets: facets,
            categories: build_category_facets(scope),
            brands: build_brand_facets(scope)
          },
          limitations: ['Facetas refletem apenas produtos ativos e atributos cadastrados (inclusive source_reported).']
        )
      rescue ProductSpecifications::FilterQuery::InvalidFilter => e
        raise InputValidator::Invalid, e.message
      end

      def build_families_summary
        rows = SpecTemplate.group(:product_type).pluck(
          :product_type,
          Arel.sql('SUM(CASE WHEN filterable THEN 1 ELSE 0 END)'),
          Arel.sql('SUM(CASE WHEN comparable THEN 1 ELSE 0 END)')
        )
        rows.map do |family, filterable_cnt, comparable_cnt|
          {
            product_type: family,
            label: ProductSerializer::FAMILY_LABELS[family] || family,
            filterable_specs_count: filterable_cnt.to_i,
            comparable_specs_count: comparable_cnt.to_i
          }
        end
      end

      def build_category_facets(scope)
        Category.active.joins(:products).merge(scope)
                .group('categories.id, categories.name, categories.seo_url')
                .order(Arel.sql('COUNT(products.id) DESC, categories.name ASC'))
                .limit(20)
                .pluck('categories.id', 'categories.name', 'categories.seo_url', Arel.sql('COUNT(products.id)'))
                .map { |id, name, slug, cnt| { id: id, name: name, slug: slug, products_count: cnt.to_i } }
      end

      def build_brand_facets(scope)
        Brand.where(status: 'active').joins(:products).merge(scope)
             .group('brands.id, brands.name, brands.slug')
             .order(Arel.sql('COUNT(products.id) DESC, brands.name ASC'))
             .limit(20)
             .pluck('brands.id', 'brands.name', 'brands.slug', Arel.sql('COUNT(products.id)'))
             .map { |id, name, slug, cnt| { id: id, name: name, slug: slug, products_count: cnt.to_i } }
      end

      def search_limitations
        [
          'Especificações marcadas como source_reported refletem dados declarados pela fonte sem auditoria documental.',
          'Vínculos com empresas são cadastrais e não comprovam oferta comercial, preço, estoque ou distribuição autorizada.'
        ]
      end

      def detail_limitations(product)
        limits = search_limitations.dup
        if ProductSerializer.active_offers(product).empty?
          limits << 'Nenhuma oferta comercial ativa registrada em ProductOffer; preço e disponibilidade permanecem desconhecidos.'
        end
        limits
      end

      def comparison_limitations(conclusive, body)
        limits = []
        if conclusive.empty?
          limits << 'Comparação apresentada em modo estritamente descritivo; nenhuma linha possui evidência verificada conclusiva.'
        end
        if body[:comparison_mode] != 'homogeneous'
          limits << "Produtos pertencem a famílias técnicas distintas ou não resolvidas (#{body[:comparison_mode]})."
        end
        limits << 'Especificações source_reported não sustentam ranking técnico nem recomendação de vencedor.'
        limits
      end

      def envelope(source_type:, data:, limitations:)
        {
          schema_version: Mcp::PublicToolRegistry::CONTRACT_VERSION,
          data_as_of: Time.current.utc.iso8601,
          source_type: source_type,
          data: data,
          limitations: limitations
        }
      end
    end
  end
end
