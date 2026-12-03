# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::SdkV2Service do
  let!(:category) do
    Category.create!(
      name: 'Energia Solar',
      seo_url: 'energia-solar',
      status: 'active',
      description: 'Empresas e equipamentos de energia solar'
    )
  end
  let!(:company) do
    Company.create!(
      name: 'SecPower Energia',
      slug: 'secpower-energia',
      status: 'active',
      verified: true,
      email: 'contato@secpower.test',
      email_public: 'contato@secpower.test',
      state: 'SP',
      city: 'São Paulo',
      description: 'Integradora solar residencial e comercial',
      categories: [category]
    )
  end
  let!(:peer) do
    Company.create!(
      name: 'Solar Peer',
      slug: 'solar-peer',
      status: 'active',
      verified: false,
      email: 'contato@solarpeer.test',
      email_public: 'contato@solarpeer.test',
      state: 'SP',
      city: 'Campinas',
      description: 'Integradora solar',
      categories: [category]
    )
  end

  context 'com MCP_PUBLIC_SDK_V2_ENABLED ligada' do
    before do
      allow(ENV).to receive(:[]).and_call_original
      allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::SDK_V2_FLAG).and_return('true')
    end

    %w[
      get_market_radar
      smart_company_match
      analyze_solar_quote
    ].each do |tool_name|
      it "executes #{tool_name} and passes OutputValidator" do
        args = tool_name == 'smart_company_match' ? { 'state' => 'SP' } : { 'query' => 'SecPower' }
        payload = Mcp::Public::Executor.call(name: tool_name, arguments: args, principal: 'anon')
        validated = Mcp::Public::OutputValidator.validate!(name: tool_name, payload: payload)

        expect(validated.dig('data', 'widget')).to be_present
        expect(validated.dig('data', 'meta', 'state')).to eq('ready')
        expect(validated.dig('data', 'props')).to be_a(Hash)
      end
    end

    it 'normaliza o quadrante do market radar para 0–100 e declara a metodologia' do
      allow(Mcp::Public::SdkV2Builders).to receive(:review_stats) do |row|
        row.id == company.id ? { total: 120, avg: 4.8 } : { total: 3, avg: 4.0 }
      end

      payload = Mcp::Public::Executor.call(name: 'get_market_radar', arguments: {}, principal: 'anon')
      data = Mcp::Public::OutputValidator.validate!(name: 'get_market_radar', payload: payload)['data']
      points = data.dig('props', 'points').index_by { |pt| pt.dig('company', 'company_id') }

      expect(data.dig('meta', 'methodology', 'approved')).to be(true)
      expect(points.fetch(company.id)).to include('x' => 100.0, 'y' => 96.0, 'eligible' => true)
      expect(points.fetch(peer.id)['x']).to be_within(0.2).of(28.9)
      expect(points.fetch(peer.id)['y']).to eq(80.0)
      expect(points.values.map { |pt| pt['x'] }).to all(be_between(0, 100))
      expect(data.dig('props', 'xMid')).to be_between(0, 100)
      expect(points.fetch(company.id)['summary']).to eq('120 avaliações aprovadas · nota 4,8')
    end

    it 'executes get_reputation_intelligence for a company slug and passes OutputValidator' do
      payload = Mcp::Public::Executor.call(
        name: 'get_reputation_intelligence',
        arguments: { 'slug' => company.slug },
        principal: 'anon'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'get_reputation_intelligence', payload: payload)

      expect(validated.dig('data', 'widget')).to be_present
      expect(validated.dig('data', 'meta', 'execution_enabled')).to be(false)
      expect(validated.dig('data', 'props')).to be_a(Hash)
    end

    it 'executes compare_battlecard using ComparisonService and passes OutputValidator' do
      payload = Mcp::Public::Executor.call(
        name: 'compare_battlecard',
        arguments: { 'company_ids' => [company.id, peer.id] },
        principal: 'anon'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'compare_battlecard', payload: payload)

      expect(validated.dig('data', 'companies').length).to eq(2)
      expect(validated.dig('data', 'comparison_matrix')).to be_a(Hash)
    end

    Mcp::PublicToolRegistry::TENANT_SCOPED_NAMES.each do |tool_name|
      it "recusa #{tool_name} no executor público (dados privados do tenant, como volume de leads)" do
        expect do
          Mcp::Public::Executor.call(name: tool_name, arguments: { 'slug' => company.slug }, principal: 'anon')
        end.to raise_error(Mcp::Public::InputValidator::Invalid)
      end
    end
  end

  it 'recusa as superfícies v2 públicas enquanto a flag estiver desligada' do
    expect do
      Mcp::Public::Executor.call(name: 'get_market_radar', arguments: { 'query' => 'SecPower' }, principal: 'anon')
    end.to raise_error(Mcp::Public::InputValidator::Invalid)
  end
end
