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
    expect(JSON.parse(response.body)).to include('title' => 'Inverters', 'description' => 'Rated power 10 kW',
                                                  'available_locales' => %w[pt-BR en], 'faqs' => [], 'services' => [])
    expect(response.headers['X-Robots-Tag'].split(',').map(&:strip)).to include('noindex', 'nofollow')

    category.update_column(:description, 'Potência de 12 kW')
    get path
    expect(response).to have_http_status(:not_found)
  end
  it 'lists only current reviewed entries in the requested locale and excludes inactive records' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return('true')
    category = create(:category, status: 'active', name: 'Inversores', description: 'Potência 10 kW')
    { 'name' => 'Inverters', 'description' => 'Power 10 kW' }.each do |field, value|
      entry = LocalizedContent::Workflow.stage!(
        type: 'Category', id: category.id, field: field, locale: 'en',
        text: value, expected_digest: LocalizedContent::Registry.digest(category[field])
      )
      LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    end
    path = '/api/v1/localized_pages/en/categories'
    get path
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).fetch('items')).to include(
      a_hash_including('id' => category.id, 'title' => 'Inverters', 'slug' => category.seo_url)
    )
    get path, params: { after_id: 'invalid' }
    expect(response).to have_http_status(:bad_request)
    get path, params: { after_id: category.id.to_s }
    expect(JSON.parse(response.body).fetch('items').map { |item| item['id'] }).not_to include(category.id)
    category.update_column(:description, 'Potência 12 kW')
    get path
    expect(JSON.parse(response.body).fetch('items').map { |item| item['id'] }).not_to include(category.id)
  end
  it 'returns only allowlisted public company profile facts and suppresses invalid ratings' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED').and_return('true')
    company = create(:company, status: 'active', description: 'Energia solar')
    company.update_columns(city: 'Florianópolis', state: 'SC', verified: true, rating_avg: 4.5, rating_count: 12)
    entry = LocalizedContent::Workflow.stage!(
      type: 'Company', id: company.id, field: 'description', locale: 'en',
      text: 'Solar energy', expected_digest: LocalizedContent::Registry.digest(company.description)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    path = "/api/v1/localized_pages/en/companies/#{company.slug}"
    get path
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).fetch('company_profile')).to eq(
      'city' => 'Florianópolis', 'state' => 'SC', 'verified' => true,
      'rating' => 4.5, 'rating_count' => 12
    )

    company.update_columns(rating_count: 0)
    get path
    expect(JSON.parse(response.body).fetch('company_profile')).to include('rating' => nil, 'rating_count' => nil)
    company.update_column(:status, 'inactive')
    get path
    expect(response).to have_http_status(:not_found)
  end
end
