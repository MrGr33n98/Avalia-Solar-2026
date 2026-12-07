# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Local solar pages', type: :request do
  let!(:category) { create(:category, name: 'Energia Solar', seo_url: 'energia-solar', kind: 'main') }
  let!(:state_only_company) do
    create(
      :company,
      name: 'Empresa SP com PR estadual',
      status: 'active',
      state: 'SP',
      city: 'São Paulo',
      coverage_states: 'PR',
      coverage_cities: nil,
      categories: [category]
    )
  end
  let!(:city_coverage_company) do
    create(
      :company,
      name: 'Empresa SP que atende Curitiba',
      status: 'active',
      state: 'SP',
      city: 'São Paulo',
      coverage_states: 'PR',
      coverage_cities: 'Curitiba',
      categories: [category]
    )
  end
  let!(:local_company) do
    create(
      :company,
      name: 'Empresa Curitiba',
      status: 'active',
      state: 'PR',
      city: 'Curitiba',
      categories: [category]
    )
  end

  describe 'GET /api/v1/local_solar_pages/:state/:city' do
    it 'retorna métricas qualificadas para Florianópolis com filtros de destaque' do
      company = create(
        :company,
        name: 'Empresa Solar Florianópolis',
        state: 'SC',
        city: 'Florianópolis',
        featured: true,
        verified: true,
        sponsored: true,
        categories: [category]
      )

      get '/api/v1/local_solar_pages/sc/florianopolis',
          params: { vertical: 'energia-solar', featured: true, verified: true }

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body.fetch('companies').map { |item| item.fetch('id') }).to include(company.id)
      expect(body.fetch('stats')).to include(
        'verified_companies' => 1,
        'featured_companies' => 1,
        'sponsored_companies' => 1
      )
    end

    it 'does not include companies with state-only coverage in city pages' do
      get '/api/v1/local_solar_pages/pr/curitiba'

      expect(response).to have_http_status(:ok)
      names = JSON.parse(response.body).fetch('companies').map { |company| company.fetch('name') }

      expect(names).to include('Empresa Curitiba', 'Empresa SP que atende Curitiba')
      expect(names).not_to include('Empresa SP com PR estadual')
    end

    it 'supports filters on local pages' do
      local_company.update!(verified: true, rating_avg: 4.8)

      get '/api/v1/local_solar_pages/pr/curitiba', params: { verified: true, min_rating: 4.5 }

      body = JSON.parse(response.body)
      names = body.fetch('companies').map { |company| company.fetch('name') }

      expect(names).to eq(['Empresa Curitiba'])
      expect(body.fetch('filters').fetch('verified')).to eq('true')
    end

    it 'supports the vertical filter used by SEO local pages' do
      get '/api/v1/local_solar_pages/pr/curitiba', params: { vertical: 'energia-solar', page: 1, per_page: 1 }

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)

      expect(body.dig('location', 'canonical_path')).to eq('/companies/energia-solar/pr/curitiba')
      expect(body.fetch('companies').map { |company| company.fetch('name') }).to include('Empresa Curitiba')
    end

    it 'returns 200 with empty list when filtered by invalid project_types or category_ids' do
      get '/api/v1/local_solar_pages/pr/curitiba', params: { project_types: 'InvalidType,AnotherInvalid', category_ids: '99999' }
      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body.fetch('companies')).to be_empty
    end

    it 'excludes mobility companies from energia-solar and ranks organic installers before sponsored suppliers' do
      create(:company, name: 'Mobility EV Floripa', status: 'active', state: 'SC', city: 'Florianópolis',
                       segment: 'mobility', featured: true, categories: [category])
      sponsored_supplier = create(:company, name: 'Fabricante Destaque', status: 'active', state: 'SC',
                                            city: 'Florianópolis', segment: 'supplier', sponsored: true,
                                            featured: true, categories: [category])
      organic_installer = create(:company, name: 'Instaladora Top Floripa', status: 'active', state: 'SC',
                                           city: 'Florianópolis', segment: 'installer', verified: true,
                                           founded_year: 2018, services_offered: ['Instalação Residencial'],
                                           rating_avg: 4.9, rating_count: 15, categories: [category])

      get '/api/v1/local_solar_pages/sc/florianopolis', params: { vertical: 'energia-solar' }

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      names = body.fetch('companies').map { |item| item.fetch('name') }

      expect(names).not_to include('Mobility EV Floripa')
      expect(names.first).to eq(organic_installer.name)
      expect(body.fetch('sponsored_companies').map { |item| item.fetch('name') }).to include(sponsored_supplier.name)
      expect(body.dig('market_intelligence', 'installers_count')).to be >= 1
      expect(body.dig('market_intelligence', 'provenance', 'source')).to eq('Avalia Solar Marketplace Database')
      expect(body.fetch('companies').first).to include(
        'segment' => 'installer',
        'founded_year' => 2018,
        'city_hq_match' => true
      )
    end
  end

  describe 'GET /api/v1/local_solar_pages/:state' do
    it 'includes companies with state coverage in state pages' do
      get '/api/v1/local_solar_pages/pr'

      expect(response).to have_http_status(:ok)
      names = JSON.parse(response.body).fetch('companies').map { |company| company.fetch('name') }

      expect(names).to include('Empresa Curitiba', 'Empresa SP que atende Curitiba', 'Empresa SP com PR estadual')
    end
  end

  describe 'GET /api/v1/companies' do
    it 'keeps public state filter based on the primary company state' do
      get '/api/v1/companies', params: { state: 'PR', fields: 'card', page: 1, per_page: 20 }

      names = JSON.parse(response.body).fetch('data').map { |company| company.fetch('name') }

      expect(names).to include('Empresa Curitiba')
      expect(names).not_to include('Empresa SP com PR estadual', 'Empresa SP que atende Curitiba')
    end
  end
end
