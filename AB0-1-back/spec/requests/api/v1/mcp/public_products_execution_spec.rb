# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'MCP public product tools/call', type: :request do
  let(:rsa) { OpenSSL::PKey::RSA.generate(2048) }
  let(:resource) { 'https://www.example.com/mcp' }
  let(:issuer) { 'https://issuer.example.com' }
  let(:redis) { double('Redis', call: 1) }
  let(:claims) do
    {
      iss: issuer, aud: resource, sub: 'reader-01',
      client_id: 'verified-client',
      exp: (Time.current + 5.minutes).to_i,
      iat: Time.current.to_i, jti: SecureRandom.uuid,
      scope: 'mcp:public:read'
    }
  end

  let!(:company) { create(:company, status: :active, name: 'Integradora Alfa') }
  let!(:brand) { Brand.create!(name: 'Alfa Brand', slug: 'alfa-brand', status: 'active') }
  let!(:product) { create(:product, name: 'Módulo Alfa 585', sku: 'ALFA-585', status: 'active', company: company, brand: brand) }
  let!(:draft_product) { create(:product, name: 'Módulo Draft', sku: 'DRAFT-585', status: 'draft', company: company, brand: brand) }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:fetch).and_call_original
    allow(ENV).to receive(:[]).with('MCP_REMOTE_TRANSPORT_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_REMOTE_AUTH_MODE').and_return('oauth')
    allow(ENV).to receive(:fetch).with('MCP_REMOTE_AUTH_MODE', 'preview').and_return('oauth')
    allow(ENV).to receive(:[]).with('MCP_REMOTE_OAUTH_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_OAUTH_RESOURCE').and_return(resource)
    allow(ENV).to receive(:[]).with('MCP_OAUTH_ISSUER').and_return(issuer)
    allow(ENV).to receive(:[]).with('MCP_OAUTH_TOKEN_FORMAT').and_return('jwt')
    allow(ENV).to receive(:[]).with('MCP_OAUTH_JWT_PUBLIC_KEY').and_return(rsa.public_key.to_pem)
    allow(ENV).to receive(:fetch).with('MCP_OAUTH_JWT_PUBLIC_KEY').and_return(rsa.public_key.to_pem)
    allow(ENV).to receive(:[]).with('MCP_REMOTE_ALLOWED_HOSTS').and_return('www.example.com')
    allow(ENV).to receive(:[]).with('MCP_REMOTE_ALLOWED_ORIGINS').and_return('https://trusted.example')
    allow(ENV).to receive(:[]).with('MCP_REMOTE_POLICY_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_TOOLS_EXECUTION_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('true')
    allow(Sidekiq).to receive(:redis).and_yield(redis)
  end

  def call_tool(name, arguments)
    token = JWT.encode(claims, rsa, 'RS256', { typ: 'at+jwt', kid: 'test' })
    data = {
      jsonrpc: '2.0', id: 'prod-call-01', method: 'tools/call',
      params: {
        name: name, arguments: arguments,
        _meta: {
          'io.modelcontextprotocol/protocolVersion' => '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities' => {}
        }
      }
    }
    headers = {
      'CONTENT_TYPE' => 'application/json',
      'ACCEPT' => 'application/json, text/event-stream',
      'MCP-Protocol-Version' => '2026-07-28',
      'Mcp-Method' => 'tools/call',
      'Mcp-Name' => name,
      'Authorization' => "Bearer #{token}"
    }
    post '/mcp', params: data.to_json, headers: headers
  end

  it 'executes get_product_details via /mcp and blocks draft product exposure' do
    call_tool('get_product_details', { 'product_id' => product.id })
    expect(response).to have_http_status(:ok)
    body = response.parsed_body.fetch('result')
    expect(body.dig('structuredContent', 'data', 'product', 'identity', 'id')).to eq(product.id)

    call_tool('get_product_details', { 'product_id' => draft_product.id })
    expect(response).to have_http_status(:not_found)
  end

  it 'denies product tools when MCP_PUBLIC_PRODUCTS_ENABLED is false' do
    allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('false')
    call_tool('get_product_facets', {})
    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body.dig('error', 'code')).to eq(-32_602)
  end

  it 'anexa resourceUri de produto em _meta.ui apenas quando a flag UI correspondente está ativa' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_PRODUCT_DETAILS_ENABLED').and_return('true')

    call_tool('get_product_details', { 'product_id' => product.id })
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig('result', '_meta', 'ui', 'resourceUri')).to eq('ui://avalia-solar/product/v1.html')
  end
end
