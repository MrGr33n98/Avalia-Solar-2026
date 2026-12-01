# frozen_string_literal: true

module LocalizedContent
  module PublicTechnicalCatalog
    SPEC_LIMIT = 60
    PRODUCT_LIMIT = 12
    module_function

    # Never expose prices from arbitrary spec templates: commercial visibility
    # is governed by the original product and offer flow.
    def specifications(product)
      return [] unless product.is_a?(Product) && product.active_status?

      product.product_specifications.includes(:spec_template).order(:id).limit(SPEC_LIMIT).filter_map do |spec|
        template = spec.spec_template
        next unless template && template.key.to_s.match?(/\A[a-z0-9_]{1,100}\z/)
        canonical = SpecTemplates::EnterpriseSeedService::TEMPLATE_SETS.fetch(template.product_type, []).find do |definition|
          definition[:key] == template.key && definition[:label] == template.label &&
            definition[:value_type] == template.value_type && definition[:unit].presence == template.unit.presence
        end
        next unless canonical && canonical[:key] != 'price'
        next if template.value_type == 'enum' && !Array(canonical[:enum_values]).include?(spec.value)
        next unless Registry.safe_plain_text?(template.label) && template.label.bytesize <= 200
        next unless template.unit.blank? || (Registry.safe_plain_text?(template.unit) && template.unit.bytesize <= 50)

        value = scalar_value(spec, template.value_type)
        next if value.nil?

        { key: template.key, label: template.label, type: template.value_type,
          unit: template.unit.presence, value: value }
      end
    end

    def scalar_value(spec, type)
      value = spec.value
      case type
      when 'integer', 'decimal'
        # Preserve exact database decimal representation; no float conversion.
        return unless value.is_a?(Numeric) && value.finite?
        return if type == 'integer' && value != value.to_i

        value.is_a?(BigDecimal) ? value.to_s('F') : value.to_s
      when 'boolean'
        value if value == true || value == false
      when 'enum', 'string'
        value if Registry.safe_plain_text?(value) && value.bytesize <= 500
      end
    end

    def company_products(company, locale)
      return [] unless company.is_a?(Company) && company.status == 'active'

      # Only existing visible catalog relationships to active products.
      ids = company.company_products.visible.select(:product_id)
      products = Registry.scope('Product').where(id: ids).order(:id).limit(PRODUCT_LIMIT).to_a
      translations = Reader.overlays(products, locale)
      products.filter_map do |product|
        description = translations.fetch(product.id, {})['description']
        next unless Registry.safe_plain_text?(product.name) && Registry.safe_plain_text?(description)

        { id: product.id, name: product.name, description: description }
      end
    end
  end
end
