# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::MediaUrl do
  around do |example|
    previous = ENV.fetch('MCP_UI_RESOURCE_DOMAINS', nil)
    ENV['MCP_UI_RESOURCE_DOMAINS'] = [
      'https://www.avaliasolar.com.br',
      'https://api.avaliasolar.com.br',
      'https://avalia-backups.nyc3.digitaloceanspaces.com'
    ].join(',')
    example.run
  ensure
    ENV['MCP_UI_RESOURCE_DOMAINS'] = previous
  end

  it 'permite URL HTTPS oficial dentro da allowlist e rejeita templates em official_allowed' do
    official = 'https://avalia-backups.nyc3.digitaloceanspaces.com/products/zk-inverter/zk-fd600.png'
    expect(described_class.allowed(official)).to eq(official)
    expect(described_class.official_allowed(official)).to eq(official)
    expect(described_class.diagnose(official)).to eq(
      status: 'allowed', allowed_url: official, template_key: nil
    )

    template_abs = 'https://www.avaliasolar.com.br/product-templates/solar-panel/generic.webp'
    expect(described_class.allowed(template_abs)).to eq(template_abs)
    expect(described_class.official_allowed(template_abs)).to be_nil
    expect(described_class.diagnose(template_abs)).to eq(
      status: 'illustrative_template', allowed_url: nil, template_key: 'generic'
    )
  end

  it 'distingue caminho relativo de template ilustrativo sem relaxar allowed' do
    path = '/product-templates/solar-panel/bifacial.webp'
    expect(described_class.allowed(path)).to be_nil
    expect(described_class.official_allowed(path)).to be_nil
    expect(described_class.diagnose(path)).to eq(
      status: 'illustrative_template', allowed_url: nil, template_key: 'bifacial'
    )
  end

  it 'distingue imagem nula no banco, URL inválida e origem bloqueada' do
    expect(described_class.allowed(nil)).to be_nil
    expect(described_class.diagnose(nil)).to eq(status: 'missing_in_db', allowed_url: nil, template_key: nil)
    expect(described_class.diagnose('   ')).to eq(status: 'missing_in_db', allowed_url: nil, template_key: nil)

    %w[
      http://avalia-backups.nyc3.digitaloceanspaces.com/foto.png
      javascript:alert(1)
      https://user:pass@api.avaliasolar.com.br/logo.png
      not-a-valid-url
    ].each do |bad|
      expect(described_class.allowed(bad)).to be_nil
      expect(described_class.diagnose(bad)).to eq(status: 'invalid_url', allowed_url: nil, template_key: nil)
    end

    blocked = 'https://cdn.evil-example.com/product.png'
    blocked_template = 'https://cdn.evil-example.com/product-templates/solar-panel/generic.webp'
    expect(described_class.allowed(blocked)).to be_nil
    expect(described_class.diagnose(blocked)).to eq(status: 'blocked_origin', allowed_url: nil, template_key: nil)
    expect(described_class.diagnose(blocked_template)).to eq(
      status: 'blocked_origin', allowed_url: nil, template_key: nil
    )
  end
end
