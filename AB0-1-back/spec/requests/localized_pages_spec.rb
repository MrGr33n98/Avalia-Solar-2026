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
  it 'serves only current approved category translations' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return('true')
    category = create(:category, status: 'active', name: 'Inversores', description: 'Potência de 10 kW')
    translations = { 'name' => 'Inverters', 'description' => 'Rated power 10 kW' }
    translations.each do |field, text|
      original = LocalizedContent::Registry.source(category, field)
      entry = LocalizedContent::Workflow.stage!(
        type: 'Category', id: category.id, field: field, locale: 'en', text: text,
        expected_digest: LocalizedContent::Registry.digest(original)
      )
      LocalizedContent::Workflow.publish!(entry, reviewer: 'spec-reviewer')
    end

    path = "/api/v1/localized_pages/en/categories/#{category.seo_url}"
    get path
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body)).to include('title' => 'Inverters', 'description' => 'Rated power 10 kW')
    expect(response.headers['X-Robots-Tag'].split(',').map(&:strip)).to include('noindex', 'nofollow')

    category.update_column(:description, 'Potência de 12 kW')
    get path
    expect(response).to have_http_status(:not_found)
  end
end
