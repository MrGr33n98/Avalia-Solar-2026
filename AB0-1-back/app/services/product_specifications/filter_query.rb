module ProductSpecifications
  class FilterQuery
    class InvalidFilter < StandardError; end

    def self.call(scope, family:, filters:)
      return scope if family.nil? && filters.nil?
      raise InvalidFilter, 'Invalid product family' unless family.is_a?(String) && family.bytesize <= 100

      templates = SpecTemplate.where(product_type: family)
      raise InvalidFilter, 'Unknown product family' unless templates.exists?

      scope = scope.where(id: ProductSpecification.where(spec_template_id: templates.select(:id)).select(:product_id))
      return scope if filters.nil?

      filters = filters.to_unsafe_h if filters.respond_to?(:to_unsafe_h)
      raise InvalidFilter, 'Invalid filters' unless filters.is_a?(Hash) && filters.size <= 20

      filters.each do |key, expression|
        template = templates.filterable.find_by(key: key)
        raise InvalidFilter, 'Unknown or disabled filter' unless template
        raise InvalidFilter, 'Invalid expression' unless expression.is_a?(Hash) && expression.any?

        matches = ProductSpecification.where(spec_template_id: template.id)
        matches = apply_expression(matches, template, expression.stringify_keys)
        scope = scope.where(id: matches.select(:product_id))
      end
      scope
    end

    def self.apply_expression(matches, template, expression)
      case template.value_type
      when 'decimal', 'integer'
        raise InvalidFilter, 'Invalid numeric operator' unless (expression.keys - %w[min max eq]).empty?
        values = expression.transform_values do |value|
          raise InvalidFilter, 'Invalid number' unless value.is_a?(String) || value.is_a?(Numeric)
          literal = value.to_s
          raise InvalidFilter, 'Invalid number' unless literal.bytesize <= 32 && ProductSpecification::DECIMAL_PATTERN.match?(literal)
          number = BigDecimal(literal)
          raise InvalidFilter, 'Invalid number' unless number.finite? && number.abs < ProductSpecification::DECIMAL_LIMIT
          raise InvalidFilter, 'Expected integer' if template.value_type == 'integer' && !number.frac.zero?
          number
        end
        raise InvalidFilter, 'Invalid interval' if values['min'] && values['max'] && values['min'] > values['max']
        matches = matches.where('value_number >= ?', values['min']) if values.key?('min')
        matches = matches.where('value_number <= ?', values['max']) if values.key?('max')
        matches = matches.where(value_number: values['eq']) if values.key?('eq')
        matches
      when 'range'
        raise InvalidFilter, 'Invalid range operator' unless (expression.keys - %w[min max]).empty?
        values = expression.transform_values do |value|
          literal = value.to_s
          raise InvalidFilter, 'Invalid number' unless (value.is_a?(String) || value.is_a?(Numeric)) &&
            literal.bytesize <= 32 && ProductSpecification::DECIMAL_PATTERN.match?(literal)
          number = BigDecimal(literal)
          raise InvalidFilter, 'Invalid number' unless number.finite? && number.abs < ProductSpecification::DECIMAL_LIMIT
          number
        end
        raise InvalidFilter, 'Invalid interval' if values['min'] && values['max'] && values['min'] > values['max']
        matches = StructuredValues.range_scope(matches)
        matches = matches.where("(#{StructuredValues::RANGE_MAX}) >= :bound", bound: values['min']) if values.key?('min')
        matches = matches.where("(#{StructuredValues::RANGE_MIN}) <= :bound", bound: values['max']) if values.key?('max')
        matches
      when 'multienum'
        raise InvalidFilter, 'Invalid categorical operator' unless expression.keys == ['in']
        values = expression['in']
        unless values.is_a?(Array) && values.size.between?(1, 50) &&
               values.all? { |value| value.is_a?(String) && Array(template.enum_values).include?(value) }
          raise InvalidFilter, 'Invalid options'
        end
        values.uniq.map { |value| StructuredValues.contains_option(matches, value) }.reduce(&:or)
      when 'enum', 'string'
        raise InvalidFilter, 'Invalid categorical operator' unless expression.keys == ['in']
        values = expression['in']
        raise InvalidFilter, 'Invalid options' unless values.is_a?(Array) && values.size.between?(1, 50) && values.all? { |v| v.is_a?(String) && v.present? && v.bytesize <= 255 }
        raise InvalidFilter, 'Unknown option' if template.enum? && (values - Array(template.enum_values)).any?
        matches.where(value_string: values)
      when 'boolean'
        raise InvalidFilter, 'Invalid boolean' unless expression.keys == ['eq'] && [true, false, 'true', 'false'].include?(expression['eq'])
        matches.where(value_boolean: expression['eq'].to_s == 'true')
      else
        raise InvalidFilter, 'Unsupported filter type'
      end
    end
    private_class_method :apply_expression
  end
end
