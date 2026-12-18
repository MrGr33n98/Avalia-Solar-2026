# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Sitemaps API', type: :request do
  let(:category) { Category.create!(name: "Solar-#{SecureRandom.hex(4)}", description: 'Solar Category') }
  
  let(:owner) do
    User.create!(
      name: 'Owner User',
      email: "owner_#{SecureRandom.hex(4)}@example.com",
      password: 'Password123!',
      city: 'São Paulo',
      terms_accepted: true
    )
  end

  let!(:public_group) do
    Group.create!(
      name: 'Public Community',
      slug: "public-#{SecureRandom.hex(4)}",
      visibility: 'public',
      status: 'active',
      owner: owner,
      category: category
    )
  end

  let!(:private_group) do
    Group.create!(
      name: 'Private Community',
      slug: "private-#{SecureRandom.hex(4)}",
      visibility: 'private_visible',
      status: 'active',
      owner: owner,
      category: category
    )
  end

  let!(:inactive_group) do
    Group.create!(
      name: 'Inactive Community',
      slug: "inactive-#{SecureRandom.hex(4)}",
      visibility: 'public',
      status: 'draft',
      owner: owner,
      category: category
    )
  end

  let!(:published_post) do
    GroupPost.create!(
      group: public_group,
      user: owner,
      title: 'Published Post',
      body: 'Body...',
      status: 'published'
    )
  end

  let!(:hidden_post) do
    GroupPost.create!(
      group: public_group,
      user: owner,
      title: 'Hidden Post',
      body: 'Body...',
      status: 'hidden'
    )
  end

  let!(:private_group_post) do
    GroupPost.create!(
      group: private_group,
      user: owner,
      title: 'Private Post',
      body: 'Body...',
      status: 'published'
    )
  end

  describe 'GET /api/v1/sitemaps/group_posts' do
    it 'returns only published posts in active public groups' do
      get '/api/v1/sitemaps/group_posts'

      expect(response).to have_http_status(:ok)
      
      json = JSON.parse(response.body)
      expect(json['data']).to be_an(Array)
      
      # Extract post IDs from the sitemap data
      post_ids = json['data'].map { |item| item['post_id'] }

      # Should include the published public post
      expect(post_ids).to include(published_post.id)

      # Should NOT include the hidden post
      expect(post_ids).not_to include(hidden_post.id)

      # Should NOT include the post from the private group
      expect(post_ids).not_to include(private_group_post.id)

      # Validate object schema keys
      item = json['data'].find { |d| d['post_id'] == published_post.id }
      expect(item).to have_key('group_slug')
      expect(item).to have_key('post_id')
      expect(item).to have_key('updated_at')
      expect(item['group_slug']).to eq(public_group.slug)
    end
  end

  describe 'temporary exporter failures' do
    it 'returns 503 instead of caching an empty local rankings sitemap' do
      allow_any_instance_of(Api::V1::SitemapsController)
        .to receive(:fetch_local_rankings)
        .and_raise(StandardError, 'database timeout')

      get '/api/v1/sitemaps/local_rankings'

      expect(response).to have_http_status(:service_unavailable)
      expect(response.headers['Cache-Control']).to eq('no-store')
      expect(JSON.parse(response.body)['data']).to be_nil
    end

    it 'returns 503 instead of caching an empty group posts sitemap' do
      allow_any_instance_of(Api::V1::SitemapsController)
        .to receive(:fetch_group_posts_data)
        .and_raise(StandardError, 'database timeout')

      get '/api/v1/sitemaps/group_posts'

      expect(response).to have_http_status(:service_unavailable)
      expect(response.headers['Cache-Control']).to eq('no-store')
      expect(JSON.parse(response.body)['data']).to be_nil
    end
  end

  describe 'GET /api/v1/sitemaps/local_solar_pages' do
    before do
      Rails.cache.delete(CategoryDiscovery::LocalSolarSitemapExporter::CACHE_KEY)
    end

    it 'retorna apenas localidades indexáveis em uma resposta agregada' do
      create(
        :company,
        status: 'active',
        state: 'SP',
        city: 'São Paulo',
        verified: true
      )

      get '/api/v1/sitemaps/local_solar_pages'

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      paths = body.fetch('data').map { |entry| entry.fetch('path') }

      expect(paths).to include('/companies/energia-solar/sp')
      expect(paths).not_to include('/companies/energia-solar/sp/sao-paulo')
      expect(body.fetch('meta')).to include('cache_hit' => false)
      expect(response.headers['Cache-Control']).to include('max-age=900')
    end
  end

  describe 'GET /api/v1/sitemaps/local_rankings' do
    let(:ranking_category) do
      Category.create!(name: "Recarga #{SecureRandom.hex(4)}", description: 'EV', status: 'active')
    end

    before { Rails.cache.delete('sitemap_local_rankings') }

    def companies_in(city:, state:, count: 3, rating_count: 1)
      Array.new(count) do
        company = create(:company, status: 'active', city: 'São Paulo', state: 'SP')
        # update_columns reproduz dados legados/importados sem passar por normalizações.
        company.update_columns(state: state, city: city, rating_count: rating_count)
        company.categories << ranking_category
        company
      end
    end

    it 'ignora empresas com cidade e sem UF em vez de responder 503 (regressão do where.not em NAND)' do
      companies_in(city: 'São Paulo', state: 'SP')
      companies_in(city: 'Amsterdã', state: nil)
      companies_in(city: 'Ljubljana', state: '')

      get '/api/v1/sitemaps/local_rankings'

      expect(response).to have_http_status(:ok)
      entries = JSON.parse(response.body).fetch('data')
      expect(entries).to include(
        a_hash_including(
          'category_slug' => ranking_category.seo_url,
          'state' => 'sp',
          'city_slug' => 'sao-paulo',
          'city_name' => 'São Paulo',
          'companies_count' => 3
        )
      )
      expect(entries.map { |entry| entry['city_slug'] }).not_to include('amsterda', 'ljubljana')
    end

    it 'descarta estados que não são UF brasileira válida' do
      companies_in(city: 'Amsterdã', state: 'Holanda')

      get '/api/v1/sitemaps/local_rankings'

      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data').map { |entry| entry['city_slug'] }).not_to include('amsterda')
    end

    it 'exclui combinacoes sem avaliacoes aprovadas (criterio anti-thin-page)' do
      companies_in(city: 'Campinas', state: 'SP', count: 3, rating_count: 0)

      get '/api/v1/sitemaps/local_rankings'

      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data').map { |entry| entry['city_slug'] }).not_to include('campinas')
    end
  end

  describe 'GET /api/v1/sitemaps/aeo_summary' do
    it 'retorna contagens reais de empresas, categorias e avaliacoes aprovadas' do
      Rails.cache.delete('sitemap_aeo_summary_v1')
      category = Category.create!(name: "Solar #{SecureRandom.hex(4)}", description: 'Solar', status: 'active')
      company = create(:company, status: 'active', city: 'São Paulo', state: 'SP', categories: [category])
      user = User.create!(
        name: 'Avaliador',
        email: "eval-#{SecureRandom.hex(4)}@example.com",
        password: 'Password123!',
        city: 'São Paulo',
        state: 'SP',
        terms_accepted: true
      )
      user2 = User.create!(
        name: 'Avaliador 2',
        email: "eval2-#{SecureRandom.hex(4)}@example.com",
        password: 'Password123!',
        city: 'São Paulo',
        state: 'SP',
        terms_accepted: true
      )
      Review.create!(company: company, user: user, rating: 5, comment: 'Excelente atendimento', status: :approved, capture_flow_source: 'profile')
      Review.create!(company: company, user: user2, rating: 1, comment: 'Pendente', status: :pending, capture_flow_source: 'profile')

      get '/api/v1/sitemaps/aeo_summary'

      expect(response).to have_http_status(:ok)
      data = JSON.parse(response.body).fetch('data')
      expect(data['companies_count']).to be >= 1
      expect(data['categories_count']).to be >= 1
      expect(data['approved_reviews_count']).to eq(1)
      expect(data['reference_date']).to be_present
    end
  end

  describe 'GET /api/v1/sitemaps/products' do
    before { Rails.cache.delete('sitemap_products_p1_50') }

    it 'retorna produtos ativos de empresas ativas com slug, image_url HTTPS e meta.last_modified' do
      active_company = create(:company, status: 'active')
      inactive_company = create(:company, status: 'inactive')
      active_product = Product.create!(
        name: 'Inversor Solar 5kW',
        sku: "INV-#{SecureRandom.hex(4)}",
        price: 1500.0,
        status: 'active',
        company: active_company,
        image_url: 'https://cdn.avaliasolar.com.br/inversor.png'
      )
      standalone_product = Product.create!(
        name: 'Painel Solar Técnico', sku: "PV-#{SecureRandom.hex(4)}",
        status: 'active', price_mode: 'hidden'
      )
      Product.create!(
        name: 'Produto Rascunho',
        sku: "DRF-#{SecureRandom.hex(4)}",
        price: 1500.0,
        status: 'draft',
        company: active_company,
        image_url: 'https://cdn.avaliasolar.com.br/rascunho.png'
      )
      Product.create!(
        name: 'Produto Empresa Inativa',
        sku: "INA-#{SecureRandom.hex(4)}",
        price: 1500.0,
        status: 'active',
        company: inactive_company
      )

      get '/api/v1/sitemaps/products', params: { per_page: 50 }

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body.dig('meta', 'last_modified')).to be_present
      expect(body.fetch('data')).to contain_exactly(
        a_hash_including(
          'id' => active_product.id,
          'slug' => "#{active_product.id}-inversor-solar-5kw",
          'image_url' => 'https://cdn.avaliasolar.com.br/inversor.png'
        ),
        a_hash_including('id' => standalone_product.id)
      )
    end

    it 'filtra produtos sem imagem e sem empresa quando curated_only=true' do
      active_company = create(:company, status: 'active')
      with_company = Product.create!(
        name: 'Inversor Com Empresa', sku: "CE-#{SecureRandom.hex(4)}",
        price: 1500.0, status: 'active', company: active_company
      )
      with_image = Product.create!(
        name: 'Painel Com Imagem', sku: "CI-#{SecureRandom.hex(4)}",
        price: 1500.0, status: 'active', image_url: 'https://cdn.avaliasolar.com.br/painel.png'
      )
      thin_product = Product.create!(
        name: 'Produto Sem Imagem', sku: "SI-#{SecureRandom.hex(4)}",
        price: 1500.0, status: 'active', price_mode: 'hidden'
      )

      get '/api/v1/sitemaps/products', params: { per_page: 50, curated_only: 'true' }

      expect(response).to have_http_status(:ok)
      ids = JSON.parse(response.body).fetch('data').map { |item| item['id'] }
      expect(ids).to include(with_company.id, with_image.id)
      expect(ids).not_to include(thin_product.id)
    end

    it 'retorna 503 com Cache-Control no-store em caso de falha' do
      allow(Product).to receive(:left_joins).and_raise(StandardError, 'db down')

      get '/api/v1/sitemaps/products', params: { per_page: 50 }

      expect(response).to have_http_status(:service_unavailable)
      expect(response.headers['Cache-Control']).to eq('no-store')
    end
  end

  describe 'GET /api/v1/sitemaps/companies' do
    it 'retorna empresas ativas com slug, updated_at real e meta.last_modified sem depender de colunas inexistentes' do
      active_company = create(:company, status: 'active', name: 'Solar MT Ltda', slug: 'solar-mt-ltda')
      create(:company, status: 'inactive', name: 'Inativa Solar', slug: 'inativa-solar')

      get '/api/v1/sitemaps/companies', params: { page: 1, per_page: 50 }

      expect(response).to have_http_status(:ok)
      expect(response.headers['Cache-Control']).to include('max-age=1800')
      body = JSON.parse(response.body)
      expect(body.dig('meta', 'last_modified')).to be_present
      expect(body.fetch('data')).to include(
        a_hash_including(
          'id' => active_company.id,
          'slug' => 'solar-mt-ltda',
          'name' => 'Solar MT Ltda'
        )
      )
      expect(body.fetch('data').map { |item| item['slug'] }).not_to include('inativa-solar')
    end

    it 'retorna 503 com Cache-Control no-store em caso de falha' do
      allow(Company).to receive(:where).and_raise(StandardError, 'db down')

      get '/api/v1/sitemaps/companies', params: { page: 1, per_page: 50 }

      expect(response).to have_http_status(:service_unavailable)
      expect(response.headers['Cache-Control']).to eq('no-store')
    end
  end
end
