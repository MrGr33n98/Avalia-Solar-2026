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

    it 'does not fall back to the Brazilian directory' do
      get '/api/v1/markets/US/companies'
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body)).to include('data' => [], 'meta' => { 'market' => 'US', 'has_more' => false })
    end
  end
end
