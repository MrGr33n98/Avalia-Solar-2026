require 'rails_helper'

RSpec.describe 'Api::V1::Products', type: :request do
  let!(:company) { create(:company, status: :active) }
  let!(:other_company) { create(:company, status: :active, name: 'Outra Solar', city: 'Florianopolis', state: 'SC') }
  let!(:category_solar) { create(:category, name: 'Painel Solar', seo_url: 'painel-solar') }
  let!(:category_inverter) { create(:category, name: 'Inversor', seo_url: 'inversor') }
  let!(:brand_weg) { Brand.create!(name: 'WEG', slug: 'weg', status: 'active') }
  let!(:brand_other) { Brand.create!(name: 'Outra Marca', slug: 'outra-marca', status: 'active') }

  let!(:product_cheap) do
    p = create(:product, name: 'Painel Barato', price: 500.0, company: company, brand: brand_weg)
    p.categories << category_solar
    p
  end
  let!(:product_mid) do
    p = create(:product, name: 'Painel Médio', price: 2000.0, company: company, brand: brand_weg)
    p.categories << category_solar
    p
  end
  let!(:product_inverter) do
    p = create(:product, name: 'Inversor Premium', price: 5000.0, company: company, brand: brand_other)
    p.categories << category_inverter
    p
  end
  let!(:product_other_company) do
    create(:product, name: 'Produto Outro', price: 100.0, company: other_company, brand: brand_other)
  end
  let!(:draft_product) { create(:product, name: 'Produto Rascunho', price: 900.0, company: company, status: 'draft') }
  let!(:archived_product) { create(:product, name: 'Produto Arquivado', price: 900.0, company: company, status: 'archived') }

  describe 'GET /api/v1/products' do
    context 'without filters' do
      it 'returns active products with meta' do
        get '/api/v1/products'

        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(json).to have_key('data')
        expect(json).to have_key('meta')
        expect(json['data'].length).to eq(4)
        expect(json['meta']['total']).to eq(4)
        expect(json['meta']).to include('page', 'per_page', 'total_pages')
        expect(json['meta']['per_page']).to eq(12)
        expect(names).not_to include('Produto Rascunho', 'Produto Arquivado')
      end

      it 'returns the real product payload expected by the catalog' do
        get '/api/v1/products', params: { q: 'painel barato' }

        json = JSON.parse(response.body)
        product = json['data'].first

        expect(product).to include('image_urls', 'brand', 'categories', 'company')
        expect(product['brand']).to include('id' => brand_weg.id, 'name' => 'WEG', 'slug' => 'weg')
        expect(product['categories'].first).to include(
          'id' => category_solar.id,
          'name' => 'Painel Solar',
          'seo_url' => 'painel-solar'
        )
        expect(product['company']).to include(
          'id' => company.id,
          'city' => company.city,
          'state' => company.state
        )
      end
    end

    context 'with text search (q)' do
      it 'filters by product name (case-insensitive)' do
        get '/api/v1/products', params: { q: 'painel' }

        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to include('Painel Barato', 'Painel Médio')
        expect(names).not_to include('Inversor Premium')
      end

      it 'filters by partial match' do
        get '/api/v1/products', params: { q: 'invers' }

        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to include('Inversor Premium')
        expect(names).not_to include('Painel Barato')
      end

      it 'returns empty data when no match' do
        get '/api/v1/products', params: { q: 'produto_inexistente_xyz_123' }

        json = JSON.parse(response.body)
        expect(json['data']).to be_empty
        expect(json['meta']['total']).to eq(0)
      end

      it 'sanitizes SQL injection attempts' do
        get '/api/v1/products', params: { q: "'; DROP TABLE products; --" }

        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        expect(json['data']).to be_empty
      end
    end

    context 'with company_id filter' do
      it 'returns only products from that company' do
        get '/api/v1/products', params: { company_id: company.id }

        json = JSON.parse(response.body)
        company_ids = json['data'].map { |p| p['company_id'] }
        expect(company_ids.uniq).to eq([company.id])
        expect(json['meta']['total']).to eq(3)
      end

      it 'includes a canonical product linked through the company catalog' do
        linked_product = create(:product, name: 'Produto Global Vinculado', company: other_company)
        CompanyProduct.create!(
          company: company,
          product: linked_product,
          relationship_type: 'reseller',
          status: 'active'
        )

        get '/api/v1/products', params: { company_id: company.id }

        json = JSON.parse(response.body)
        expect(json['data'].map { |product| product['id'] }).to include(linked_product.id)
      end

      it 'excludes canonical products linked via inactive company_product relationships' do
        inactive_linked_product = create(:product, name: 'Produto Vinculado Inativo', company: other_company)
        CompanyProduct.create!(
          company: company,
          product: inactive_linked_product,
          relationship_type: 'reseller',
          status: 'inactive'
        )

        get '/api/v1/products', params: { company_id: company.id }

        json = JSON.parse(response.body)
        expect(json['data'].map { |product| product['id'] }).not_to include(inactive_linked_product.id)
      end
    end

    context 'with brand_id filter' do
      it 'unions multiple brands before pagination and intersects category' do
        get '/api/v1/products', params: { brand_id: [brand_weg.id, brand_other.id, brand_weg.id].join(','), category_id: category_solar.id, per_page: 1 }

        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        expect(json['meta']).to include('total' => 2, 'total_pages' => 2)
        expect(json['data'].first['brand_id']).to eq(brand_weg.id)
      end

      it 'returns no results for malformed brand selections' do
        get '/api/v1/products', params: { brand_id: "#{brand_weg.id},invalid" }
        expect(response).to have_http_status(:ok)
        expect(JSON.parse(response.body)['data']).to be_empty
      end

      it 'provides brand identity with counts' do
        get '/api/v1/products/filters'
        expect(response).to have_http_status(:ok)
        brand = JSON.parse(response.body).fetch('brands').find { |item| item['id'] == brand_weg.id }
        expect(brand).to include('products_count' => 2, 'logo_url' => nil, 'initials' => 'WE')
      end

      it 'returns only products from that brand' do
        get '/api/v1/products', params: { brand_id: brand_weg.id }

        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to contain_exactly('Painel Barato', 'Painel Médio')
      end
    end

    context 'with category_id filter' do
      it 'returns only products in that category' do
        get '/api/v1/products', params: { category_id: category_solar.id }

        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to include('Painel Barato', 'Painel Médio')
        expect(names).not_to include('Inversor Premium')
      end
    end

    context 'with supplier quality filters' do
      it 'filters verified suppliers before pagination and returns consistent totals' do
        company.update_columns(verified: true)
        other_company.update_columns(verified: false)
        get '/api/v1/products', params: { supplier_verified: 'true', per_page: 1 }
        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        expect(json['meta']).to include('total' => 3, 'total_pages' => 3)
        expect(json['data'].first['company_id']).to eq(company.id)
      end

      it 'filters minimum supplier rating before pagination' do
        company.update_columns(rating_avg: 4.5)
        other_company.update_columns(rating_avg: 2.5)
        get '/api/v1/products', params: { supplier_min_rating: 4, per_page: 1 }
        expect(response).to have_http_status(:ok)
        json = JSON.parse(response.body)
        expect(json['meta']['total']).to eq(3)
        expect(json['data'].first['company_id']).to eq(company.id)
      end
    end

    context 'with price filters' do
      it 'returns products inside the requested price range' do
        get '/api/v1/products', params: { price_min: 400, price_max: 2500 }

        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to include('Painel Barato', 'Painel Médio')
        expect(names).not_to include('Produto Outro', 'Inversor Premium')
      end
    end

    context 'with sort parameter' do
      before do
        # Ensure all products from company are present
        get '/api/v1/products', params: { company_id: company.id, sort: sort_param }
      end

      let(:json) { JSON.parse(response.body) }
      let(:prices) { json['data'].map { |p| p['price'].to_f } }

      context 'price_asc' do
        let(:sort_param) { 'price_asc' }
        it 'returns products sorted by price ascending' do
          expect(prices).to eq(prices.sort)
        end
      end

      context 'price_desc' do
        let(:sort_param) { 'price_desc' }
        it 'returns products sorted by price descending' do
          expect(prices).to eq(prices.sort.reverse)
        end
      end

      context 'name_asc' do
        let(:sort_param) { 'name_asc' }
        it 'returns products sorted alphabetically' do
          names = json['data'].map { |p| p['name'] }
          expect(names).to eq(names.sort)
        end
      end
    end

    context 'with pagination' do
      it 'respects per_page parameter' do
        get '/api/v1/products', params: { per_page: 2, page: 1 }

        json = JSON.parse(response.body)
        expect(json['data'].length).to eq(2)
        expect(json['meta']['per_page']).to eq(2)
        expect(json['meta']['page']).to eq(1)
      end

      it 'returns correct page' do
        # Get page 1 and page 2 with per_page=2
        get '/api/v1/products', params: { per_page: 2, page: 1, sort: 'name_asc' }
        page1_names = JSON.parse(response.body)['data'].map { |p| p['name'] }

        get '/api/v1/products', params: { per_page: 2, page: 2, sort: 'name_asc' }
        page2_names = JSON.parse(response.body)['data'].map { |p| p['name'] }

        expect(page1_names & page2_names).to be_empty
      end

      it 'calculates total_pages correctly' do
        get '/api/v1/products', params: { per_page: 2 }

        json = JSON.parse(response.body)
        total = json['meta']['total']
        per_page = json['meta']['per_page']
        expected_pages = (total.to_f / per_page).ceil

        expect(json['meta']['total_pages']).to eq(expected_pages)
      end

      it 'caps per_page at 100' do
        get '/api/v1/products', params: { per_page: 999 }

        json = JSON.parse(response.body)
        expect(json['meta']['per_page']).to eq(100)
      end

      it 'defaults page to 1 when invalid' do
        get '/api/v1/products', params: { page: 0 }

        json = JSON.parse(response.body)
        expect(json['meta']['page']).to eq(1)
      end
    end

    context 'combining filters' do
      it 'combines q + company_id' do
        get '/api/v1/products', params: { q: 'painel', company_id: company.id }

        json = JSON.parse(response.body)
        names = json['data'].map { |p| p['name'] }
        expect(names).to include('Painel Barato', 'Painel Médio')
        expect(names).not_to include('Inversor Premium')
      end
    end
  end

  describe 'GET /api/v1/products/filters/brands' do
    let(:endpoint) { '/api/v1/products/filters/brands' }

    it 'excludes only the brand group from contextual counts and preserves zero-count selected brands' do
      get endpoint, params: { category_id: category_solar.id, brand_id: brand_other.id }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json['data'].map { |item| [item['id'], item['products_count']] }).to eq([[brand_weg.id, 2]])
      expect(json['selected']).to contain_exactly(include('id' => brand_other.id, 'products_count' => 0))
      expect(json['meta']['context_total']).to eq(0)
    end

    it 'searches brand names and aliases without accents and paginates deterministically' do
      brand_weg.update!(aliases: ['Ágil Energia'])
      get endpoint, params: { brand_q: 'agil', per_page: 1 }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json['data'].map { |item| item['id'] }).to eq([brand_weg.id])
      expect(json['meta']).to include('total_brands' => 1, 'has_next_page' => false, 'context_total' => 4)
      get endpoint, params: { per_page: 1, page: 2 }
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body)['data']).to have_attributes(length: 1)
    end

    it 'rejects unsupported filters and malformed brand IDs without broadening results' do
      [{ brand_id: 'invalid' }, { per_page: 101 }, { country: 'BR' }, { category_id: 'bad' }].each do |invalid|
        get endpoint, params: invalid
        expect(response).to have_http_status(:unprocessable_entity)
      end
    end

    it 'does not expose a selected brand which has no public product' do
      hidden = Brand.create!(name: 'Private Brand', slug: 'private-brand', status: 'active')
      draft_product.update!(brand: hidden)
      get endpoint, params: { brand_id: hidden.id }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json['selected']).to be_empty
      expect(json['data'].pluck('id')).not_to include(hidden.id)
    end
  end

  describe 'disabled technical filtering' do
    around do |example|
      previous = ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED']
      ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED'] = 'false'
      example.run
    ensure
      ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED'] = previous
    end

    it 'advertises the disabled capability' do
      get '/api/v1/products/filters'
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body)['technical_filters_enabled']).to eq(false)
    end

    it 'does not silently return unfiltered products or facets' do
      ['/api/v1/products', '/api/v1/products/filters'].each do |path|
        get path, params: { product_type: 'solar.painel' }
        expect(response).to have_http_status(:service_unavailable)
        expect(JSON.parse(response.body).dig('error', 'code')).to eq('TECHNICAL_FILTERS_DISABLED')
      end
    end
  end

  describe 'gated technical filtering' do
    around do |example|
      previous = ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED']
      ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED'] = 'true'
      example.run
    ensure
      ENV['PRODUCT_FILTER_ENGINE_V2_ENABLED'] = previous
    end

    let!(:power) do
      SpecTemplate.create!(product_type: 'solar.painel', key: 'potencia_wp', label: 'Power',
                           value_type: 'decimal', filterable: true, seo_weight: 1)
    end

    before do
      ProductSpecification.create!(product: product_cheap, spec_template: power, value_number: 400)
      ProductSpecification.create!(product: product_mid, spec_template: power, value_number: 600)
      ProductSpecification.create!(product: draft_product, spec_template: power, value_number: 650)
    end

    it 'filters the full active catalog before pagination' do
      get '/api/v1/products', params: { product_type: 'solar.painel', specs: { potencia_wp: { min: 550 } }, per_page: 1 }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      expect(json['data'].map { |product| product['id'] }).to eq([product_mid.id])
      expect(json['meta']['total']).to eq(1)
    end

    it 'returns self-excluding numeric bounds and the selected total' do
      get '/api/v1/products/filters', params: { product_type: 'solar.painel', specs: { potencia_wp: { min: 550 } } }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      facet = json.fetch('filters').find { |item| item['key'] == 'potencia_wp' }
      expect(json['total']).to eq(1)
      expect(facet.fetch('options').transform_values(&:to_f)).to eq('min' => 400.0, 'max' => 600.0)
      expect(facet['available_count']).to eq(2)
    end

    it 'restricts technical facets to the commercial context' do
      get '/api/v1/products/filters', params: { product_type: 'solar.painel', price_max: 1000 }
      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)
      facet = json.fetch('filters').find { |item| item['key'] == 'potencia_wp' }
      expect(json['total']).to eq(1)
      expect(facet['available_count']).to eq(1)
    end

    it 'rejects invalid facet expressions' do
      get '/api/v1/products/filters', params: { product_type: 'solar.painel', specs: { unknown: { min: 1 } } }
      expect(response).to have_http_status(:unprocessable_entity)
    end

    it 'rejects unknown filters' do
      get '/api/v1/products', params: { product_type: 'solar.painel', specs: { unknown: { min: 1 } } }
      expect(response).to have_http_status(:unprocessable_entity)
    end

    it 'rejects inverted numeric intervals' do
      get '/api/v1/products', params: { product_type: 'solar.painel', specs: { potencia_wp: { min: 600, max: 400 } } }
      expect(response).to have_http_status(:unprocessable_entity)
    end
  end

  describe 'GET /api/v1/products/:id' do
    it 'returns an active product' do
      get "/api/v1/products/#{product_cheap.id}"

      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body)).to include('id' => product_cheap.id, 'status' => 'active')
    end

    it 'does not expose a draft product through the public detail route' do
      get "/api/v1/products/#{draft_product.id}"

      expect(response).to have_http_status(:not_found)
    end

    it 'exposes offers only through authorized active company relationships' do
      unauthorized_relationship = product_cheap.company_products.find_by!(company_id: company.id)
      unauthorized_relationship.update!(authorized: false)
      ProductOffer.create!(company_product: unauthorized_relationship, status: 'active', price: 500.0)

      authorized_relationship = CompanyProduct.create!(
        company: other_company,
        product: product_cheap,
        relationship_type: 'reseller',
        status: 'active',
        authorized: true
      )
      active_offer = ProductOffer.create!(
        company_product: authorized_relationship,
        status: 'active',
        price: 625.0
      )
      unknown_price_offer = ProductOffer.create!(
        company_product: authorized_relationship,
        status: 'active',
        price: nil
      )
      ProductOffer.create!(
        company_product: authorized_relationship,
        status: 'inactive',
        price: 600.0
      )
      manufacturer = create(:company, status: :active, name: 'Fabricante Independente')
      CompanyProduct.create!(
        company: manufacturer,
        product: product_cheap,
        relationship_type: 'manufacturer',
        status: 'active',
        authorized: true
      )
      inactive_company = create(:company, status: :inactive, name: 'Fornecedor Inativo')
      CompanyProduct.create!(
        company: inactive_company,
        product: product_cheap,
        relationship_type: 'distributor',
        status: 'active',
        authorized: true
      )

      get "/api/v1/products/#{product_cheap.id}"

      expect(response).to have_http_status(:ok)
      relationships = JSON.parse(response.body).fetch('company_relationships')
      expect(relationships).to contain_exactly(
        hash_including(
          'company_id' => manufacturer.id,
          'relationship_type' => 'manufacturer',
          'offers' => []
        ),
        hash_including(
          'company_id' => other_company.id,
          'authorized' => true,
          'offers' => contain_exactly(
            hash_including('id' => active_offer.id, 'price' => 625.0),
            hash_including('id' => unknown_price_offer.id, 'price' => nil)
          )
        )
      )
    end
  end

  describe 'GET /api/v1/products/filters' do
    it 'returns real filter metadata from active catalog data' do
      get '/api/v1/products/filters'

      expect(response).to have_http_status(:ok)
      json = JSON.parse(response.body)

      expect(json['categories']).to include(
        hash_including(
          'id' => category_solar.id,
          'name' => 'Painel Solar',
          'seo_url' => 'painel-solar',
          'products_count' => 2
        )
      )
      expect(json['companies']).to include(
        hash_including(
          'id' => company.id,
          'name' => company.name,
          'city' => company.city,
          'state' => company.state,
          'products_count' => 3
        )
      )
      expect(json['brands']).to include(
        hash_including('id' => brand_weg.id, 'name' => 'WEG', 'slug' => 'weg', 'products_count' => 2)
      )
      expect(json['price_range']).to eq('min' => 100.0, 'max' => 5000.0)
    end
  end

  describe 'default relevance brand logo prioritization' do
    it 'orders products whose brand has an attached logo ahead of products without brand logo, even with category filter' do
      png_bytes = Base64.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
      brand_weg.logo.attach(
        io: StringIO.new(png_bytes),
        filename: 'weg.png',
        content_type: 'image/png'
      )
      other_panel = create(:product, name: 'Painel Sem Logo', price: 1200.0, company: company, brand: brand_other, created_at: 1.minute.from_now)
      other_panel.categories << category_solar

      get '/api/v1/products', params: { category_id: category_solar.id }

      expect(response).to have_http_status(:ok)
      returned_brands = JSON.parse(response.body).fetch('data').map { |item| item.dig('brand', 'id') }
      expect(returned_brands.first(2)).to all(eq(brand_weg.id))
      expect(returned_brands.last).to eq(brand_other.id)
    end
  end
end
