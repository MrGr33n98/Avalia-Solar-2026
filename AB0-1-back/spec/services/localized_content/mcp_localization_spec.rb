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

  it 'aceita somente locales previstos nos dois endpoints do piloto' do
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return('true')
    expect(Mcp::Public::InputValidator.normalize('list_solar_categories', { 'locale' => 'zh-CN' }))
      .to include('locale' => 'zh-CN')
    expect(Mcp::Public::InputValidator.normalize('show_integrator_profile', { 'company_id' => 42, 'locale' => 'es' }))
      .to include('locale' => 'es')
    expect do
      Mcp::Public::InputValidator.normalize('list_solar_categories', { 'locale' => 'fr' })
    end.to raise_error(Mcp::Public::InputValidator::Invalid)
    expect(Mcp::PublicToolRegistry.find('get_integrator_reputation').dig('inputSchema', 'properties')).not_to have_key('locale')
  end
end
