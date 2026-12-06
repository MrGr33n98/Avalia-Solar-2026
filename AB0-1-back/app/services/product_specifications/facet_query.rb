module ProductSpecifications
  class FacetQuery
    def self.call(scope, family:, filters:)
      FilterQuery.call(scope, family: family, filters: filters)
      selected = filters.respond_to?(:to_unsafe_h) ? filters.to_unsafe_h : (filters || {})
      SpecTemplate.filterable.where(product_type: family, value_type: %w[decimal integer enum string boolean])
                  .order(seo_weight: :desc, key: :asc).limit(100).map do |template|
        context = FilterQuery.call(scope, family: family, filters: selected.except(template.key))
        specs = ProductSpecification.where(spec_template_id: template.id, product_id: context.reselect('products.id').reorder(nil))
        column = template.numeric? ? :value_number : (template.value_type == 'boolean' ? :value_boolean : :value_string)
        values = specs.where.not(column => nil)
        values = values.where.not(value_string: '') if column == :value_string
        options = if template.numeric?
                    { min: values.minimum(column), max: values.maximum(column) }
                  else
                    values.group(column).order(Arel.sql('COUNT(*) DESC'), column).limit(50).count.map do |value, count|
                      { value: value, count: count }
                    end
                  end
        { key: template.key, label: template.label, type: template.value_type,
          unit: template.unit, product_type: family, seo_weight: template.seo_weight,
          options: options, available_count: values.count }
      end
    end
  end
end
