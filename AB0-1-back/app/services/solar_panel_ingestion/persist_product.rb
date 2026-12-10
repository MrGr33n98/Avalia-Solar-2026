module SolarPanelIngestion
  # Fronteira de escrita (ADR-02): cria somente produto novo em draft, com marca ativa aprovada,
  # categoria exata e especificações tipadas, de forma atômica. Atualizações exigem reconciliação própria.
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

      Contract.validate!(@item)
      Product.transaction(requires_new: true) do
        product = build_product
        product.save!
        ProductSpecifications::UpsertService.call(product: product, specs_payload: specifications_payload)
        product
      end
    end

    private

    def build_product
      sku = @item.dig('identity', 'sku').to_s
      raise Error.new('CONTRACT_INVALID', 'SKU obrigatório') if sku.blank?
      raise Error.new('SKU_CONFLICT', 'SKU já existente exige reconciliação') if Product.exists?(sku: sku)

      product = Product.new(name: @item.fetch('name'), sku: sku, brand: approved_brand, status: 'draft',
                            price: nil, price_mode: 'hidden', featured: false,
                            seo_title: @item['seo_title'], seo_description: @item['seo_description'])
      product.categories << exact_category
      product
    end

    def approved_brand
      Brand.find_by(id: @item['brand_id'], status: 'active') ||
        raise(Error.new('BRAND_NOT_APPROVED', 'Marca inexistente ou inativa'))
    end

    def exact_category
      Category.find_by(id: @item['category_id'], status: 'active') ||
        raise(Error.new('CATEGORY_NOT_FOUND', 'Categoria inexistente ou inativa'))
    end

    def specifications_payload
      @item.fetch('specifications').map do |key, value|
        { key: key, product_type: Contract::PRODUCT_TYPE, value: value }
      end
    end
  end
end
