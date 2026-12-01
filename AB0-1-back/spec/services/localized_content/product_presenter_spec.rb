# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::ProductPresenter do
  before { allow(ENV).to receive(:[]).and_call_original }

  let(:product) do
    instance_double(Product, id: 42, active_status?: true,
                    as_json: { 'name' => 'Modelo X', 'description' => 'Potência 10 kW', 'sku' => 'X42' })
  end

  it 'preserva o contrato quando a flag está desligada' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PRODUCT_API_ENABLED').and_return(nil)
    expect(LocalizedContent::Reader).not_to receive(:overlays)
    expect(described_class.call([product], locale: 'en', include_specs: true).first).to eq(product.as_json)
  end

  it 'aplica apenas conteúdo revisado e identifica campos em fallback' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_PRODUCT_API_ENABLED').and_return('true')
    allow(LocalizedContent::Reader).to receive(:overlays).with([product], 'en')
                                                       .and_return(42 => { 'description' => 'Power 10 kW' })
    allow(LocalizedContent::Registry).to receive(:source).with(product, anything).and_return('')
    allow(LocalizedContent::Registry).to receive(:source).with(product, 'seo_title').and_return('Título')
    item = described_class.call([product], locale: 'en', include_specs: true).first
    expect(item.values_at('name', 'sku', 'description')).to eq(['Modelo X', 'X42', 'Power 10 kW'])
    expect(item.fetch('translation').fetch('fallback_fields')).to eq(['seo_title'])
  end
end
