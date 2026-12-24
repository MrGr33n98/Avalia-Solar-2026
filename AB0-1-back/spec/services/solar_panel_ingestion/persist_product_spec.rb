require 'rails_helper'

RSpec.describe SolarPanelIngestion::PersistProduct do
  let(:actor) { create(:admin_user) }
  let(:brand) { create(:brand) }
  let(:category) { create(:category) }
  let!(:template) do
    SpecTemplate.create!(product_type: 'solar.painel', key: 'ingestion_test_power', label: 'Potência',
                         value_type: 'integer', unit: 'Wp')
  end
  let(:item) do
    { schema_version: '1.1', source: { system: 'catalog_dataset', source_id: 'T1' },
      identity: { sku: 'AS-PV-TEST-1', reported_entity: 'Marca', model: 'Modelo' }, product_type: 'solar.painel',
      name: 'Painel de teste', brand_id: brand.id, category_id: category.id, fingerprint_sha256: 'a' * 64,
      specifications: { ingestion_test_power: 450 }, seo_title: 'Painel de teste',
      policy: { status: 'active', price: '10', featured: true } }
  end

  it 'persiste produto e especificação como rascunho sem preço, ignorando a política do payload' do
    product = described_class.call(actor: actor, item: item)
    expect(product.reload).to have_attributes(status: 'draft', price: nil, price_mode: 'hidden', featured: false,
                                              brand_id: brand.id)
    expect(product.categories).to include(category)
    expect(product.product_specifications.find_by!(spec_template: template).value).to eq(450)
  end

  it 'reverte o produto quando a especificação é inválida' do
    item[:specifications] = { ingestion_test_power: 'inválido' }
    expect { described_class.call(actor: actor, item: item) }.to raise_error(ArgumentError)
    expect(Product.exists?(sku: 'AS-PV-TEST-1')).to be(false)
  end

  it 'rejeita usuários sem autorização antes de gravar' do
    expect { described_class.call(actor: nil, item: item) }.to raise_error(Pundit::NotAuthorizedError)
    expect(Product.exists?(sku: 'AS-PV-TEST-1')).to be(false)
  end

  it 'exige marca ativa e categoria exata (sem fallback)' do
    brand.update!(status: 'disabled')
    expect { described_class.call(actor: actor, item: item) }
      .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('BRAND_NOT_APPROVED') }
    brand.update!(status: 'active')
    item[:category_id] = 0
    expect { described_class.call(actor: actor, item: item) }
      .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('CATEGORY_NOT_FOUND') }
    expect(Product.exists?(sku: 'AS-PV-TEST-1')).to be(false)
  end

  it 'rejeita contrato de outra versão' do
    item[:schema_version] = '1.0'
    expect { described_class.call(actor: actor, item: item) }
      .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('CONTRACT_INVALID') }
  end
end
