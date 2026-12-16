# frozen_string_literal: true

module Mcp
  module Public
    # No implicit coercion: the external JSON contract is not the internal
    # Rails service contract. All accepted fields are from PublicToolRegistry.
    class InputValidator
      class Invalid < StandardError; end

      MAX_LIMIT = 20
      MAX_STRING = 120

      class << self
        def normalize(name, arguments)
          schema = Mcp::PublicToolRegistry.find(name)&.dig('inputSchema')
          raise Invalid, 'Unknown public tool.' unless schema
          raise Invalid, 'Arguments must be a JSON object.' unless arguments.is_a?(Hash)

          args = arguments.stringify_keys
          raise Invalid, 'Unknown argument.' if (args.keys - schema.fetch('properties').keys).any?

          case name
          when 'list_integrators', 'smart_company_match'
            with_locale(search(args), args)
          when 'show_integrator_profile', 'get_integrator_reputation', 'show_storefront_profile',
               'get_reputation_intelligence', 'get_company_copilot', 'get_company_operations',
               'get_enterprise_analytics', 'get_enterprise_simulator', 'get_enterprise_review'
            with_locale(reference(args), args)
          when 'get_company_services'
            result = reference(args)
            limit = args.fetch('limit', 5)
            raise Invalid, 'Limit must be between 1 and 5.' unless limit.is_a?(Integer) && limit.between?(1, 5)

            with_locale(result.merge('limit' => limit), args)
          when 'list_solar_categories'
            with_locale(categories(args), args)
          when 'compare_integrators', 'compare_battlecard'
            with_locale(comparison(args), args)
          when 'get_market_radar'
            with_locale(optional_search(args), args)
          when 'analyze_solar_quote'
            with_locale(quote_input(args), args)
          when 'search_products'
            with_locale(product_search(args), args)
          when 'get_product_details'
            with_locale(product_reference(args), args)
          when 'compare_products'
            with_locale(product_comparison(args), args)
          when 'get_product_facets'
            with_locale(product_facets(args), args)
          else
            raise Invalid, 'Unknown public tool.'
          end
        end

        private

        def with_locale(result, args)
          return result unless args.key?('locale')

          locale = args['locale']
          unless ['pt-BR', *LocalizedContent::Registry::LOCALES].include?(locale)
            raise Invalid, 'Unsupported locale.'
          end

          result.merge('locale' => locale)
        end

        def string!(value, label, max: MAX_STRING)
          raise Invalid, "Invalid #{label}." unless value.is_a?(String) && value.strip.present? && value.length <= max

          value.strip
        end

        def positive_id!(value, label)
          raise Invalid, "Invalid #{label}." unless value.is_a?(Integer) && value.positive?

          value
        end

        def limit!(args)
          return 10 unless args.key?('limit')

          value = args['limit']
          raise Invalid, 'Limit must be between 1 and 20.' unless value.is_a?(Integer) && value.between?(1, MAX_LIMIT)

          value
        end

        def cursor!(args)
          return nil unless args.key?('cursor')

          string!(args['cursor'], 'cursor', max: 512)
        end

        def reference(args)
          keys = %w[company_id slug].select { |key| args.key?(key) }
          raise Invalid, 'Exactly one company identifier is required.' unless keys.size == 1

          if args.key?('company_id')
            { 'company_id' => positive_id!(args['company_id'], 'company_id') }
          else
            slug = string!(args['slug'], 'slug')
            raise Invalid, 'Invalid slug.' unless slug.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)

            { 'slug' => slug }
          end
        end

        def search(args)
          fields = %w[query category_slug headquarters_city state]
          raise Invalid, 'At least one search filter is required.' unless (fields & args.keys).any?

          result = {}
          fields.each do |field|
            result[field] = string!(args[field], field) if args.key?(field)
          end
          if result.key?('state')
            raise Invalid, 'State must have exactly two letters.' unless result['state'].match?(/\A[a-z]{2}\z/i)

            result['state'] = result['state'].upcase
          end
          if result.key?('category_slug')
            raise Invalid, 'Invalid category_slug.' unless result['category_slug'].match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)
          end
          if args.key?('verified')
            raise Invalid, 'verified must be a boolean.' unless [true, false].include?(args['verified'])

            result['verified'] = args['verified']
          end
          result['limit'] = limit!(args)
          result['cursor'] = cursor!(args) if args.key?('cursor')
          result['sort'] = args.fetch('sort', 'relevance')
          raise Invalid, 'Unsupported sort.' unless %w[relevance rating review_count].include?(result['sort'])

          result
        end

        def categories(args)
          result = {}
          result['parent_id'] = positive_id!(args['parent_id'], 'parent_id') if args.key?('parent_id')
          if args.key?('vertical')
            # There is no verified vertical column/contract on Category; do not
            # silently invent a taxonomy by searching names.
            raise Invalid, 'Vertical filtering is not yet available.'
          end
          result['limit'] = limit!(args)
          result['cursor'] = cursor!(args) if args.key?('cursor')
          result
        end

        def comparison(args)
          ids = args['company_ids']
          raise Invalid, 'Exactly 2 or 3 distinct companies are required.' unless ids.is_a?(Array) && ids.length.between?(2, 3)

          normalized = ids.map do |id|
            if id.is_a?(Integer) && id.positive?
              id
            elsif id.is_a?(String) && id.length <= MAX_STRING && id.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)
              id
            else
              raise Invalid, 'Invalid company reference.'
            end
          end
          raise Invalid, 'Duplicate company references.' unless normalized.map(&:to_s).uniq.length == normalized.length

          criteria = args.fetch('criteria', %w[reputation categories headquarters declared_coverage services])
          allowed = %w[reputation categories headquarters declared_coverage services]
          raise Invalid, 'Invalid comparison criteria.' unless criteria.is_a?(Array) &&
                                                              criteria.length.between?(1, allowed.length) &&
                                                              criteria.uniq == criteria && (criteria - allowed).empty?

          { 'company_ids' => normalized, 'criteria' => criteria }
        end

        def optional_search(args)
          result = {}
          %w[query category_slug state headquarters_city].each do |key|
            next unless args.key?(key)

            val = args[key]
            raise Invalid, "Invalid #{key}." unless val.is_a?(String) && val.strip.length.between?(1, MAX_STRING)

            result[key] = val.strip
          end
          if args.key?('limit')
            limit = args['limit']
            raise Invalid, 'Limit must be between 1 and 20.' unless limit.is_a?(Integer) && limit.between?(1, MAX_LIMIT)

            result['limit'] = limit
          end
          result
        end

        def quote_input(args)
          result = {}
          if args.key?('query')
            val = args['query']
            raise Invalid, 'Invalid query.' unless val.is_a?(String) && val.strip.length.between?(1, MAX_STRING)

            result['query'] = val.strip
          end
          %w[total_value_brl power_kwp].each do |num_key|
            next unless args.key?(num_key)

            val = args[num_key]
            raise Invalid, "Invalid #{num_key}." unless val.is_a?(Numeric) && val >= 0

            result[num_key] = val.to_f
          end
          if args.key?('raw_notes')
            notes = args['raw_notes']
            raise Invalid, 'Invalid raw_notes.' unless notes.is_a?(String) && notes.length <= 2000

            result['raw_notes'] = notes
          end
          result
        end

        def product_search(args)
          required_any = %w[query product_type category_id brand_slug]
          raise Invalid, 'At least one product search filter is required.' unless (required_any & args.keys).any?

          result = optional_product_filters(args)
          if result.key?('specs') && !result.key?('product_type')
            raise Invalid, 'product_type is required when filtering by specs.'
          end

          result['limit'] = limit!(args)
          result['cursor'] = cursor!(args) if args.key?('cursor')
          result['sort'] = args.fetch('sort', 'relevance')
          raise Invalid, 'Unsupported product sort.' unless %w[relevance name_asc newest].include?(result['sort'])

          result
        end

        def product_reference(args)
          keys = %w[product_id slug].select { |key| args.key?(key) }
          raise Invalid, 'Exactly one product identifier is required.' unless keys.size == 1

          if args.key?('product_id')
            { 'product_id' => positive_id!(args['product_id'], 'product_id') }
          else
            slug = string!(args['slug'], 'slug')
            raise Invalid, 'Invalid product slug.' unless slug.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)

            { 'slug' => slug }
          end
        end

        def product_comparison(args)
          ids = args['product_ids']
          unless ids.is_a?(Array) && ids.length.between?(2, 4) && ids.all? { |v| v.is_a?(Integer) && v.positive? }
            raise Invalid, 'Exactly 2 to 4 positive product IDs are required.'
          end
          raise Invalid, 'Duplicate product IDs.' unless ids.uniq.length == ids.length

          if args.key?('include_descriptive') && ![true, false].include?(args['include_descriptive'])
            raise Invalid, 'include_descriptive must be a boolean.'
          end

          { 'product_ids' => ids, 'include_descriptive' => args.fetch('include_descriptive', true) }
        end

        def product_facets(args)
          result = optional_product_filters(args.except('query'))
          if result.key?('specs') && !result.key?('product_type')
            raise Invalid, 'product_type is required when filtering specs.'
          end

          result
        end

        def optional_product_filters(args)
          result = {}
          result['query'] = string!(args['query'], 'query') if args.key?('query')
          result['category_id'] = positive_id!(args['category_id'], 'category_id') if args.key?('category_id')
          if args.key?('brand_slug')
            slug = string!(args['brand_slug'], 'brand_slug')
            raise Invalid, 'Invalid brand_slug.' unless slug.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)

            result['brand_slug'] = slug
          end
          if args.key?('product_type')
            family = string!(args['product_type'], 'product_type', max: 100)
            raise Invalid, 'Invalid product_type.' unless family.match?(/\A[a-z0-9]+(?:[._-][a-z0-9]+)*\z/)

            result['product_type'] = family
          end
          result['specs'] = normalized_specs_hash(args['specs']) if args.key?('specs')
          result
        end

        def normalized_specs_hash(raw)
          raise Invalid, 'specs must be a JSON object.' unless raw.is_a?(Hash) && raw.size.between?(1, 20)

          raw.each_with_object({}) do |(key, expr), acc|
            raise Invalid, 'Invalid spec key.' unless key.is_a?(String) && key.match?(/\A[a-z0-9_]{1,64}\z/)
            raise Invalid, 'Invalid spec expression.' unless expr.is_a?(Hash) && expr.any?

            acc[key] = expr.stringify_keys
          end
        end
      end
    end
  end
end
