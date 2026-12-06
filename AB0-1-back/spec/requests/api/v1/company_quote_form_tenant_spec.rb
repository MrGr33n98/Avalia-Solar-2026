# frozen_string_literal: true
require 'rails_helper'

RSpec.describe 'Company quote form tenant boundary', type: :request do
  let(:company) { create(:company) }
  let(:user) { create(:user, role: 'company', status: :active, company: company, confirmed_at: Time.current) }
  let(:other_company) { create(:company) }

  it 'rejects another company ID instead of falling back to the user company' do
    post '/api/v1/auth/login', params: { email: user.email, password: 'Password123' }, as: :json
    expect(response).to have_http_status(:ok)
    token = JSON.parse(response.body).fetch('token')
    headers = { 'Authorization' => "Bearer #{token}" }
    get "/api/v1/companies/#{other_company.id}/quote_form", headers: headers
    expect(response).to have_http_status(:not_found)
  end
end
