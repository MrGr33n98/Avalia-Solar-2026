module ProductSpecifications
  class FacetQuery
    SUPPORTED_TYPES = %w[decimal integer enum string boolean range multienum].freeze
    SCALAR_TYPES = %w[decimal integer enum string boolean].freeze

    def self.call(scope, family:, filters:)
      FilterQuery.call(scope, family: family, filters: filters)
      selected = normalize_selected(filters)
      templates = SpecTemplate.filterable.where(product_type: family, value_type: SUPPORTED_TYPES)
                              .order(seo_weight: :desc, key: :asc).limit(100).to_a
      return [] if templates.empty?

      context_cache = {}
      grouped = templates.group_by do |template|
        subset = selected.except(template.key)
        subset_key = subset.keys.sort.map { |key| [key, subset[key]] }
        context_cache[subset_key] ||= {
          ids: FilterQuery.call(scope, family: family, filters: subset).reselect('products.id').reorder(nil).pluck(:id)
        }
        subset_key
      end

      results = {}
      grouped.each do |subset_key, group_templates|
        product_ids = context_cache.fetch(subset_key).fetch(:ids)
        compute_group_facets(group_templates, product_ids, family, results)
      end
      templates.map { |template| results.fetch(template.id) }
    end

    def self.normalize_selected(filters)
      raw = filters.respond_to?(:to_unsafe_h) ? filters.to_unsafe_h : (filters || {})
      raw.stringify_keys
    end
    private_class_method :normalize_selected

    def self.compute_group_facets(group_templates, product_ids, family, results)
      scalar_templates = group_templates.select { |t| SCALAR_TYPES.include?(t.value_type) }
      batched_scalar_facets(scalar_templates, product_ids, family, results) if scalar_templates.any?

      group_templates.reject { |t| SCALAR_TYPES.include?(t.value_type) }.each do |template|
        results[template.id] = build_structured_facet(template, product_ids, family)
      end
    end
    private_class_method :compute_group_facets

    def self.batched_scalar_facets(templates, product_ids, family, results)
      numeric_ids = templates.select(&:numeric?).map(&:id)
      boolean_ids = templates.select { |t| t.value_type == 'boolean' }.map(&:id)
      string_ids = templates.select { |t| %w[enum string].include?(t.value_type) }.map(&:id)

      numeric_stats = aggregate_numeric_specs(numeric_ids, product_ids)
      boolean_stats = aggregate_boolean_specs(boolean_ids, product_ids)
      string_stats = aggregate_string_specs(string_ids, product_ids)

      templates.each do |template|
        options, count =
          if template.numeric?
            stat = numeric_stats[template.id]
            [{ min: stat&.dig(:min), max: stat&.dig(:max) }, stat&.dig(:count).to_i]
          elsif template.value_type == 'boolean'
            rows = boolean_stats[template.id] || []
            [rows, rows.sum { |r| r[:count] }]
          else
            rows = string_stats[template.id] || []
            [rows.first(50), rows.sum { |r| r[:count] }]
          end

        results[template.id] = {
          key: template.key, label: template.label, type: template.value_type,
          unit: template.unit, product_type: family, seo_weight: template.seo_weight,
          options: options, available_count: count
        }
      end
    end
    private_class_method :batched_scalar_facets

    def self.aggregate_numeric_specs(template_ids, product_ids)
      return {} if template_ids.empty? || product_ids.empty?

      ProductSpecification
        .where(spec_template_id: template_ids, product_id: product_ids)
        .where.not(value_number: nil)
        .group(:spec_template_id)
        .pluck(:spec_template_id, Arel.sql('MIN(value_number)'), Arel.sql('MAX(value_number)'), Arel.sql('COUNT(*)'))
        .each_with_object({}) do |(tid, min_v, max_v, cnt), acc|
          acc[tid] = { min: min_v, max: max_v, count: cnt.to_i }
        end
    end
    private_class_method :aggregate_numeric_specs

    def self.aggregate_boolean_specs(template_ids, product_ids)
      return {} if template_ids.empty? || product_ids.empty?

      ProductSpecification
        .where(spec_template_id: template_ids, product_id: product_ids)
        .where.not(value_boolean: nil)
        .group(:spec_template_id, :value_boolean)
        .order(Arel.sql('spec_template_id ASC, COUNT(*) DESC, value_boolean ASC'))
        .pluck(:spec_template_id, :value_boolean, Arel.sql('COUNT(*)'))
        .each_with_object({}) do |(tid, val, cnt), acc|
          (acc[tid] ||= []) << { value: val, count: cnt.to_i }
        end
    end
    private_class_method :aggregate_boolean_specs

    def self.aggregate_string_specs(template_ids, product_ids)
      return {} if template_ids.empty? || product_ids.empty?

      ProductSpecification
        .where(spec_template_id: template_ids, product_id: product_ids)
        .where.not(value_string: [nil, ''])
        .group(:spec_template_id, :value_string)
        .order(Arel.sql('spec_template_id ASC, COUNT(*) DESC, value_string ASC'))
        .pluck(:spec_template_id, :value_string, Arel.sql('COUNT(*)'))
        .each_with_object({}) do |(tid, val, cnt), acc|
          (acc[tid] ||= []) << { value: val, count: cnt.to_i }
        end
    end
    private_class_method :aggregate_string_specs

    def self.build_structured_facet(template, product_ids, family)
      specs = product_ids.empty? ? ProductSpecification.none : ProductSpecification.where(spec_template_id: template.id, product_id: product_ids)
      if template.range?
        values = StructuredValues.range_scope(specs)
        options = {
          min: values.minimum(Arel.sql(StructuredValues::RANGE_MIN)),
          max: values.maximum(Arel.sql(StructuredValues::RANGE_MAX))
        }
        available = values.count
      else
        values = specs.where("jsonb_typeof(value_json::jsonb) = 'array'")
        options = Array(template.enum_values).first(50).map do |option|
          { value: option, count: StructuredValues.contains_option(values, option).count }
        end
        available = values.count
      end

      { key: template.key, label: template.label, type: template.value_type,
        unit: template.unit, product_type: family, seo_weight: template.seo_weight,
        options: options, available_count: available }
    end
    private_class_method :build_structured_facet
  end
end
