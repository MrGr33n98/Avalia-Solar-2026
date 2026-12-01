# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Locale preference API', type: :request do
  let(:user) { create(:user) }
  let(:other) { create(:user) }
  let(:headers) do
    token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i,
                         iat: Time.current.to_i, jti: SecureRandom.uuid }, Rails.application.secret_key_base, 'HS256')
    { 'Authorization' => "Bearer #{token}" }
  end
  let(:path) { '/api/v1/locale_preference' }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return('true')
  end

  it 'requires authentication' do
    get path
    expect(response).to have_http_status(:unauthorized)
  end

  it 'stores only the authenticated account preference' do
    patch path, params: { email_locale: 'zh-CN', user_id: other.id }, headers: headers
    expect(response).to have_http_status(:ok)
    expect(UserLocalePreference.find_by(user_id: user.id).email_locale).to eq('zh-CN')
    expect(UserLocalePreference.find_by(user_id: other.id)).to be_nil
    get path, headers: headers
    expect(JSON.parse(response.body)).to eq('email_locale' => 'zh-CN')
  end

  it 'rejects unsupported locales' do
    patch path, params: { email_locale: 'fr' }, headers: headers
    expect(response).to have_http_status(:unprocessable_entity)
    expect(UserLocalePreference.find_by(user_id: user.id)).to be_nil
  end

  it 'returns 404 with the feature disabled' do
    allow(ENV).to receive(:[]).with('LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED').and_return(nil)
    get path, headers: headers
    expect(response).to have_http_status(:not_found)
  end
end
