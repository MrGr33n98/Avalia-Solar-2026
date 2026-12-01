# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'International SSR preview', type: :request do
  before { allow(ENV).to receive(:[]).and_call_original }

  it 'is disabled by default' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return(nil)
    get '/api/v1/localized_pages/en/companies/weg'
    expect(response).to have_http_status(:not_found)
  end

  it 'rejects unsupported resources and languages' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return('true')
    get '/api/v1/localized_pages/en/users/1'
    expect(response).to have_http_status(:not_found)
    get '/api/v1/localized_pages/fr/companies/weg'
    expect(response).to have_http_status(:not_found)
  end
end
