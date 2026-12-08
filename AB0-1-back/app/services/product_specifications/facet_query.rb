module ProductSpecifications
  class FacetQuery
    def self.call(scope, family:, filters:)
      FilterQuery.call(scope, family: family, filters: filters)
      selected = filters.respond_to?(:to_unsafe_h) ? filters.to_unsafe_h : (filters || {})
      SpecTemplate.filterable.where(product_type: family, value_type: %w[decimal integer enum string boolean range multienum])
                  .order(seo_weight: :desc, key: :asc).limit(100).map do |template|
        context = FilterQuery.call(scope, family: family, filters: selected.except(template.key))
        specs = ProductSpecification.where(spec_template_id: template.id, product_id: context.reselect('products.id').reorder(nil))
        if %w[range multienum].include?(template.value_type)
          if template.range?
            values = StructuredValues.range_scope(specs)
            options = {
              min: values.minimum(Arel.sql(StructuredValues::RANGE_MIN)),
              max: values.maximum(Arel.sql(StructuredValues::RANGE_MAX))
            }
          else
            values = specs.where("jsonb_typeof(value_json::jsonb) = 'array'")
            options = Array(template.enum_values).first(50).map do |option|
              { value: option, count: StructuredValues.contains_option(values, option).count }
            end
          end
          next({ key: template.key, label: template.label, type: template.value_type,
                 unit: template.unit, product_type: family, seo_weight: template.seo_weight,
                 options: options, available_count: values.count })
        end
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
