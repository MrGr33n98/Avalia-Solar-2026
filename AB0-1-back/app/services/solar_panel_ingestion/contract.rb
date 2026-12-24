module SolarPanelIngestion
  # Contrato v1.1 do item: valida estrutura, chaves reais de SpecTemplate e obrigatórias.
  # A política comercial não vem do payload: PersistProduct impõe draft/sem preço/oculto.
  module Contract
    SCHEMA_VERSION = '1.1'.freeze
    PRODUCT_TYPE = 'solar.painel'.freeze
    REQUIRED_FIELDS = %w[schema_version source identity brand_id category_id product_type name
                         specifications fingerprint_sha256].freeze

    module_function

    def validate!(item)
      missing = REQUIRED_FIELDS.reject { |field| item.key?(field) }
      raise Error.new('CONTRACT_INVALID', "Campos ausentes: #{missing.join(', ')}") if missing.any?
      raise Error.new('CONTRACT_INVALID', 'schema_version incompatível') unless item['schema_version'] == SCHEMA_VERSION
      raise Error.new('CONTRACT_INVALID', 'product_type incompatível') unless item['product_type'] == PRODUCT_TYPE
      raise Error.new('CONTRACT_INVALID', 'Especificações devem ser objeto') unless item['specifications'].is_a?(Hash)

      validate_specification_keys!(item['specifications'])
      item
    end

    def validate_specification_keys!(specifications)
      templates = SpecTemplate.where(product_type: PRODUCT_TYPE)
      unknown = specifications.keys - templates.pluck(:key)
      raise Error.new('UNKNOWN_SPECIFICATION', "Chaves desconhecidas: #{unknown.sort.join(', ')}") if unknown.any?

      required = templates.where(required: true).pluck(:key)
      absent = required.select { |key| specifications[key].nil? }
      return unless absent.any?

      raise Error.new('MISSING_REQUIRED_SPECIFICATION',
                      "Obrigatórias ausentes: #{absent.sort.join(', ')}")
    end
  end
end
