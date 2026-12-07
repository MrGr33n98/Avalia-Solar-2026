# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Companies & Search Query Budget and Performance Guards (Fase 0-1)', type: :request do
  let!(:category) { create(:category, name: 'Energia Solar', slug: 'energia-solar', seo_url: 'energia-solar') }
  let!(:paid_plan) do
    create(
      :plan,
      name: 'Pro',
      price: 299.0,
      features_json: {
        custom_ctas: true,
        whatsapp_contact_button: true,
        social_proof: true
      }
    )
  end
  let!(:companies) do
    Array.new(5) do |idx|
      company = create(
        :company,
        name: "Solar Perf #{idx + 1}",
        status: :active,
        state: 'SP',
        city: 'São Paulo',
        verified: true,
        featured: true,
        rating_avg: 4.9 - (idx * 0.1),
        rating_count: 10 + idx,
        plan: paid_plan,
        whatsapp_enabled: true,
        whatsapp: "1199999000#{idx}",
        latitude: -23.55 + (idx * 0.01),
        longitude: -46.63 + (idx * 0.01)
      )
      company.categories << category
      Billing::CompanySubscription.create!(
        company: company,
        plan: paid_plan,
        status: 'active'
      )
      company
    end
  end

  before do
    Rails.cache.clear
  end

  describe 'GET /api/v1/companies (P0-1, P0-4, P1-6, P2-1)' do
    it 'stays within SQL query budget with zero N+1 for fields=card' do
      metrics = measure_sql_queries do
        get '/api/v1/companies', params: { fields: 'card', page: 1, per_page: 10 }
      end

      expect(response).to have_http_status(:ok)
      expect(metrics[:uncached_count]).to be <= 15,
                                          "Expected <= 15 uncached SQL queries, got #{metrics[:uncached_count]}:\n#{metrics[:uncached_queries].join("\n")}"
      expect(metrics[:cached_count]).to be <= 2,
                                        "Expected <= 2 cached queries (P0-1 eliminated ~100/company), got #{metrics[:cached_count]}"
      expect(metrics[:repeated_fingerprints]).to be_empty,
                                                 "Detected N+1 query fingerprints: #{metrics[:repeated_fingerprints].inspect}"
    end

    it 'stays within SQL query budget with zero N+1 for fields=map' do
      metrics = measure_sql_queries do
        get '/api/v1/companies', params: { fields: 'map', page: 1, per_page: 10 }
      end

      expect(response).to have_http_status(:ok)
      expect(metrics[:uncached_count]).to be <= 10
      expect(metrics[:repeated_fingerprints]).to be_empty
    end

    it 'stays within SQL query budget when fields is omitted (defaults to card)' do
      metrics = measure_sql_queries do
        get '/api/v1/companies', params: { page: 1, per_page: 10 }
      end

      expect(response).to have_http_status(:ok)
      expect(metrics[:uncached_count]).to be <= 15
      expect(metrics[:cached_count]).to be <= 2
      expect(metrics[:repeated_fingerprints]).to be_empty
    end

    it 'enforces P0-4 public limits, fields whitelist, and active status' do
      inactive = create(:company, name: 'Inativa Oculta', status: :inactive, state: 'SP', city: 'São Paulo')

      get '/api/v1/companies', params: { status: 'inactive', fields: 'detail', page: 1, per_page: 500 }

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      ids = body.fetch('data').map { |item| item['id'] }
      expect(ids).not_to include(inactive.id)
      expect(body.dig('meta', 'pagination', 'per_page')).to be <= 50
      # detail fields like faqs must not be exposed on public index
      expect(body.fetch('data').first).not_to have_key('faqs')
    end

    it 'orders NULL rating_avg last on default sort (P1-6)' do
      unrated = create(
        :company,
        name: 'Sem Avaliacao Solar',
        status: :active,
        state: 'SP',
        city: 'São Paulo',
        rating_avg: nil,
        rating_count: 0
      )

      get '/api/v1/companies', params: { page: 1, per_page: 20, fields: 'card' }

      expect(response).to have_http_status(:ok)
      ids = JSON.parse(response.body).fetch('data').map { |item| item['id'] }
      expect(ids.last).to eq(unrated.id)
    end

    it 'bumps O(1) cache version on company commit (P1-1)' do
      memory_cache = ActiveSupport::Cache::MemoryStore.new
      allow(Rails).to receive(:cache).and_return(memory_cache)

      expect(Company._commit_callbacks.map(&:filter)).to include(:invalidate_companies_cache)
      v_before = Company.companies_list_cache_version
      companies.first.send(:invalidate_companies_cache)
      v_after = Company.companies_list_cache_version

      expect(v_after).not_to eq(v_before)
    end
  end

  describe 'GET /api/v1/search/all and /suggest (P0-2, P0-3)' do
    it 'stays within SQL query budget on /api/v1/search/all' do
      metrics = measure_sql_queries do
        get '/api/v1/search/all', params: { q: 'Solar', page: 1, per_page: 5 }
      end

      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body['companies'].size).to eq(5)
      expect(metrics[:repeated_fingerprints]).to be_empty,
                                                 "Detected N+1 query fingerprints: #{metrics[:repeated_fingerprints].inspect}"
    end

    it 'stays within SQL query budget on /api/v1/search/suggest' do
      metrics = measure_sql_queries do
        get '/api/v1/search/suggest', params: { q: 'Solar' }
      end

      expect(response).to have_http_status(:ok)
      expect(metrics[:uncached_count]).to be <= 20
      expect(metrics[:repeated_fingerprints]).to be_empty
    end
  end
end
