# frozen_string_literal: true

# Metadados leves do catálogo para o menu "Produtos" da navbar.
# Retorna apenas categorias e marcas que possuem produtos ativos; nenhum dado é inventado.
class ProductNavigationQuery
  DEFAULT_BRANDS_LIMIT = 6
  MAX_BRANDS_LIMIT = 12

  def self.call(brands_limit: DEFAULT_BRANDS_LIMIT)
    new(brands_limit: brands_limit).call
  end

  def initialize(brands_limit:)
    limit = brands_limit.to_i
    @brands_limit = limit.positive? ? [limit, MAX_BRANDS_LIMIT].min : DEFAULT_BRANDS_LIMIT
  end

  def call
    { categories: categories, brands: brands }
  end

  private

  attr_reader :brands_limit

  def active_products
    Product.where(status: Product.statuses[:active])
  end

  def categories
    Category
      .joins(:products)
      .merge(active_products)
      .select('categories.id, categories.name, categories.seo_url, COUNT(DISTINCT products.id) AS products_count')
      .group('categories.id, categories.name, categories.seo_url')
      .order('categories.name ASC')
      .map do |category|
        {
          id: category.id,
          name: category.name,
          slug: category.seo_url,
          seo_url: category.seo_url,
          products_count: category.read_attribute(:products_count).to_i
        }
      end
  end

  def brands
    Brand.active
         .with_attached_logo
         .joins(:products)
         .merge(active_products)
         .select('brands.*, COUNT(DISTINCT products.id) AS products_count')
         .group('brands.id')
         .order(Arel.sql('brands.featured DESC, brands.featured_position ASC NULLS LAST, ' \
                         'COUNT(DISTINCT products.id) DESC, brands.name ASC'))
         .limit(brands_limit)
         .map { |brand| serialize_brand(brand) }
  end

  def serialize_brand(brand)
    brand.as_catalog_json.merge(
      featured: brand.featured,
      partner_tier: brand.partner_tier,
      products_count: brand.read_attribute(:products_count).to_i
    )
  end
end
