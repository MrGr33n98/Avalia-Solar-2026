module SolarPanelIngestion
  # Persiste exclusivamente registros novos; atualizações exigem reconciliação própria.
  class PersistProduct
    def self.call(actor:, item:)
      new(actor: actor, item: item).call
    end

    def initialize(actor:, item:)
      @actor = actor
      @item = item.deep_stringify_keys
    end

    def call
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, Product).create?
      raise ArgumentError, 'Especificações obrigatórias' if @item.fetch('specifications').blank?

      Product.transaction do
        brand = Brand.find(@item.fetch('brand_id'))
        category = Category.find(@item.fetch('category_id'))
        raise ArgumentError, 'SKU já existente exige reconciliação' if Product.exists?(sku: @item.fetch('sku'))

        product = Product.new(name: @item.fetch('name'), sku: @item.fetch('sku'), brand: brand,
                              status: 'draft', price: nil, price_mode: 'hidden', featured: false,
                              seo_title: @item['seo_title'], seo_description: @item['seo_description'])
        product.categories << category
        product.save!
        specs = @item.fetch('specifications').map do |key, value|
          { key: key, product_type: 'solar.painel', value: value }
        end
        ProductSpecifications::UpsertService.call(product: product, specs_payload: specs)
        product
      end
    end
  end
end
