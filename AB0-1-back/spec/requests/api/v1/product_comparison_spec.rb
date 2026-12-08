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

      evidence = specs.last.product_specification_evidences.first
      evidence.update!(verification_status: 'revoked', revoked_at: Time.current)
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      revoked = JSON.parse(response.body)
      expect(revoked.fetch('comparisons')).to be_empty
      value = revoked.fetch('presentation_rows').find { |row| row['key'] == 'potencia_wp' }.fetch('values').last
      expect(value['status']).to eq('revoked')
      expect(value).not_to have_key('evidence')

      specs.last.update!(value_number: 520)
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      expect(JSON.parse(response.body).fetch('non_comparable')).to include(hash_including('key' => 'potencia_wp', 'reason' => 'conditions_unverified'))
    end

    it 'includes missing and descriptive family criteria without promoting them to validated differences' do
      power = SpecTemplate.create!(product_type: 'solar.inversor', key: 'potencia_kw',
        label: 'Potência', value_type: 'decimal', unit: 'kW', comparable: true)
      SpecTemplate.create!(product_type: 'solar.inversor', key: 'fases',
        label: 'Fases', value_type: 'enum', comparable: false, enum_values: %w[mono tri])
      [first_product, second_product].each do |product|
        ProductSpecification.create!(product: product, spec_template: power, value_number: 5, value_unit: 'kW')
      end
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body.fetch('comparison_mode')).to eq('homogeneous')
      phases = body.fetch('presentation_rows').find { |row| row['key'] == 'fases' }
      expect(phases.fetch('values').map { |value| value['status'] }).to eq(%w[missing missing])
      expect(phases.fetch('reason')).to be_present
      expect(body.fetch('comparisons')).to be_empty
    end

    it 'marks other-family cells not applicable and never guesses an unassigned family' do
      panel = SpecTemplate.create!(product_type: 'solar.painel', key: 'potencia_wp',
        label: 'Potência', value_type: 'integer', unit: 'Wp', comparable: true)
      inverter = SpecTemplate.create!(product_type: 'solar.inversor', key: 'potencia_kw',
        label: 'Potência', value_type: 'decimal', unit: 'kW', comparable: true)
      ProductSpecification.create!(product: first_product, spec_template: panel, value_number: 450, value_unit: 'Wp')
      ProductSpecification.create!(product: second_product, spec_template: inverter, value_number: 5, value_unit: 'kW')
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      body = JSON.parse(response.body)
      expect(body.fetch('comparison_mode')).to eq('heterogeneous')
      row = body.fetch('presentation_rows').find { |entry| entry['key'] == 'potencia_wp' }
      expect(row.fetch('values').last.fetch('status')).to eq('not_applicable')
      expect(row.fetch('reason')).to be_present
      second_product.product_specifications.destroy_all
      get '/api/v1/products/compare', params: { ids: [first_product.id, second_product.id] }
      body = JSON.parse(response.body)
      expect(body.fetch('comparison_mode')).to eq('unresolved')
      expect(body.fetch('product_families').fetch(second_product.id.to_s)).to eq([])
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
