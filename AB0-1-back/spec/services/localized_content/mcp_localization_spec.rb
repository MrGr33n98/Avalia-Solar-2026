# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Piloto de locale no MCP público' do
  before { allow(ENV).to receive(:[]).and_call_original }

  it 'não altera o contrato padrão quando desativado' do
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return(nil)
    expect(Mcp::PublicToolRegistry.find('list_solar_categories').dig('inputSchema', 'properties')).not_to have_key('locale')
    expect do
      Mcp::Public::InputValidator.normalize('list_solar_categories', { 'locale' => 'en' })
    end.to raise_error(Mcp::Public::InputValidator::Invalid)
  end

  it 'aceita somente locales previstos nas ferramentas públicas habilitadas' do
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return('true')
    expect(Mcp::Public::InputValidator.normalize('list_solar_categories', { 'locale' => 'zh-CN' }))
      .to include('locale' => 'zh-CN')
    expect(Mcp::Public::InputValidator.normalize('show_integrator_profile', { 'company_id' => 42, 'locale' => 'es' }))
      .to include('locale' => 'es')
    expect do
      Mcp::Public::InputValidator.normalize('list_solar_categories', { 'locale' => 'fr' })
    end.to raise_error(Mcp::Public::InputValidator::Invalid)
    expect(Mcp::Public::InputValidator.normalize('list_integrators', { 'query' => 'WEG', 'locale' => 'en' }))
      .to include('locale' => 'en')
    expect(Mcp::Public::InputValidator.normalize('compare_integrators', { 'company_ids' => [1, 2], 'locale' => 'zh-CN' }))
      .to include('locale' => 'zh-CN')
    %w[MCP_PUBLIC_COMPANY_SERVICES_ENABLED MCP_PUBLIC_STOREFRONT_ENABLED].each do |flag|
      allow(ENV).to receive(:[]).with(flag).and_return('true')
    end
    %w[get_integrator_reputation get_company_services show_storefront_profile].each do |name|
      expect(Mcp::Public::InputValidator.normalize(name, { 'company_id' => 42, 'locale' => 'en' }))
        .to include('locale' => 'en')
    end
  end
  it 'translates current category names with explicit fallback and preserves IDs' do
    category = create(:category, status: 'active', name: 'Inversores')
    entry = LocalizedContent::Workflow.stage!(
      type: 'Category', id: category.id, field: 'name', locale: 'en',
      text: 'Inverters', expected_digest: LocalizedContent::Registry.digest(category.name)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    company = Struct.new(:categories).new([category])
    service = Mcp::Public::LocalizedCategories
    translations = service.overlays([company], 'en')
    payload = { id: category.id, name: category.name, slug: category.seo_url }
    expect(service.apply(payload.dup, 'en', translations)).to include(
      id: category.id, name: 'Inverters', slug: category.seo_url
    )
    category.update_column(:name, 'Novo nome')
    category.reload
    fallback = service.apply(payload.dup.merge(name: category.name), 'en', service.overlays([company], 'en'))
    expect(fallback[:name]).to eq('Novo nome')
    expect(fallback[:translation][:fallback_fields]).to eq(['name'])
    expect(service.apply(payload.dup, 'pt-BR', {})).to eq(payload)
  end
end
