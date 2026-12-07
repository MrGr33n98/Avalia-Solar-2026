# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Dashboard product catalog', type: :request do
  let(:company) { create(:company, status: :active) }
  let(:user) { create(:user, company: company, status: :active, approved_by_admin: true, confirmed_at: Time.current) }
  let(:other_company) { create(:company, status: :active) }
  let(:category) { create(:category, name: 'Inversores') }
  let(:token) { JWT.encode({ user_id: user.id, typ: 'access' }, Rails.application.secret_key_base, 'HS256') }
  let(:headers) { { 'Authorization' => "Bearer #{token}", 'ACCEPT' => 'application/json' } }

  before do
    create(:company_member, company: company, user: user, role: 'owner', status: 'active')
  end

  describe 'GET /api/v1/dashboard/products' do
    it 'returns only products owned by the authenticated company with real catalog metadata' do
      product = create(:product, company: company, status: 'active', stock: 4)
      product.categories << category
      create(:product, company: other_company, status: 'active')

      get '/api/v1/dashboard/products', headers: headers

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body['data'].map { |item| item['id'] }).to contain_exactly(product.id)
      expect(body['data'].first).to include('categories', 'image_urls', 'images_count', 'specifications_count', 'completeness')
      expect(body.dig('meta', 'stats')).to include('published' => 1, 'total' => 1)
    end
  end

  describe 'GET /api/v1/dashboard/products (completude)' do
    it 'não marca 100% de completude quando o produto não tem especificações' do
      product = create(:product, company: company, status: 'active', stock: 4)
      product.categories << category

      get '/api/v1/dashboard/products', headers: headers

      item = JSON.parse(response.body)['data'].find { |row| row['id'] == product.id }
      expect(item['specifications_count']).to eq(0)
      expect(item['completeness']).to be < 100
    end
  end

  describe 'POST /api/v1/dashboard/products' do
    it 'creates a product for the authenticated company and persists its category' do
      post '/api/v1/dashboard/products', params: {
        product: {
          name: 'Inversor WEG 10kW', sku: 'WEG-INV-10', description: 'Inversor trifásico para sistemas comerciais.',
          price: 12_450, stock: 7, status: 'draft', category_ids: [category.id]
        }
      }, headers: headers

      expect(response).to have_http_status(:created)
      product = Product.find_by!(sku: 'WEG-INV-10')
      expect(product.company).to eq(company)
      expect(product.categories).to include(category)
      expect(JSON.parse(response.body).dig('product', 'status')).to eq('draft')
    end

    it 'persists false typed specifications through the routed dashboard endpoint' do
      template = SpecTemplate.create!(
        product_type: 'solar.painel', key: 'bifacial', label: 'Bifacial', value_type: 'boolean', required: true
      )

      post '/api/v1/dashboard/products', params: {
        product: {
          name: 'Painel de teste', sku: 'PI-FALSE-01', description: 'Produto de teste de especificação.',
          price: 100, stock: 1, status: 'draft', category_ids: [category.id]
        },
        specifications: [{ key: 'bifacial', product_type: 'solar.painel', value: false }]
      }, headers: headers

      expect(response).to have_http_status(:created)
      product = Product.find_by!(sku: 'PI-FALSE-01')
      expect(product.product_specifications.find_by!(spec_template: template).value).to be(false)
    end

    it 'rolls back product creation when a specification is invalid' do
      SpecTemplate.create!(
        product_type: 'solar.painel', key: 'bifacial', label: 'Bifacial', value_type: 'boolean'
      )

      post '/api/v1/dashboard/products', params: {
        product: {
          name: 'Painel inválido', sku: 'PI-ROLLBACK-01', description: 'Teste de atomicidade.',
          price: 100, stock: 1, status: 'draft', category_ids: [category.id]
        },
        specifications: [
          { key: 'bifacial', product_type: 'solar.painel', value: true },
          { key: 'unknown_spec', value: 12 }
        ]
      }, headers: headers

      expect(response).to have_http_status(:unprocessable_entity)
      expect(Product.exists?(sku: 'PI-ROLLBACK-01')).to be(false)
    end

    it 'rolls back product updates when a specification is invalid' do
      product = create(:product, company: company, status: 'draft', name: 'Nome anterior')

      patch "/api/v1/dashboard/products/#{product.id}", params: {
        product: { name: 'Nome alterado' },
        specifications: [{ key: 'unknown_spec', value: 12 }]
      }, headers: headers

      expect(response).to have_http_status(:unprocessable_entity)
      expect(product.reload.name).to eq('Nome anterior')
    end

    it 'allows admin user to create a product for a company via company_id param' do
      admin_user = create(:user, company: nil, role: 'admin', status: :active, approved_by_admin: true, confirmed_at: Time.current)
      admin_token = JWT.encode({ user_id: admin_user.id, typ: 'access' }, Rails.application.secret_key_base, 'HS256')
      admin_headers = { 'Authorization' => "Bearer #{admin_token}", 'ACCEPT' => 'application/json' }

      post '/api/v1/dashboard/products', params: {
        company_id: company.id,
        product: {
          name: 'Inversor GoodWe 5kW', sku: 'GW5000-MS-220V', description: 'Linha MS 5-10kw',
          price: 5800, stock: 5, status: 'draft', category_ids: [category.id]
        }
      }, headers: admin_headers

      expect(response).to have_http_status(:created)
      expect(Product.find_by!(sku: 'GW5000-MS-220V').company).to eq(company)
    end

    it 'creates a product with image_url and safely handles blob URLs without error' do
      post '/api/v1/dashboard/products', params: {
        product: {
          name: 'Inversor GoodWe MS', sku: 'GW5000-MS-URL', description: 'Teste de URL de imagem',
          price: 5800, stock: 5, status: 'draft', category_ids: [category.id],
          image_url: 'blob:https://app.avaliasolar.com.br/sample-uuid'
        }
      }, headers: headers

      expect(response).to have_http_status(:created)
      product = Product.find_by!(sku: 'GW5000-MS-URL')
      expect(product.image_url).to be_nil

      post '/api/v1/dashboard/products', params: {
        product: {
          name: 'Inversor GoodWe MS 2', sku: 'GW6000-MS-URL', description: 'Teste de URL externa',
          price: 6800, stock: 5, status: 'draft', category_ids: [category.id],
          image_url: 'https://example.com/goodwe-gw6000.jpg'
        }
      }, headers: headers

      expect(response).to have_http_status(:created)
      product2 = Product.find_by!(sku: 'GW6000-MS-URL')
      expect(product2.image_url).to eq('https://example.com/goodwe-gw6000.jpg')
    end
  end

  describe 'PATCH and DELETE /api/v1/dashboard/products/:id' do
    it 'updates its own product and archives it instead of deleting its history' do
      product = create(:product, company: company, status: 'draft')

      patch "/api/v1/dashboard/products/#{product.id}", params: {
        product: { name: 'Produto atualizado', sku: product.sku, description: 'Descrição atualizada do produto.', price: 1500, status: 'active' }
      }, headers: headers

      expect(response).to have_http_status(:ok)
      expect(product.reload).to have_attributes(name: 'Produto atualizado', status: 'active')

      delete "/api/v1/dashboard/products/#{product.id}", headers: headers

      expect(response).to have_http_status(:no_content)
      expect(product.reload.status).to eq('archived')
    end

    it 'does not allow one company to mutate another company product' do
      foreign_product = create(:product, company: other_company)

      patch "/api/v1/dashboard/products/#{foreign_product.id}", params: { product: { name: 'Alteração indevida' } }, headers: headers

      expect(response).to have_http_status(:not_found)
      expect(foreign_product.reload.name).not_to eq('Alteração indevida')
    end

    it 'does not allow mutating a foreign product even when linked via company_product' do
      foreign_product = create(:product, company: other_company, name: 'Inversor Original')
      CompanyProduct.create!(company: company, product: foreign_product, relationship_type: 'reseller', status: 'active')

      patch "/api/v1/dashboard/products/#{foreign_product.id}", params: { product: { name: 'Inversor Adulterado' } }, headers: headers

      expect(response).to have_http_status(:not_found)
      expect(foreign_product.reload.name).to eq('Inversor Original')
    end

    it 'does not allow archiving a foreign product linked via company_product' do
      foreign_product = create(:product, company: other_company, status: 'active')
      CompanyProduct.create!(company: company, product: foreign_product, relationship_type: 'reseller', status: 'active')

      delete "/api/v1/dashboard/products/#{foreign_product.id}", headers: headers

      expect(response).to have_http_status(:not_found)
      expect(foreign_product.reload.status).to eq('active')
    end
  end
end
