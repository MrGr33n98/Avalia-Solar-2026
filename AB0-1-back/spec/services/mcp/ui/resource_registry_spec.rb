# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Ui::ResourceRegistry do
  before do
    allow(ENV).to receive(:[]).and_call_original
  end

  it 'stays disabled by default when MCP_UI_ENABLED is not true' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('false')

    expect(described_class.enabled?).to be(false)
    expect(described_class.list).to eq([])
    expect(described_class.read('ui://avalia-solar/search/v1.html')).to be_nil
    expect(described_class.tool_meta('list_integrators')).to be_nil
  end

  it 'lists exactly five versioned MCP Apps resources by default with strict CSP when enabled' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_RESOURCE_DOMAINS').and_return(
      'https://www.avaliasolar.com.br,https://avalia-solar-assets.nyc3.cdn.digitaloceanspaces.com,http://insecure.local,*'
    )

    resources = described_class.list
    expect(resources.length).to eq(5)
    expect(resources.map { |r| r.fetch('uri') }).to contain_exactly(
      'ui://avalia-solar/search/v1.html',
      'ui://avalia-solar/profile/v1.html',
      'ui://avalia-solar/reputation/v1.html',
      'ui://avalia-solar/compare/v1.html',
      'ui://avalia-solar/categories/v1.html'
    )

    search = resources.find { |r| r['uri'] == 'ui://avalia-solar/search/v1.html' }
    expect(search['mimeType']).to eq('text/html;profile=mcp-app')
    expect(search.dig('_meta', 'ui', 'csp', 'connectDomains')).to eq([])
    expect(search.dig('_meta', 'ui', 'csp', 'resourceDomains')).to eq([
      'https://www.avaliasolar.com.br',
      'https://avalia-solar-assets.nyc3.cdn.digitaloceanspaces.com',
      'https://avalia-backups.nyc3.digitaloceanspaces.com',
      'https://avalia-backups.nyc3.cdn.digitaloceanspaces.com',
      'https://api.avaliasolar.com.br'
    ])
    expect(search.dig('_meta', 'openai/ui', 'availableDisplayModes')).to eq(%w[inline fullscreen])
  end

  it 'publica as superfícies v2 (spec-032) somente quando cada flag canary é ligada' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    v2_flags = described_class::CANARY_FLAGS - %w[
      MCP_UI_STOREFRONT_ENABLED
      MCP_UI_PRODUCTS_ENABLED
      MCP_UI_PRODUCT_DETAILS_ENABLED
      MCP_UI_PRODUCT_COMPARE_ENABLED
    ]
    v2_flags.each { |flag| allow(ENV).to receive(:[]).with(flag).and_return('true') }

    uris = described_class.list.map { |r| r.fetch('uri') }
    expect(uris.length).to eq(15)
    expect(uris).to include(
      'ui://avalia-solar/battlecard/v2.html',
      'ui://avalia-solar/market-radar/v2.html',
      'ui://avalia-solar/reputation-intelligence/v2.html',
      'ui://avalia-solar/company-copilot/v2.html',
      'ui://avalia-solar/company-operations/v2.html',
      'ui://avalia-solar/enterprise-analytics/v2.html',
      'ui://avalia-solar/enterprise-simulator/v2.html',
      'ui://avalia-solar/enterprise-review/v2.html',
      'ui://avalia-solar/public-commerce-match/v2.html',
      'ui://avalia-solar/public-quote-analyzer/v2.html'
    )
  end

  it 'reads compiled HTML strictly from allowlisted URIs and rejects path traversal' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')

    content = described_class.read('ui://avalia-solar/search/v1.html')
    expect(content).not_to be_nil
    expect(content['mimeType']).to eq('text/html;profile=mcp-app')
    expect(content['text']).to include('<!doctype html>').or include('<!DOCTYPE html>')

    expect(described_class.read('ui://avalia-solar/../../config/master.key')).to be_nil
    expect(described_class.read('file:///etc/passwd')).to be_nil
  end

  it 'respects granular surface flags when disabling a specific widget' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_COMPARE_ENABLED').and_return('false')

    search_meta = described_class.tool_meta('list_integrators')
    expect(search_meta).to include(
      'ui' => { 'resourceUri' => 'ui://avalia-solar/search/v1.html', 'visibility' => %w[model app] },
      'ui/resourceUri' => 'ui://avalia-solar/search/v1.html',
      'openai/outputTemplate' => 'ui://avalia-solar/search/v1.html',
      'openai/widgetAccessible' => true,
      'openai/widgetPrefersBorder' => true
    )
    expect(search_meta['openai/widgetDescription']).to be_present
    expect(described_class.tool_meta('compare_integrators')).to be_nil
    expect(described_class.read('ui://avalia-solar/compare/v1.html')).to be_nil
  end

  it 'publishes the profile v2 URI only when the 018A hero flag is enabled' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_BRAND_PROFILE_HERO_ENABLED').and_return('false')
    v1 = 'ui://avalia-solar/profile/v1.html'
    v2 = 'ui://avalia-solar/profile/v2.html'
    expect(described_class.tool_meta('show_integrator_profile').dig('ui', 'resourceUri')).to eq(v1)
    expect(described_class.read(v2)).to be_nil

    allow(ENV).to receive(:[]).with('MCP_BRAND_PROFILE_HERO_ENABLED').and_return('true')
    expect(described_class.tool_meta('show_integrator_profile').dig('ui', 'resourceUri')).to eq(v2)
    expect(described_class.list.map { |resource| resource['uri'] }).to include(v2)
    expect(described_class.read(v2).fetch('mimeType')).to eq('text/html;profile=mcp-app')
    expect(described_class.read(v1)).to be_present

    allow(ENV).to receive(:[]).with('MCP_UI_PROFILE_ENABLED').and_return('false')
    expect(described_class.read(v2)).to be_nil
    expect(described_class.tool_meta('show_integrator_profile')).to be_nil
  end

  it 'builds MCP UI server capabilities only when UI is enabled' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('false')
    expect(described_class.server_capabilities).to eq({ tools: {} })

    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    expect(described_class.server_capabilities).to eq(
      tools: {},
      resources: { listChanged: false },
      extensions: {
        'io.modelcontextprotocol/ui' => {
          mimeTypes: ['text/html;profile=mcp-app']
        }
      }
    )
  end

  it 'inclui o SPACES_CDN_HOST usado nas logos no resourceDomains' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_RESOURCE_DOMAINS').and_return('https://www.avaliasolar.com.br')
    allow(ENV).to receive(:[]).with('SPACES_CDN_HOST').and_return('cdn.avaliasolar.com.br')

    search = described_class.list.find { |r| r['uri'] == 'ui://avalia-solar/search/v1.html' }
    expect(search.dig('_meta', 'ui', 'csp', 'resourceDomains')).to include('https://cdn.avaliasolar.com.br')
  end

  it 'allows live logo origins on compare resources even with a legacy explicit allowlist' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_RESOURCE_DOMAINS').and_return('https://www.avaliasolar.com.br')

    resource = described_class.read('ui://avalia-solar/compare/v1.html')
    expect(resource.dig('_meta', 'ui', 'csp', 'resourceDomains')).to include(
      'https://avalia-backups.nyc3.digitaloceanspaces.com',
      'https://avalia-backups.nyc3.cdn.digitaloceanspaces.com'
    )
    expect(resource.dig('_meta', 'ui', 'csp', 'connectDomains')).to eq([])
  end

  it 'publishes the same restricted CSP for standard and legacy profile hosts' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    resource = described_class.read('ui://avalia-solar/profile/v1.html')
    standard = resource.dig('_meta', 'ui', 'csp')
    legacy = resource.dig('_meta', 'openai/widgetCSP')
    expect(legacy).to eq(
      'connect_domains' => [],
      'resource_domains' => standard.fetch('resourceDomains'),
      'frame_domains' => []
    )
    expect(legacy.fetch('resource_domains')).to include('https://avalia-backups.nyc3.digitaloceanspaces.com')
  end

  it 'publica superfícies de produtos (W2-W4) somente quando flags canary e públicas estão ligadas' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_PRODUCTS_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_PRODUCT_DETAILS_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_PRODUCT_COMPARE_ENABLED').and_return('true')

    uris = described_class.list.map { |r| r.fetch('uri') }
    expect(uris).to include(
      'ui://avalia-solar/products/v1.html',
      'ui://avalia-solar/product/v1.html',
      'ui://avalia-solar/product-compare/v1.html'
    )
    expect(uris.count('ui://avalia-solar/products/v1.html')).to eq(1)

    expect(described_class.tool_meta('search_products').dig('ui', 'resourceUri')).to eq('ui://avalia-solar/products/v1.html')
    expect(described_class.tool_meta('get_product_facets').dig('ui', 'resourceUri')).to eq('ui://avalia-solar/products/v1.html')
    expect(described_class.tool_meta('get_product_details').dig('ui', 'resourceUri')).to eq('ui://avalia-solar/product/v1.html')
    expect(described_class.tool_meta('compare_products').dig('ui', 'resourceUri')).to eq('ui://avalia-solar/product-compare/v1.html')

    allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('false')
    expect(described_class.public_read('ui://avalia-solar/products/v1.html')).to be_nil

    allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('true')
    expect(described_class.public_read('ui://avalia-solar/products/v1.html').fetch('mimeType')).to eq('text/html;profile=mcp-app')
  end

  it 'includes configured Spaces bucket origins in resourceDomains so company logos render in ChatGPT' do
    allow(ENV).to receive(:[]).with('MCP_UI_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('MCP_UI_RESOURCE_DOMAINS').and_return('https://www.avaliasolar.com.br')
    allow(ENV).to receive(:[]).with('SPACES_BUCKET').and_return('avalia-backups')
    allow(ENV).to receive(:[]).with('SPACES_REGION').and_return('nyc3')

    search = described_class.list.find { |r| r['uri'] == 'ui://avalia-solar/search/v1.html' }
    expect(search.dig('_meta', 'ui', 'csp', 'resourceDomains')).to include(
      'https://www.avaliasolar.com.br',
      'https://avalia-backups.nyc3.digitaloceanspaces.com',
      'https://avalia-backups.nyc3.cdn.digitaloceanspaces.com'
    )
  end
end
