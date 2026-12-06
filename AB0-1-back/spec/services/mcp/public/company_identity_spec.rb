# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::CompanyIdentity do
  let(:company) { build_stubbed(:company, name: 'Solar Identidade', slug: 'solar-identidade') }

  it 'descarta logo sem HTTPS, que o host MCP bloquearia' do
    allow(company).to receive(:logo_url).and_return('http://insecure.local/logo.png')

    expect(described_class.safe_logo_url(company)).to be_nil
  end

  it 'mantém logo HTTPS' do
    allow(company).to receive(:logo_url).and_return('https://cdn.example.com/logo.png')

    expect(described_class.safe_logo_url(company)).to eq('https://cdn.example.com/logo.png')
  end

  it 'monta a identidade pública sem logo anexada' do
    allow(company).to receive(:logo_url).and_return(nil)

    identity = described_class.build(company)

    expect(identity).to include(
      company_id: company.id,
      name: 'Solar Identidade',
      slug: 'solar-identidade',
      logo_url: nil,
      image_version: nil,
      profile_url: 'https://www.avaliasolar.com.br/companies/solar-identidade'
    )
    expect(identity[:verification_state]).to be_in(%w[platform_verified unverified])
  end
end
