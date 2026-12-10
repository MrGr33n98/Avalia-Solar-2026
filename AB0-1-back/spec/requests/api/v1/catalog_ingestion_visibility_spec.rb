require 'rails_helper'

# T17/T24: drafts e arquivados criados pela ingestão não vazam em listagem, detalhe, sitemap ou MCP.
RSpec.describe 'Visibilidade de produtos da ingestão de catálogo', type: :request do
  let(:actor) { create(:admin_user) }
  let(:brand) { create(:brand) }
  let(:category) { create(:category) }

  before do
    SpecTemplate.find_or_create_by!(product_type: 'solar.painel', key: 'ingestion_visibility_power') do |t|
      t.assign_attributes(label: 'Potência', value_type: 'integer', unit: 'Wp')
    end
    Rails.cache.delete('sitemap_products_p1_50')
  end

  def ingest(sku, name)
    SolarPanelIngestion::PersistProduct.call(actor: actor, item: {
      schema_version: '1.1', source: { system: 'catalog_dataset', source_id: sku },
      identity: { sku: sku, reported_entity: 'Marca', model: name }, product_type: 'solar.painel', name: name,
      brand_id: brand.id, category_id: category.id, fingerprint_sha256: 'a' * 64,
      specifications: { ingestion_visibility_power: 450 }
    })
  end

  let!(:draft) { ingest('AS-PV-VIS-1', 'Painel Ingestao Rascunho') }
  let!(:archived) { ingest('AS-PV-VIS-2', 'Painel Ingestao Arquivado').tap { |p| p.update!(status: 'archived') } }

  it 'não aparece na listagem pública nem no detalhe' do
    get '/api/v1/products', params: { per_page: 100 }
    expect(response).to have_http_status(:ok)
    ids = JSON.parse(response.body).fetch('data').map { |p| p['id'] }
    expect(ids).not_to include(draft.id, archived.id)

    [draft, archived].each do |product|
      get "/api/v1/products/#{product.id}"
      expect(response).to have_http_status(:not_found)
    end
  end

  it 'não aparece no sitemap de produtos' do
    get '/api/v1/sitemaps/products', params: { per_page: 50 }
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).fetch('data').map { |p| p['id'] }).not_to include(draft.id, archived.id)
  end

  it 'não é recuperável pela busca MCP' do
    result = Mcp::SearchProductsService.new(arguments: { query: 'Painel Ingestao' }).call
    expect(result[:products]).to eq([])
    expect(result[:count]).to eq(0)
  end
end
