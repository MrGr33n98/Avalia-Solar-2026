require 'rails_helper'

RSpec.describe 'Saved product comparisons API', type: :request do
  let(:user) { create(:user, role: :review, city: 'Florianópolis', state: 'SC') }
  let(:other_user) { create(:user, city: 'São Paulo', state: 'SP') }
  let(:token) { JWT.encode({ user_id: user.id, typ: 'access' }, Rails.application.secret_key_base, 'HS256') }
  let(:headers) { { 'Authorization' => "Bearer #{token}", 'Content-Type' => 'application/json' } }
  let(:products) { create_list(:product, 2, status: 'active') }

  around do |example|
    previous = ENV['PRODUCT_COMPARISON_SAVES_ENABLED']
    ENV['PRODUCT_COMPARISON_SAVES_ENABLED'] = 'true'
    example.run
  ensure
    ENV['PRODUCT_COMPARISON_SAVES_ENABLED'] = previous
  end

  it 'requires authentication and deduplicates ordered selections for their owner' do
    get '/api/v1/saved_product_comparisons'
    expect(response).to have_http_status(:unauthorized)
    ids = products.map(&:id)
    2.times do
      post '/api/v1/saved_product_comparisons', params: { product_ids: ids }.to_json, headers: headers
      expect(response).to have_http_status(:ok)
    end
    expect(SavedProductComparison.where(user: user).count).to eq(1)
    get '/api/v1/saved_product_comparisons', headers: headers
    expect(response.headers['Cache-Control']).to include('no-store')
    expect(JSON.parse(response.body).fetch('data').first.fetch('product_ids')).to eq(ids)
  end

  it 'does not expose or delete another owner comparison' do
    ids = products.map(&:id)
    record = SavedProductComparison.create!(user: other_user, product_ids: ids, fingerprint: SavedProductComparison.fingerprint_for(ids))
    get '/api/v1/saved_product_comparisons', headers: headers
    expect(JSON.parse(response.body).fetch('data')).to be_empty
    delete "/api/v1/saved_product_comparisons/#{record.id}", headers: headers
    expect(response).to have_http_status(:not_found)
    expect(record.reload).to be_persisted
  end
end
