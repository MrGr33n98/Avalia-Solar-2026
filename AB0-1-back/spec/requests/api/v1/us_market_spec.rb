# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'US market directory', type: :request do
  before { allow(ENV).to receive(:[]).and_call_original }

  it 'is hidden by default' do
    allow(ENV).to receive(:[]).with('US_MARKET_DIRECTORY_ENABLED').and_return(nil)
    get '/api/v1/markets/US'
    expect(response).to have_http_status(:not_found)
  end

  context 'when enabled' do
    before { allow(ENV).to receive(:[]).with('US_MARKET_DIRECTORY_ENABLED').and_return('true') }

    it 'returns the national state catalog' do
      get '/api/v1/markets/US'
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('states').size).to eq(51)
    end

    it 'rejects Brazilian subdivisions' do
      get '/api/v1/markets/US/companies', params: { state: 'BR-SC' }
      expect(response).to have_http_status(:unprocessable_entity)
    end

    it 'returns only explicitly published presences, without regional reputation or contacts' do
      category = Category.create!(name: 'Solar test', seo_url: 'solar-us-test', status: 'active', description: 'Test category')
      company = Company.create!(name: 'Example US Presence', slug: 'example-us-presence',
                                description: 'Example', email: 'us@example.com', state: 'SP', city: 'São Paulo',
                                phone: '11999999999', categories: [category], status: 'active')
      presence = MarketCompanyPresence.create!(company: company, market_code: 'US', state_code: 'US-CA',
                                               city: 'Los Angeles', evidence_url: 'https://example.com/us', status: 'draft')
      get '/api/v1/markets/US/companies'
      expect(JSON.parse(response.body)['data']).to eq([])
      presence.update!(status: 'published')
      get '/api/v1/markets/US/companies', params: { state: 'US-CA' }
      expect(JSON.parse(response.body)['data']).to eq([{ 'id' => presence.id, 'company_id' => company.id, 'name' => company.name, 'market' => 'US',
                                                         'state' => 'US-CA', 'city' => 'Los Angeles' }])
      get '/api/v1/markets/US/companies', params: { state: 'US-TX' }
      expect(JSON.parse(response.body)['data']).to eq([])
      presence.update!(status: 'suspended')
      get '/api/v1/markets/US/companies'
      expect(JSON.parse(response.body)['data']).to eq([])
    end

    it 'publishes native US identities without creating a Brazilian Company' do
      expect do
        MarketCompanyPresence.create!(business_name: 'Example US Native Solar', state_code: 'US-TX',
                                      city: 'Austin', evidence_url: 'https://example.com/solar', status: 'published')
      end.not_to change(Company, :count)
      get '/api/v1/markets/US/companies', params: { state: 'US-TX' }
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data')).to contain_exactly(
        hash_including('company_id' => nil, 'name' => 'Example US Native Solar', 'market' => 'US', 'state' => 'US-TX')
      )
    end

    it 'does not fall back to the Brazilian directory' do
      get '/api/v1/markets/US/companies'
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body)).to include('data' => [], 'meta' => { 'market' => 'US', 'has_more' => false })
    end
  end
end
