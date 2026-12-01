# frozen_string_literal: true

module LocalizedContent
  module ProductPresenter
    module_function

    def call(products, locale:, include_specs:)
      items = products.to_a
      unless ENV['LOCALIZED_CONTENT_PRODUCT_API_ENABLED'] == 'true' && Registry::LOCALES.include?(locale)
        return items.map { |product| product.as_json(include_specs: include_specs) }
      end

      overlays = Reader.overlays(items.select(&:active_status?), locale)
      items.map do |product|
        fields = overlays.fetch(product.id, {})
        original = product.as_json(include_specs: include_specs)
        next original unless product.active_status?

        original.merge(fields).merge('translation' => {
          'requested_locale' => locale,
          'source_locale' => 'pt-BR',
          'translated_fields' => fields.keys.sort,
          'fallback_fields' => Registry::FIELDS.fetch('Product').select do |field|
            Registry.source(product, field).present? && !fields.key?(field)
          end
        })
      end
    end
  end
end
