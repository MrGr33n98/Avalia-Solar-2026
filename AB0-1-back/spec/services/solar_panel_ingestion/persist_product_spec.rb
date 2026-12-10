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
    { sku: 'AS-PV-TEST-1', name: 'Painel de teste', brand_id: brand.id, category_id: category.id,
      specifications: { ingestion_test_power: 450 }, seo_title: 'Painel de teste' }
  end

  it 'persiste produto e especificação como rascunho sem preço' do
    product = described_class.call(actor: actor, item: item)
    expect(product.reload).to have_attributes(status: 'draft', price: nil, price_mode: 'hidden', brand_id: brand.id)
    expect(product.categories).to include(category)
    expect(product.product_specifications.find_by!(spec_template: template).value).to eq(450)
  end

  it 'reverte o produto quando a especificação é inválida' do
    item[:specifications] = { ingestion_test_power: 'inválido' }
    expect { described_class.call(actor: actor, item: item) }.to raise_error(ArgumentError)
    expect(Product.exists?(sku: item[:sku])).to be(false)
  end

  it 'rejeita usuários sem autorização antes de gravar' do
    expect { described_class.call(actor: nil, item: item) }.to raise_error(Pundit::NotAuthorizedError)
    expect(Product.exists?(sku: item[:sku])).to be(false)
  end
end
