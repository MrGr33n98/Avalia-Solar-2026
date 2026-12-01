# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::PublicTechnicalCatalog do
  def publish_description(product, text)
    entry = LocalizedContent::Workflow.stage!(
      type: 'Product', id: product.id, field: 'description', locale: 'en',
      text: text, expected_digest: LocalizedContent::Registry.digest(product.description)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    entry
  end

  it 'returns exact scalar specs from the canonical schema, never prices or private templates' do
    product = create(:product, status: 'active')
    power = SpecTemplate.create!(product_type: 'solar.painel', key: 'potencia_wp', label: 'Potência Nominal', value_type: 'integer', unit: 'Wp', seo_weight: 10)
    price = SpecTemplate.create!(product_type: 'solar.painel', key: 'price', label: 'Preço Médio', value_type: 'decimal', unit: 'BRL', seo_weight: 8)
    unknown = SpecTemplate.create!(product_type: 'solar.painel', key: 'private_cost', label: 'Internal cost', value_type: 'decimal', seo_weight: 0)
    [[power, 550], [price, 900], [unknown, 400]].each do |template, value|
      ProductSpecification.create!(product: product, spec_template: template, value_number: value)
    end
    result = described_class.specifications(product)
    expect(result.size).to eq(1)
    expect(result.first).to include(key: 'potencia_wp', label: 'Potência Nominal', unit: 'Wp', type: 'integer')
    expect(BigDecimal(result.first.fetch(:value))).to eq(550)
    product.update_column(:status, 'disabled')
    expect(described_class.specifications(product.reload)).to eq([])
  end

  it 'lists only active related products with current published descriptions' do
    company = create(:company, status: 'active')
    product = create(:product, status: 'active', description: 'Painel solar')
    relationship = CompanyProduct.find_or_initialize_by(company: company, product: product)
    relationship.update!(relationship_type: 'reseller', status: 'active')
    entry = publish_description(product, 'Solar panel')
    expect(described_class.company_products(company, 'en')).to eq([{ id: product.id, name: product.name, description: 'Solar panel' }])
    expect(described_class.company_products(company, 'es')).to eq([])
    relationship.update!(status: 'inactive')
    expect(described_class.company_products(company, 'en')).to eq([])
    relationship.update!(status: 'active')
    product.update_column(:description, 'Novo painel')
    expect(described_class.company_products(company, 'en')).to eq([])
    product.update_column(:description, 'Painel solar')
    LocalizedContent::Workflow.revoke!(entry, reviewer: 'spec')
    expect(described_class.company_products(company, 'en')).to eq([])
  end
end
