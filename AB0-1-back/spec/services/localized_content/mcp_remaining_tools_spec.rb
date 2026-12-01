# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Localized MCP services, reputation and storefront' do
  let(:company) { create(:company, status: :active, description: 'Soluções solares') }

  before do
    allow(ENV).to receive(:[]).and_call_original
    %w[MCP_PUBLIC_LOCALIZATION_ENABLED MCP_PUBLIC_COMPANY_SERVICES_ENABLED MCP_PUBLIC_STOREFRONT_ENABLED].each do |flag|
      allow(ENV).to receive(:[]).with(flag).and_return('true')
    end
  end

  def publish(record, field, value)
    entry = LocalizedContent::Workflow.stage!(
      type: record.class.name, id: record.id, field: field, locale: 'en',
      text: value, expected_digest: LocalizedContent::Registry.digest(record[field].to_s)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
  end

  def run_tool(name, extra = {})
    result = Mcp::Public::Executor.call(name: name, principal: 'reader',
                                        arguments: { 'company_id' => company.id, 'locale' => 'en' }.merge(extra))
    Mcp::Public::OutputValidator.validate!(name: name, payload: result)
  end

  it 'preserves reputation metrics and localizes limitations' do
    result = run_tool('get_integrator_reputation')
    expect(result['data']['average_rating']).to be_nil
    expect(result['limitations']).to include('Only approved reviews are included.')
    expect(result.dig('data', 'ui_copy', 'locale')).to eq('en')
    expect(result.dig('data', 'ui_copy', 'labels', 'Simulador')).to eq('Calculator')
  end

  it 'uses approved storefront text and conforms to the public envelope' do
    publish(company, 'description', 'Solar solutions')
    result = run_tool('show_storefront_profile')
    expect(result.dig('data', 'settings', 'cta_label')).to eq('Request a quote')
    expect(result.dig('data', 'settings', 'headline')).to eq('Solar solutions')
    expect(result.dig('data', 'company', 'id')).to eq(company.id)
    expect(result['source_type']).to eq('company_declared')
    expect { run_tool('show_storefront_profile', 'slug' => company.slug) }
      .to raise_error(Mcp::Public::InputValidator::Invalid)
  end

  it 'localizes eligible service fields and retains identifiers' do
    category = create(:category, status: 'active', name: 'Instalação')
    service = CompanyService.create!(company: company, category: category, name: 'Instalação solar',
                                     description: 'Instalação de sistemas', slug: 'instalacao', status: 'active')
    publish(service, 'name', 'Solar installation')
    publish(service, 'description', 'System installation')
    publish(category, 'name', 'Installation')
    result = run_tool('get_company_services')
    item = result.dig('data', 'services').first
    expect(item).to include('id' => "service:#{service.id}", 'name' => 'Solar installation',
                            'summary' => 'System installation', 'category' => 'Installation')
    expect(item.dig('translation', 'fallback_fields')).to eq([])
    service.update_column(:description, 'Novo texto')
    result = run_tool('get_company_services')
    expect(result.dig('data', 'services', 0, 'summary')).to eq('Novo texto')
    expect(result.dig('data', 'services', 0, 'translation', 'fallback_fields')).to include('summary')
  end
end
