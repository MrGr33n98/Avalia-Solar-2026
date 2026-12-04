# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'OAuth dynamic client registration (RFC 7591)', type: :request do
  let(:issuer) { 'https://mcp.example.test' }
  let(:dcr_enabled) { 'true' }
  let(:headers) { { 'CONTENT_TYPE' => 'application/json', 'ACCEPT' => 'application/json' } }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('MCP_REMOTE_OAUTH_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_OAUTH_ISSUER').and_return(issuer)
    allow(ENV).to receive(:[]).with('MCP_OAUTH_RESOURCE').and_return("#{issuer}/mcp")
    allow(ENV).to receive(:[]).with('MCP_OAUTH_DCR_ENABLED').and_return(dcr_enabled)
  end

  def register(body)
    post '/oauth/register', params: body.to_json, headers: headers
  end

  it 'registra cliente confidencial com escopo público e devolve o secret uma única vez' do
    register(client_name: 'Claude', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'])

    expect(response).to have_http_status(:created)
    body = response.parsed_body
    app = Doorkeeper::Application.find_by!(uid: body['client_id'])
    expect(app.name).to eq('[DCR] Claude')
    expect(app.scopes.to_s).to eq('mcp:public:read')
    expect(app.confidential).to be(true)
    expect(body['client_secret']).to be_present
    expect(body).to include('scope' => 'mcp:public:read', 'token_endpoint_auth_method' => 'client_secret_basic')
    expect(response.headers['Cache-Control']).to include('no-store')
  end

  it 'registra cliente público (PKCE) com callback loopback sem secret' do
    register(client_name: 'Claude Code', redirect_uris: ['http://localhost:54321/callback'],
             token_endpoint_auth_method: 'none')

    expect(response).to have_http_status(:created)
    expect(response.parsed_body).not_to have_key('client_secret')
    expect(Doorkeeper::Application.find_by!(uid: response.parsed_body['client_id']).confidential).to be(false)
  end

  it 'ignora escopos privados pedidos e concede apenas o público' do
    register(redirect_uris: ['https://client.example/cb'], scope: 'mcp:company:read mcp:crm:read')

    expect(response).to have_http_status(:created)
    app = Doorkeeper::Application.find_by!(uid: response.parsed_body['client_id'])
    expect(app.scopes.to_s).to eq('mcp:public:read')
  end

  it 'recusa redirect_uri HTTP fora do loopback, javascript e com fragmento' do
    ['http://evil.example/cb', 'javascript:alert(1)', 'https://client.example/cb#x', ''].each do |uri|
      expect { register(redirect_uris: [uri]) }.not_to change(Doorkeeper::Application, :count)
      expect(response).to have_http_status(:bad_request)
      expect(response.parsed_body['error']).to eq('invalid_redirect_uri')
    end
  end

  it 'recusa grant types e métodos de autenticação não suportados' do
    register(redirect_uris: ['https://client.example/cb'], grant_types: ['client_credentials'])
    expect(response.parsed_body['error']).to eq('invalid_client_metadata')

    register(redirect_uris: ['https://client.example/cb'], token_endpoint_auth_method: 'private_key_jwt')
    expect(response.parsed_body['error']).to eq('invalid_client_metadata')
  end

  it 'anuncia registration_endpoint no metadata do Authorization Server' do
    get '/.well-known/oauth-authorization-server'
    expect(response.parsed_body['registration_endpoint']).to eq("#{issuer}/oauth/register")
  end

  context 'quando o registro dinâmico está desligado' do
    let(:dcr_enabled) { nil }

    it 'responde 404 e não anuncia o endpoint' do
      expect { register(redirect_uris: ['https://client.example/cb']) }.not_to change(Doorkeeper::Application, :count)
      expect(response).to have_http_status(:not_found)

      get '/.well-known/oauth-authorization-server'
      expect(response.parsed_body).not_to have_key('registration_endpoint')
    end
  end

  it 'aceita redirect loopback HTTP em aplicações Doorkeeper e mantém HTTPS para o resto' do
    loopback = Doorkeeper::Application.new(name: 'Native', redirect_uri: 'http://127.0.0.1:8765/callback',
                                           scopes: 'mcp:public:read')
    remote = Doorkeeper::Application.new(name: 'Remote', redirect_uri: 'http://evil.example/cb',
                                         scopes: 'mcp:public:read')

    expect(loopback).to be_valid
    expect(remote).not_to be_valid
  end
end
