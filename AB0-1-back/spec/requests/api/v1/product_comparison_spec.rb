require 'rails_helper'

RSpec.describe 'Api::V1::Products comparison', type: :request do
  describe 'GET /api/v1/products/compare' do
    let!(:first_product) { create(:product, name: 'Painel A', status: 'active') }
    let!(:second_product) { create(:product, name: 'Painel B', status: 'active') }

    it 'requires two to four distinct positive integer IDs' do
      get '/api/v1/products/compare', params: { ids: [first_product.id] }
      expect(response).to have_http_status(:bad_request)

      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id, 3, 4, 5] }
      expect(response).to have_http_status(:bad_request)

      get '/api/v1/products/compare', params: { ids: [first_product.id, '2.5'] }
      expect(response).to have_http_status(:bad_request)

      get '/api/v1/products/compare', params: { ids: [first_product.id, first_product.id] }
      expect(response).to have_http_status(:bad_request)
    end

    it 'does not include inactive or missing products in a comparison' do
      draft_product = create(:product, name: 'Rascunho', status: 'draft')

      get '/api/v1/products/compare', params: { ids: [first_product.id, draft_product.id] }

      expect(response).to have_http_status(:not_found)
      expect(response.body).not_to include('Rascunho')
    end

    it 'marks attributes with unverified measurement conditions as non-comparable' do
      template = SpecTemplate.create!(
        product_type: 'solar_panel',
        key: 'potencia_wp',
        label: 'Potência nominal',
        value_type: 'integer',
        unit: 'Wp',
        comparable: true,
        seo_weight: 3
      )
      [first_product, second_product].each_with_index do |product, index|
        ProductSpecification.create!(
          product: product,
          spec_template: template,
          value_number: 500 + (index * 10),
          value_unit: 'Wp'
        )
      end

      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }

      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json.fetch('comparisons')).to be_empty
      expect(json.fetch('non_comparable')).to include(
        hash_including('key' => 'potencia_wp', 'reason' => 'conditions_unverified')
      )
    end

    it 'permits only current verified scalar evidence with matching conditions' do
      template = SpecTemplate.create!(product_type: 'solar.painel', key: 'potencia_wp',
                                      label: 'Potência nominal', value_type: 'integer', unit: 'Wp', comparable: true)
      specs = [first_product, second_product].each_with_index.map do |product, index|
        spec = ProductSpecification.create!(product: product, spec_template: template, value_number: 500 + index * 10, value_unit: 'Wp')
        spec.product_specification_evidences.create!(
          source_url: 'https://example.com/synthetic-datasheet.pdf', source_locator: 'Page 1', document_revision: 'fixture',
          rights_reference: 'synthetic-test', raw_value: spec.value.to_s, value_fingerprint: ProductSpecificationEvidence.fingerprint(spec),
          measurement_condition: 'stc', verification_status: 'verified', observed_at: Time.current, verified_at: Time.current
        )
        spec
      end
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('comparisons')).to include(hash_including('key' => 'potencia_wp'))

      specs.last.update!(value_number: 520)
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      expect(JSON.parse(response.body).fetch('non_comparable')).to include(hash_including('key' => 'potencia_wp', 'reason' => 'conditions_unverified'))
    end

    it 'marks legacy unit mismatches as non-comparable' do
      template = SpecTemplate.create!(
        product_type: 'solar_panel',
        key: 'eficiencia_pct',
        label: 'Eficiência',
        value_type: 'decimal',
        unit: '%',
        comparable: true,
        seo_weight: 2
      )
      ProductSpecification.create!(
        product: first_product, spec_template: template, value_number: 21, value_unit: '%'
      )
      ProductSpecification.create!(
        product: second_product, spec_template: template, value_number: 0.21, value_unit: 'ratio'
      )

      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }

      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json.fetch('comparisons')).to be_empty
      expect(json.fetch('non_comparable')).to include(
        hash_including('key' => 'eficiencia_pct', 'reason' => 'unit_mismatch')
      )
    end
  end
end
