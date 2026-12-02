# frozen_string_literal: true

module MissionControl
  module Adapters
    class SchemaValidator
      class Invalid < StandardError; end

      MAX_ID = 9_223_372_036_854_775_807

      def self.validate!(spec, input)
        raise Invalid unless input.is_a?(Hash) && input['operation'] == spec.fetch(:operation)

        id_key = spec[:id_key]
        schema = spec.fetch(:schema)
        allowed_keys = ['operation']
        allowed_keys << id_key if id_key
        allowed_keys.concat(schema.keys.map(&:to_s))

        raise Invalid unless (input.keys - allowed_keys).empty?

        if id_key
          id = input[id_key]
          raise Invalid unless id.is_a?(Integer) && id.positive? && id <= MAX_ID
        end

        schema.each do |field_sym, rules|
          key = field_sym.to_s
          present = input.key?(key)
          raise Invalid if rules[:required] && !present
          next unless present

          validate_field!(input[key], rules)
        end

        input
      end

      def self.validate_field!(value, rules)
        case rules.fetch(:type)
        when :string
          validate_string!(value, rules)
        when :integer
          raise Invalid unless value.is_a?(Integer)
          raise Invalid if rules[:min] && value < rules[:min]
          raise Invalid if rules[:max] && value > rules[:max]
        when :number
          raise Invalid unless value.is_a?(Numeric) && !value.is_a?(Complex)
          raise Invalid if rules[:min] && value < rules[:min]
          raise Invalid if rules[:max] && value > rules[:max]
        when :boolean
          raise Invalid unless value == true || value == false
        when :int_array
          raise Invalid unless value.is_a?(Array) && value.length <= (rules[:max_items] || 50)
          raise Invalid unless value.all? { |item| item.is_a?(Integer) && item.positive? && item <= MAX_ID }
        when :string_array
          raise Invalid unless value.is_a?(Array) && value.length <= (rules[:max_items] || 50)
          value.each { |item| validate_string!(item, max: rules[:item_max] || 80, min: 1) }
        else
          raise Invalid
        end

        raise Invalid if rules[:in] && !rules[:in].include?(value)
      end

      def self.validate_string!(value, rules)
        min = rules[:min] || 1
        max = rules[:max] || 255
        multiline = rules[:multiline] == true
        raise Invalid unless value.is_a?(String) && value.valid_encoding? && value == value.strip
        raise Invalid unless value.length.between?(min, max)

        disallowed = multiline ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\p{Cf}]/ : /[[:cntrl:]<>\p{Cf}]/
        raise Invalid if value.match?(disallowed)
        raise Invalid if rules[:format] && !rules[:format].match?(value)
      end
    end
  end
end

