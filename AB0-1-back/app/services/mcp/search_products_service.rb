# frozen_string_literal: true

module Mcp
  class SearchProductsService < BaseService
    DEFAULT_PRODUCT_LIMIT = 20
    MAX_PRODUCT_LIMIT = 50
    MAX_QUERY_LENGTH = 200
    CURSOR_SCOPE = 'search_products_v1'
    LIMITATIONS = [
      'Busca textual sem facetas técnicas, compatibilidade ou ofertas verificadas.',
      'O preço legado vem do cadastro e não confirma oferta ou disponibilidade.'
    ].freeze
    SUPPORTED_ARGUMENTS = %w[query category_id limit cursor _agent_id].freeze

    def call
      query, filters, offset = search_parameters
      page = fetch_page(query, filters, offset)

      build_response(page, filters, offset)
    end

    private

    def search_parameters
      validate_arguments!
      query = normalized_query
      page_limit = product_limit
      category_id = normalized_category_id
      filters = { 'query' => query, 'category_id' => category_id, 'limit' => page_limit }
      offset = decode_cursor(filters)
      [query, filters, offset]
    end

    def fetch_page(query, filters, offset)
      term = "%#{ActiveRecord::Base.sanitize_sql_like(query)}%"
      scope = Product.active_status.includes(:brand, :categories, :company).left_joins(:brand, :categories)
      scope = scope.where(
        'unaccent(lower(products.name)) LIKE unaccent(lower(:term)) OR ' \
        'unaccent(lower(COALESCE(products.description, \'\'))) LIKE unaccent(lower(:term)) OR ' \
        'unaccent(lower(COALESCE(brands.name, \'\'))) LIKE unaccent(lower(:term)) OR ' \
        'unaccent(lower(COALESCE(categories.name, \'\'))) LIKE unaccent(lower(:term))', term: term
      )
      scope = scope.where(categories: { id: filters['category_id'] }) if filters['category_id']
      scope.distinct
           .order(featured: :desc, created_at: :desc, id: :desc)
           .offset(offset)
           .limit(filters['limit'] + 1)
           .to_a
    end

    def build_response(page, filters, offset)
      page_limit = filters['limit']
      products = page.first(page_limit)
      serialized = products.map { |product| serialize(product) }
      has_more = page.length > page_limit
      next_cursor = encode_next_cursor(offset, page_limit, has_more, filters)
      {
        products: serialized,
        items: serialized,
        count: serialized.length,
        next_cursor: next_cursor,
        has_more: has_more,
        pagination_limited: has_more && next_cursor.nil?,
        applied_filters: filters.except('limit'),
        schema_version: 1,
        data_as_of: products.filter_map(&:updated_at).max&.utc&.iso8601,
        source_refs: [],
        limitations: response_limitations(has_more, next_cursor)
      }
    end

    def response_limitations(has_more, next_cursor)
      limitations = LIMITATIONS.dup
      return limitations unless has_more && next_cursor.nil?

      limitations << 'A janela máxima do cursor foi atingida; resultados adicionais foram omitidos.'
    end

    def validate_arguments!
      unknown = arguments.keys.map(&:to_s) - SUPPORTED_ARGUMENTS
      return if unknown.empty?

      raise Error.new(code: 'invalid_params', message: 'Argumento de busca não suportado.', status: :bad_request)
    end

    def normalized_query
      query = required!(:query, 'Informe o produto, marca ou categoria.')
      unless query.is_a?(String) && query.strip.present? && query.length <= MAX_QUERY_LENGTH
        raise Error.new(
          code: 'invalid_params',
          message: 'A busca deve ter entre 1 e 200 caracteres.',
          status: :bad_request
        )
      end

      query.strip
    end

    def product_limit
      value = arguments.fetch(:limit, DEFAULT_PRODUCT_LIMIT)
      unless value.is_a?(Integer) && value.between?(1, MAX_PRODUCT_LIMIT)
        raise Error.new(
          code: 'invalid_params',
          message: 'O limite deve ser um inteiro entre 1 e 50.',
          status: :bad_request
        )
      end

      value
    end

    def normalized_category_id
      return nil unless arguments.key?(:category_id)

      value = arguments[:category_id]
      unless value.is_a?(Integer) && value.positive? && Category.active.exists?(id: value)
        raise Error.new(code: 'invalid_params', message: 'Categoria inválida ou inativa.', status: :bad_request)
      end

      value
    end

    def decode_cursor(filters)
      cursor = arguments[:cursor]
      if cursor.present? && (!cursor.is_a?(String) || cursor.bytesize > 512)
        raise Error.new(code: 'invalid_params', message: 'Cursor inválido.', status: :bad_request)
      end

      ::Mcp::Public::Cursor.decode(
        cursor,
        scope: CURSOR_SCOPE,
        filters: filters,
        principal: cursor_principal
      )
    rescue ::Mcp::Public::InputValidator::Invalid
      raise Error.new(
        code: 'invalid_params',
        message: 'Cursor inválido, expirado ou incompatível com a busca.',
        status: :bad_request
      )
    end

    def encode_next_cursor(offset, page_limit, has_more, filters)
      return unless has_more

      ::Mcp::Public::Cursor.encode(
        offset: offset + page_limit,
        scope: CURSOR_SCOPE,
        filters: filters,
        principal: cursor_principal
      )
    end

    def cursor_principal
      [arguments[:_agent_id].presence || 'public', user&.id || 'anonymous'].join(':')
    end

    def serialize(product)
      {
        id: product.id,
        name: product.name,
        description: product.short_description.presence || product.description,
        brand: product.brand&.name,
        categories: product.categories.map(&:name),
        price: product.price&.to_f,
        image_url: product.image_url,
        company: product.company && { id: product.company.id, name: product.company.name, slug: product.company.slug },
        url: ::Seo::ProductPath.path(product.id, product.name)
      }
    end
  end
end
