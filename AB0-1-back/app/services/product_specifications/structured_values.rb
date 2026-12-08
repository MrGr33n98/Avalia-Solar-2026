module ProductSpecifications
  # Legacy JSON may contain arbitrary shapes. Cast only canonical bounded decimal literals.
  module StructuredValues
    RANGE_MIN = "CASE WHEN value_json->>'min' ~ '^[+-]?[0-9]{1,14}(\\.[0-9]{1,6})?$' THEN (value_json->>'min')::numeric END".freeze
    RANGE_MAX = "CASE WHEN value_json->>'max' ~ '^[+-]?[0-9]{1,14}(\\.[0-9]{1,6})?$' THEN (value_json->>'max')::numeric END".freeze
    VALID_RANGE = "(#{RANGE_MIN}) <= (#{RANGE_MAX})".freeze
    ARRAY_VALUE = "CASE WHEN jsonb_typeof(value_json::jsonb) = 'array' THEN value_json::jsonb ELSE '[]'::jsonb END".freeze

    def self.range_scope(scope)
      scope.where(VALID_RANGE)
    end

    def self.contains_option(scope, option)
      scope.where("(#{ARRAY_VALUE}) @> ?::jsonb", [option].to_json)
    end
  end
end
