# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::CompanySearch do
  let(:company) { create(:company, status: :active, name: 'Empresa Aurora', description: 'Instalação solar') }
  let(:term) { 'photovoltaic installation' }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return('true')
  end

  def matches(locale = 'en', query = term)
    described_class.apply(Company.active, query: query, locale: locale).pluck(:id)
  end

  it 'finds only current approved descriptions in the requested language' do
    entry = LocalizedContent::Workflow.stage!(
      type: 'Company', id: company.id, field: 'description', locale: 'en',
      text: term, expected_digest: LocalizedContent::Registry.digest(company.description)
    )
    expect(matches).not_to include(company.id)
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    expect(matches).to include(company.id)
    expect(matches('es')).not_to include(company.id)
    expect(matches('pt-BR')).not_to include(company.id)
    company.update_column(:description, 'Novo conteúdo')
    expect(matches).not_to include(company.id)
    expect(matches('en', 'Empresa Aurora')).to include(company.id)
  end

  it 'honors the original public scope and does not expand search when disabled' do
    entry = LocalizedContent::Workflow.stage!(
      type: 'Company', id: company.id, field: 'description', locale: 'en',
      text: term, expected_digest: LocalizedContent::Registry.digest(company.description)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return(nil)
    expect(matches).not_to include(company.id)
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return('true')
    company.update_column(:status, 'inactive')
    expect(matches).not_to include(company.id)
  end
end
