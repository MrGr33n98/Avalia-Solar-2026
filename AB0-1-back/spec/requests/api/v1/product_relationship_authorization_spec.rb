require 'rails_helper'

RSpec.describe 'Api::V1::ProductRelationships', type: :request do
  it 'exposes only authorized relationships and active offers for active companies' do
    owner = create(:company, status: :active)
    product = create(:product, company: owner, status: :active)

    unauthorized_relationship = product.company_products.find_by!(company_id: owner.id)
    unauthorized_relationship.update!(authorized: false)
    ProductOffer.create!(company_product: unauthorized_relationship, status: 'active', price: 500.0)

    reseller = create(:company, status: :active)
    reseller_relationship = CompanyProduct.create!(
      company: reseller,
      product: product,
      relationship_type: 'reseller',
      status: 'active',
      authorized: true
    )
    active_offer = ProductOffer.create!(
      company_product: reseller_relationship,
      status: 'active',
      price: 625.0
    )
    unknown_price_offer = ProductOffer.create!(
      company_product: reseller_relationship,
      status: 'active',
      price: nil
    )
    ProductOffer.create!(company_product: reseller_relationship, status: 'inactive', price: 600.0)

    manufacturer = create(:company, status: :active, name: 'Fabricante Independente')
    CompanyProduct.create!(
      company: manufacturer,
      product: product,
      relationship_type: 'manufacturer',
      status: 'active',
      authorized: true
    )

    inactive_company = create(:company, status: :inactive, name: 'Fornecedor Inativo')
    CompanyProduct.create!(
      company: inactive_company,
      product: product,
      relationship_type: 'distributor',
      status: 'active',
      authorized: true
    )

    get "/api/v1/products/#{product.id}"

    expect(response).to have_http_status(:ok)
    relationships = JSON.parse(response.body).fetch('company_relationships')
    expect(relationships).to contain_exactly(
      hash_including(
        'company_id' => manufacturer.id,
        'relationship_type' => 'manufacturer',
        'offers' => []
      ),
      hash_including(
        'company_id' => reseller.id,
        'relationship_type' => 'reseller',
        'authorized' => true,
        'offers' => contain_exactly(
          hash_including('id' => active_offer.id, 'price' => 625.0),
          hash_including('id' => unknown_price_offer.id, 'price' => nil)
        )
      )
    )
  end
end
