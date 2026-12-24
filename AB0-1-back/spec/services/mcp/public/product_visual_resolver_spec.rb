# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::ProductVisualResolver do
  let(:company) { create(:company, status: :active, verified: true, name: 'SolarMax Brasil') }
  let(:brand) { Brand.create!(name: 'SolarBrand', slug: 'solarbrand', status: 'active') }
  let(:panel_category) { create(:category, name: 'Painéis Solares', seo_url: 'paineis-solares', status: 'active') }
  let(:inverter_category) { create(:category, name: 'Inversores', seo_url: 'inversores', status: 'active') }

  let!(:tmpl_bifacial) do
    SpecTemplate.create!(
      product_type: 'solar.painel', key: 'bifacial', label: 'Bifacial',
      value_type: 'boolean', filterable: false, comparable: false
    )
  end
  let!(:tmpl_cell) do
    SpecTemplate.create!(
      product_type: 'solar.painel', key: 'cell_material', label: 'Material',
      value_type: 'string', filterable: false, comparable: false
    )
  end
  let!(:tmpl_construction) do
    SpecTemplate.create!(
      product_type: 'solar.painel', key: 'construction', label: 'Construção',
      value_type: 'string', filterable: false, comparable: false
    )
  end
  let!(:tmpl_tech) do
    SpecTemplate.create!(
      product_type: 'solar.painel', key: 'technology', label: 'Tecnologia',
      value_type: 'string', filterable: false, comparable: false
    )
  end
  let!(:tmpl_power_inv) do
    SpecTemplate.create!(
      product_type: 'solar.inversor', key: 'potencia_nominal_kw', label: 'Potência',
      value_type: 'decimal', unit: 'kW', filterable: true, comparable: true
    )
  end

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

  it 'retorna foto oficial quando URL HTTPS é permitida e não pertence a templates' do
    official = 'https://avalia-backups.nyc3.digitaloceanspaces.com/products/zk-inverter/zk-fd600.png'
    product = create(
      :product, name: 'ZK FD600', sku: 'ZK-600', image_url: official,
      status: 'active', company: company, brand: brand
    )

    res = described_class.resolve(product)
    expect(res[:image_url]).to eq(official)
    expect(res[:visual]).to include(
      kind: 'official',
      src: official,
      is_illustrative: false,
      template_key: nil,
      image_status: 'official'
    )
  end

  it 'mantém identity.image_url nil e resolve todos os 8 templates ilustrativos via banco e regras' do
    described_class.templates.each_key do |key|
      product = create(
        :product,
        name: "Módulo #{key}",
        sku: "SKU-#{key}",
        image_url: "/product-templates/solar-panel/#{key}.webp",
        status: 'active',
        company: company,
        brand: brand
      )
      product.categories << panel_category

      res = described_class.resolve(product, family_key: 'solar.painel')
      expect(res[:image_url]).to be_nil
      expect(res[:visual]).to include(
        kind: 'illustrative',
        src: "https://www.avaliasolar.com.br/product-templates/solar-panel/#{key}.webp",
        is_illustrative: true,
        label: 'Imagem ilustrativa',
        template_key: key,
        reason: 'db_illustrative_template',
        image_status: 'illustrative_template'
      )
    end
  end

  it 'aplica precedência e recusa inferência por arquitetura ou conflito em imagem nula ou bloqueada' do
    mono_bifacial = create(
      :product, name: 'Módulo 585W Flexível Bifacial', sku: 'MOD-FLEX',
      image_url: nil, status: 'active', company: company, brand: brand
    )
    ProductSpecification.create!(product: mono_bifacial, spec_template: tmpl_cell, value_string: 'monocrystalline')
    ProductSpecification.create!(product: mono_bifacial, spec_template: tmpl_bifacial, value_boolean: true)

    res_flex = described_class.resolve(mono_bifacial.reload)
    expect(res_flex[:image_url]).to be_nil
    expect(res_flex.dig(:visual, :template_key)).to eq('flexible')
    expect(res_flex.dig(:visual, :image_status)).to eq('missing_in_db')

    topcon = create(
      :product, name: 'Módulo 610W N-Type', sku: 'MOD-TOP',
      image_url: 'https://blocked.example.com/p.png', status: 'active', company: company, brand: brand
    )
    ProductSpecification.create!(product: topcon, spec_template: tmpl_tech, value_string: 'TOPCon N-Type')

    res_top = described_class.resolve(topcon.reload)
    expect(res_top[:image_url]).to be_nil
    expect(res_top.dig(:visual, :template_key)).to eq('generic')
    expect(res_top.dig(:visual, :reason)).to eq('fallback:architecture_or_substrate_only')
    expect(res_top.dig(:visual, :image_status)).to eq('blocked_origin')

    conflict = create(
      :product, name: 'Módulo Misto', sku: 'MOD-MIX',
      image_url: 'http://invalid.local/a.png', status: 'active', company: company, brand: brand
    )
    ProductSpecification.create!(
      product: conflict, spec_template: tmpl_cell, value_string: 'monocrystalline polycrystalline'
    )

    res_conflict = described_class.resolve(conflict.reload)
    expect(res_conflict[:image_url]).to be_nil
    expect(res_conflict.dig(:visual, :template_key)).to eq('generic')
    expect(res_conflict.dig(:visual, :reason)).to eq('fallback:conflicting_cell_material')
    expect(res_conflict.dig(:visual, :image_status)).to eq('invalid_url')

    full_black = create(
      :product, name: 'Módulo Residencial', sku: 'MOD-FB',
      image_url: nil, status: 'active', company: company, brand: brand
    )
    ProductSpecification.create!(product: full_black, spec_template: tmpl_construction, value_string: 'full black')
    expect(described_class.resolve(full_black.reload).dig(:visual, :template_key)).to eq('full-black')
  end

  it 'não exibe imagem de painel para família desconhecida ou inversor sem foto oficial' do
    inverter = create(
      :product, name: 'Inversor 5kW', sku: 'INV-5K',
      image_url: nil, status: 'active', company: company, brand: brand
    )
    inverter.categories << inverter_category
    ProductSpecification.create!(
      product: inverter, spec_template: tmpl_power_inv, value_number: 5.0, value_unit: 'kW'
    )

    res = described_class.resolve(inverter.reload)
    expect(res[:image_url]).to be_nil
    expect(res[:visual]).to include(
      kind: 'none', src: nil, is_illustrative: false, template_key: nil, image_status: 'missing_in_db'
    )

    unknown = create(
      :product, name: 'Equipamento Sem Família', sku: 'UNK-1',
      image_url: nil, status: 'active', company: company, brand: brand
    )
    res_unknown = described_class.resolve(unknown)
    expect(res_unknown[:image_url]).to be_nil
    expect(res_unknown.dig(:visual, :kind)).to eq('none')
  end
end
