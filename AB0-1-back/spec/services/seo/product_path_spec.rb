require 'rails_helper'

RSpec.describe Seo::ProductPath do
  # Mesmos vetores do Jest (AB0-1-front/lib/__tests__/product-slug-parity.test.ts): a URL publicada no
  # sitemap/MCP precisa ser idêntica à canônica da página.
  vectors = [
    [1, 'Painel Solar Rich Solar Mega 100', '/products/1-painel-solar-rich-solar-mega-100'],
    [2, 'Painel Solar Luxen Solar Energy 565-585W_ND_30mm_M10R 565 Wp',
     '/products/2-painel-solar-luxen-solar-energy-565-585w-nd-30mm-m10r-565-wp'],
    [3, 'Módulo Ação² ß Fotovoltaico', '/products/3-modulo-acao-fotovoltaico'],
    [4, '  --Huasun Himalaya（Composite 38.4kg）--  ', '/products/4-huasun-himalaya-composite-38-4kg'],
    [5, '', '/products/5-5'],
    [6, '***', '/products/6-']
  ]

  vectors.each do |id, name, path|
    it "gera #{path}" do
      expect(described_class.path(id, name)).to eq(path)
    end
  end

  it 'mantém os vetores em sincronia com o fixture do frontend' do
    fixture = Rails.root.join('../AB0-1-front/lib/__fixtures__/product-slug-vectors.json')
    skip 'fixture do frontend indisponível neste ambiente' unless fixture.exist?

    expected = JSON.parse(fixture.read).map { |v| [v['id'], v['name'], v['path']] }
    expect(vectors).to eq(expected)
  end
end
