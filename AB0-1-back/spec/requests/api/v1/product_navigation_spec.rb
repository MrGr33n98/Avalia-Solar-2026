# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Api::V1::ProductNavigation', type: :request do
  let(:company) { create(:company) }
  let!(:inversores) { create(:category, name: 'Inversores Nav', seo_url: 'inversores-nav') }
  let!(:sem_produto) { create(:category, name: 'Categoria Vazia Nav', seo_url: 'categoria-vazia-nav') }

  let!(:weg) { create(:brand, name: 'WEG Nav', slug: 'weg-nav') }
  let!(:growatt) { create(:brand, name: 'Growatt Nav', slug: 'growatt-nav') }
  let!(:parceira) do
    create(:brand, name: 'Parceira Nav', slug: 'parceira-nav', featured: true, featured_position: 1,
                   partner_tier: 'founding_partner')
  end
  let!(:sem_produtos) { create(:brand, name: 'Sem Produtos Nav', slug: 'sem-produtos-nav', featured: true) }
  let!(:desativada) { create(:brand, name: 'Desativada Nav', slug: 'desativada-nav', status: 'disabled') }

  before do
    create_list(:product, 3, company: company, brand: weg, categories: [inversores])
    create(:product, company: company, brand: growatt, categories: [inversores])
    create(:product, company: company, brand: parceira)
    create(:product, company: company, brand: desativada)
    create(:product, company: company, brand: growatt, status: 'archived', categories: [sem_produto])
  end

  it 'retorna categorias e marcas com produtos ativos, em cache público' do
    get '/api/v1/products/navigation', headers: { 'ACCEPT' => 'application/json' }

    expect(response).to have_http_status(:ok)
    expect(response.headers['Cache-Control']).to include('public')

    json = JSON.parse(response.body)
    category = json['categories'].find { |c| c['id'] == inversores.id }
    expect(category).to include('name' => 'Inversores Nav', 'slug' => 'inversores-nav', 'products_count' => 4)
    expect(json['categories'].map { |c| c['id'] }).not_to include(sem_produto.id)
  end

  it 'ordena marcas por destaque, posição e volume, sem marcas vazias ou desativadas' do
    get '/api/v1/products/navigation'

    brands = JSON.parse(response.body)['brands']
    expect(brands.map { |b| b['slug'] }).to eq(%w[parceira-nav weg-nav growatt-nav])
    expect(brands.first).to include('featured' => true, 'partner_tier' => 'founding_partner', 'products_count' => 1)
    expect(brands.second).to include('featured' => false, 'partner_tier' => nil, 'products_count' => 3)
    expect(brands.first).to have_key('logo_url')
  end

  it 'respeita o limite de marcas' do
    get '/api/v1/products/navigation', params: { brands_limit: 1 }

    expect(JSON.parse(response.body)['brands'].size).to eq(1)
  end
end
