# frozen_string_literal: true

require 'rails_helper'
require 'base64'
require 'digest'
require 'omniauth'

RSpec.describe 'Users OmniAuth callbacks with Doorkeeper OAuth flow', type: :request do
  let(:redirect_uri) { 'https://chatgpt.com/connector/oauth/test-callback' }
  let(:oauth_app) do
    Doorkeeper::Application.create!(
      name: 'ChatGPT Test Client',
      redirect_uri: redirect_uri,
      scopes: 'mcp:public:read',
      confidential: false,
      secret: nil
    )
  end
  let(:verifier) { "verifier-#{'o' * 40}" }
  let(:challenge) { Base64.urlsafe_encode64(Digest::SHA256.digest(verifier), padding: false) }
  let!(:user) do
    create(
      :user,
      :confirmed,
      role: :review,
      company: nil,
      email: 'google-oauth-mcp@example.test',
      provider: 'google_oauth2',
      uid: 'google-uid-mcp-123',
      status: :active
    )
  end

  around do |example|
    OmniAuth.config.test_mode = true
    OmniAuth.config.mock_auth[:google_oauth2] = OmniAuth::AuthHash.new(
      provider: 'google_oauth2',
      uid: user.uid,
      info: {
        email: user.email,
        name: user.name
      }
    )
    example.run
  ensure
    OmniAuth.config.mock_auth[:google_oauth2] = nil
    OmniAuth.config.test_mode = false
  end

  it 'signs into Devise, returns to /oauth/authorize, and issues an OAuth code' do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('MCP_REMOTE_OAUTH_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_OAUTH_RESOURCE').and_return('https://api.example.test/mcp')
    allow(ENV).to receive(:[]).with('MCP_CANARY_ENABLED').and_return('false')

    authorize_params = {
      client_id: oauth_app.uid,
      redirect_uri: redirect_uri,
      response_type: 'code',
      scope: 'mcp:public:read',
      state: 'oauth-state-123',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: 'https://api.example.test/mcp'
    }

    get '/oauth/authorize', params: authorize_params
    expect(response).to redirect_to(new_user_session_path)

    get '/users/auth/google_oauth2/callback'
    expect(response).to have_http_status(:found)
    expect(response.location).to include('/oauth/authorize')
    expect(response.location).to include("client_id=#{oauth_app.uid}")

    follow_redirect!
    expect(response).to have_http_status(:ok)

    form = Nokogiri::HTML(response.body).at_css('form[method="post"]')
    expect(form).to be_present
    form_params = form.css('input[type="hidden"]').to_h { |input| [input['name'], input['value']] }
    post '/oauth/authorize', params: form_params

    expect(response).to have_http_status(:found)
    expect(response.location).to start_with("#{redirect_uri}?code=")
  end

  it 'preserves frontend callback redirect for normal web Google logins' do
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:fetch).with('FRONTEND_ORIGIN', anything).and_return('https://www.avaliasolar.com.br')

    get '/users/auth/google_oauth2/callback'
    expect(response).to redirect_to('https://www.avaliasolar.com.br/auth/callback?status=success')
  end

  it 'redirects back to an allowlisted surface origin when provided during oauth request' do
    host! 'auth.avaliasolar.com.br'
    get '/users/auth/google_oauth2', params: { origin: 'https://app.avaliasolar.com.br' }
    expect(response).to have_http_status(:found)

    follow_redirect!
    expect(response).to redirect_to('https://app.avaliasolar.com.br/auth/callback?status=success')
  end

  it 'ignores untrusted external origins to prevent open redirect' do
    host! 'auth.avaliasolar.com.br'
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:fetch).with('FRONTEND_ORIGIN', anything).and_return('https://www.avaliasolar.com.br')

    get '/users/auth/google_oauth2', params: { origin: 'https://evil.example.com' }
    expect(response).to have_http_status(:found)

    follow_redirect!
    expect(response).to redirect_to('https://www.avaliasolar.com.br/auth/callback?status=success')
  end

  context 'with real OmniAuth state validation across api and auth subdomains' do
    around do |example|
      previous_test_mode = OmniAuth.config.test_mode
      previous_full_host = OmniAuth.config.full_host
      cookie_store = nil
      cur = Rails.application.app
      while cur
        if cur.is_a?(ActionDispatch::Session::CookieStore)
          cookie_store = cur
          break
        end
        cur = cur.instance_variable_get(:@app)
      end
      previous_domain = cookie_store&.default_options&.dig(:domain)
      cookie_store.default_options[:domain] = ['.avaliasolar.com.br'] if cookie_store
      OmniAuth.config.test_mode = false
      OmniAuth.config.full_host = 'https://auth.avaliasolar.com.br'
      example.run
    ensure
      cookie_store.default_options[:domain] = previous_domain if cookie_store
      OmniAuth.config.test_mode = previous_test_mode
      OmniAuth.config.full_host = previous_full_host
    end

    it 'configures shared session key for multi-subdomain OAuth' do
      expect(Rails.application.config.session_options[:key]).to eq('_avalia_solar_session_v2')
      expect(Rails.application.config.session_options[:same_site]).to eq(:lax)
    end

    it 'preserves omniauth.state and MCP /oauth/authorize return_to across api and auth subdomains' do
      allow(ENV).to receive(:[]).and_call_original
      allow(ENV).to receive(:[]).with('MCP_REMOTE_OAUTH_ENABLED').and_return('true')
      allow(ENV).to receive(:[]).with('MCP_OAUTH_RESOURCE').and_return('https://api.avaliasolar.com.br/mcp')
      allow(ENV).to receive(:[]).with('MCP_OAUTH_ISSUER').and_return('https://api.avaliasolar.com.br')
      allow(ENV).to receive(:[]).with('MCP_CANARY_ENABLED').and_return('false')

      authorize_params = {
        client_id: oauth_app.uid,
        redirect_uri: redirect_uri,
        response_type: 'code',
        scope: 'mcp:public:read',
        state: 'mcp-state-123',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        resource: 'https://api.avaliasolar.com.br/mcp'
      }

      host! 'api.avaliasolar.com.br'
      https!
      get '/oauth/authorize', params: authorize_params
      expect(response).to redirect_to(new_user_session_path)

      post '/users/auth/google_oauth2'
      expect(response).to have_http_status(:found)
      google_location = URI.parse(response.location)
      google_query = Rack::Utils.parse_query(google_location.query)
      expect(google_query['redirect_uri']).to eq('https://auth.avaliasolar.com.br/users/auth/google_oauth2/callback')
      oauth_state = google_query['state']
      expect(oauth_state).to be_present

      fake_token = instance_double(
        OAuth2::AccessToken,
        token: 'google-access-token',
        expired?: false,
        expires?: false,
        refresh_token: nil,
        expires_at: nil,
        params: {},
        '[]': nil
      )
      allow(fake_token).to receive(:get).and_return(
        instance_double(
          OAuth2::Response,
          parsed: {
            'sub' => user.uid,
            'email' => user.email,
            'email_verified' => true,
            'name' => user.name
          }
        )
      )
      allow_any_instance_of(OAuth2::Strategy::AuthCode).to receive(:get_token).and_return(fake_token)
      allow_any_instance_of(OmniAuth::Strategies::GoogleOauth2).to receive(:token_info).and_return(
        'scope' => 'email profile',
        'aud' => 'google-test-client'
      )
      allow_any_instance_of(OmniAuth::Strategies::GoogleOauth2).to receive(:extra).and_return({})

      host! 'auth.avaliasolar.com.br'
      get '/users/auth/google_oauth2/callback', params: { state: oauth_state, code: 'google-auth-code' }
      expect(response).to have_http_status(:found)
      expect(response.location).to start_with('https://api.avaliasolar.com.br/oauth/authorize?')

      host! 'api.avaliasolar.com.br'
      follow_redirect!
      expect(response).to have_http_status(:ok)

      form = Nokogiri::HTML(response.body).at_css('form[method="post"]')
      expect(form).to be_present
      form_params = form.css('input[type="hidden"]').to_h { |input| [input['name'], input['value']] }
      post '/oauth/authorize', params: form_params
      expect(response).to have_http_status(:found)
      expect(response.location).to start_with("#{redirect_uri}?code=")
    end

    it 'surfaces omniauth.error.type (e.g. csrf_detected) instead of collapsing into oauth_failed' do
      allow(ENV).to receive(:fetch).and_call_original
      allow(ENV).to receive(:fetch).with('FRONTEND_ORIGIN', anything).and_return('https://app.avaliasolar.com.br')

      host! 'auth.avaliasolar.com.br'
      https!
      get '/users/auth/google_oauth2/callback', params: { state: 'mismatch-state', code: 'google-auth-code' }
      expect(response).to redirect_to('https://app.avaliasolar.com.br/auth/callback?status=error&message=csrf_detected')
    end
  end
end
