# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::ProductService do
  let(:company) { create(:company, status: :active, verified: true, name: 'SolarMax Brasil') }
  let(:inactive_company) { create(:company, status: :inactive, name: 'Inativa Solar') }
  let(:brand) { Brand.create!(name: 'ZK Inverter', slug: 'zk-inverter', status: 'active') }
  let(:category) { create(:category, name: 'Inversores', seo_url: 'inversores', status: 'active') }
  let!(:tmpl_power) do
    SpecTemplate.create!(
      product_type: 'solar.painel',
      key: 'potencia_wp',
      label: 'Potência Nominal',
      value_type: 'integer',
      unit: 'Wp',
      filterable: true,
      comparable: true,
      seo_weight: 10
    )
  end

  let!(:active_product) do
    p = create(:product, name: 'Painel ZN 585W', sku: 'ZN-585', price: 999.0, status: 'active', company: company, brand: brand)
    p.categories << category
    spec = ProductSpecification.create!(product: p, spec_template: tmpl_power, value_number: 585, value_unit: 'Wp')
    spec.product_specification_evidences.create!(
      source_url: 'https://example.com/zn-585.pdf',
      source_locator: 'p.1',
      document_revision: 'v1',
      rights_reference: 'manufacturer-datasheet',
      raw_value: '585',
      value_fingerprint: ProductSpecificationEvidence.fingerprint(spec),
      measurement_condition: 'stc',
      verification_status: 'source_reported',
      observed_at: Time.current
    )
    p
  end

  let!(:second_product) do
    p = create(:product, name: 'Painel ZN 550W', sku: 'ZN-550', price: 890.0, status: 'active', company: company, brand: brand)
    p.categories << category
    ProductSpecification.create!(product: p, spec_template: tmpl_power, value_number: 550, value_unit: 'Wp')
    p
  end

  let!(:draft_product) { create(:product, name: 'Painel Rascunho', sku: 'DRAFT-1', status: 'draft', company: company, brand: brand) }
  let!(:inactive_owner_product) { create(:product, name: 'Painel Empresa Inativa', sku: 'INACT-1', status: 'active', company: inactive_company, brand: brand) }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('true')
  end

  describe 'PublicToolRegistry gating' do
    it 'exposes the four product tools only when MCP_PUBLIC_PRODUCTS_ENABLED=true' do
      allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('false')
      Mcp::PublicToolRegistry::PRODUCT_PUBLIC_NAMES.each do |name|
        expect(Mcp::PublicToolRegistry.names).not_to include(name)
        expect(Mcp::PublicToolRegistry.find(name)).to be_nil
      end

      allow(ENV).to receive(:[]).with(Mcp::PublicToolRegistry::PRODUCTS_FLAG).and_return('true')
      expect(Mcp::PublicToolRegistry.names).to include(*Mcp::PublicToolRegistry::PRODUCT_PUBLIC_NAMES)
    end
  end

  describe 'search_products' do
    it 'returns only active products from active companies and supports cursor pagination' do
      skip 'PostgreSQL unaccent' unless ActiveRecord::Base.connection.adapter_name == 'PostgreSQL'

      payload = Mcp::Public::Executor.call(
        name: 'search_products',
        arguments: { 'query' => 'Painel', 'limit' => 1 },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'search_products', payload: payload)

      expect(validated.dig('data', 'products').size).to eq(1)
      expect(validated.dig('data', 'total_count')).to eq(2)
      expect(validated.dig('data', 'next_cursor')).to be_present

      names = validated.dig('data', 'products').map { |item| item.dig('identity', 'name') }
      expect(names).not_to include('Painel Rascunho', 'Painel Empresa Inativa')
    end
  end

  describe 'get_product_details' do
    it 'separates brand, manufacturer, declared supplier without inferring offers, and hides drafts' do
      payload = Mcp::Public::Executor.call(
        name: 'get_product_details',
        arguments: { 'product_id' => active_product.id },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'get_product_details', payload: payload)
      product = validated.dig('data', 'product')

      expect(product.dig('identity', 'brand', 'slug')).to eq('zk-inverter')
      expect(product.dig('identity', 'manufacturer')).to be_nil
      expect(product.dig('commercial_offer', 'availability')).to eq('unknown')
      expect(product.dig('commercial_offer', 'price')).to be_nil
      expect(product.dig('declared_suppliers').first).to include(
        'company_id' => company.id,
        'relationship_type' => 'catalog_owner',
        'declaration_only' => true,
        'availability' => 'unknown',
        'offers' => []
      )
      expect(product['specifications'].first).to include(
        'key' => 'potencia_wp',
        'verification_status' => 'source_reported',
        'comparison_eligible' => false,
        'ranking_eligible' => false
      )

      expect do
        Mcp::Public::Executor.call(
          name: 'get_product_details',
          arguments: { 'product_id' => draft_product.id },
          principal: 'reader-01'
        )
      end.to raise_error(Mcp::Public::ProductService::NotFound)
    end

    it 'resolves active product details by canonical Seo::ProductPath slug' do
      canonical_slug = Seo::ProductPath.slug(active_product.id, active_product.name)
      payload = Mcp::Public::Executor.call(
        name: 'get_product_details',
        arguments: { 'slug' => canonical_slug },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'get_product_details', payload: payload)

      expect(validated.dig('data', 'product', 'identity', 'id')).to eq(active_product.id)
      expect(validated.dig('data', 'product', 'identity', 'slug')).to eq(canonical_slug)
      expect(validated.dig('data', 'product', 'identity', 'detail_url')).to end_with("/products/#{canonical_slug}")
    end

    it 'retorna visual ilustrativo sem foto oficial fake e preserva brand.logo_url permitido' do
      previous_domains = ENV.fetch('MCP_UI_RESOURCE_DOMAINS', nil)
      ENV['MCP_UI_RESOURCE_DOMAINS'] = [
        'https://www.avaliasolar.com.br',
        'https://api.avaliasolar.com.br',
        'https://avalia-backups.nyc3.digitaloceanspaces.com'
      ].join(',')

      active_product.update!(image_url: '/product-templates/solar-panel/bifacial.webp')
      logo = 'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/brand-logo.png'
      allow_any_instance_of(Brand).to receive(:logo_url).and_return(logo)

      payload = Mcp::Public::Executor.call(
        name: 'get_product_details',
        arguments: { 'product_id' => active_product.id },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'get_product_details', payload: payload)
      identity = validated.dig('data', 'product', 'identity')

      expect(identity['image_url']).to be_nil
      expect(validated.dig('data', 'product', 'image_urls')).to eq([])
      expect(identity['visual']).to include(
        'kind' => 'illustrative',
        'src' => 'https://www.avaliasolar.com.br/product-templates/solar-panel/bifacial.webp',
        'is_illustrative' => true,
        'template_key' => 'bifacial'
      )
      expect(identity.dig('brand', 'logo_url')).to eq(logo)
    ensure
      ENV['MCP_UI_RESOURCE_DOMAINS'] = previous_domains
    end
  end

  describe 'compare_products' do
    it 'renders source_reported specs descriptively while preserving strict conclusive comparison policy' do
      payload = Mcp::Public::Executor.call(
        name: 'compare_products',
        arguments: { 'product_ids' => [active_product.id, second_product.id] },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'compare_products', payload: payload)
      data = validated.fetch('data')

      expect(data['conclusive_comparison_allowed']).to be(false)
      expect(data['descriptive_display_allowed']).to be(true)
      expect(data['conclusive_rows']).to be_empty
      expect(data['descriptive_rows'].size).to eq(1)
      expect(data['non_comparable']).to include(hash_including('key' => 'potencia_wp', 'reason' => 'conditions_unverified'))
      expect(Mcp::Ui::TextSummaryFormatter.call(name: 'compare_products', payload: validated)).to include('estritamente descritiva')
    end
  end

  describe 'get_product_facets' do
    it 'returns active families, categories, brands, and technical facets' do
      payload = Mcp::Public::Executor.call(
        name: 'get_product_facets',
        arguments: { 'product_type' => 'solar.painel' },
        principal: 'reader-01'
      )
      validated = Mcp::Public::OutputValidator.validate!(name: 'get_product_facets', payload: payload)
      data = validated.fetch('data')

      expect(data['families']).to include(hash_including('product_type' => 'solar.painel', 'filterable_specs_count' => 1))
      expect(data['facets']).to include(hash_including('key' => 'potencia_wp', 'options' => { 'min' => 550, 'max' => 585 }))
    end
  end
end
