module ProductSpecifications
  class UpsertService
    def self.call(product:, specs_payload:)
      new(product: product, specs_payload: specs_payload).call
    end

    def initialize(product:, specs_payload:)
      @product = product
      @specs_payload = Array(specs_payload).compact
    end

    def call
      ProductSpecification.transaction do
        @specs_payload.map { |spec| upsert_specification(spec) }
      end
    end

    private

    def upsert_specification(spec)
      raise ArgumentError, 'Item de especificação inválido' unless spec.respond_to?(:key?)

      key = payload_value(spec, 'key')
      raise ArgumentError, 'Chave de especificação obrigatória' if key.blank?

      template = find_template(key, payload_value(spec, 'product_type'))
      record = ProductSpecification.find_or_initialize_by(product: @product, spec_template: template)
      record.assign_typed_value(specification_value(spec))
      record.value_unit = template.unit
      record.save!
      record
    end

    def find_template(key, product_type)
      templates = SpecTemplate.where(key: key)
      templates = templates.where(product_type: product_type) if product_type.present?
      matches = templates.limit(2).to_a
      raise ArgumentError, "Especificação desconhecida: #{key}" if matches.empty?
      raise ArgumentError, "Chave de especificação ambígua: #{key}; informe product_type" if matches.many?

      matches.first
    end

    def specification_value(spec)
      %w[value value_number value_boolean value_json].each do |key|
        return payload_value(spec, key) if payload_key?(spec, key)
      end
      nil
    end

    def payload_value(payload, key)
      return payload[key] if payload.key?(key)
      return payload[key.to_sym] if payload.key?(key.to_sym)

      nil
    end

    def payload_key?(payload, key)
      payload.key?(key) || payload.key?(key.to_sym)
    end
  end
end
