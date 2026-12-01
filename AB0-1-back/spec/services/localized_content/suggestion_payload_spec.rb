# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::SuggestionPayload do
  it 'returns only public suggestion fields and current published translations' do
    category = create(:category, status: 'active', name: 'Inversores', description: 'Equipamento solar')
    entry = LocalizedContent::Workflow.stage!(
      type: 'Category', id: category.id, field: 'name', locale: 'en',
      text: 'Inverters', expected_digest: LocalizedContent::Registry.digest(category.name)
    )
    results = { categories: [category] }
    expect(described_class.build(results, 'en')[:categories].first['name']).to eq('Inversores')
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    row = described_class.build(results, 'en')[:categories].first
    expect(row['name']).to eq('Inverters')
    expect(row.dig('translation', 'translated_fields')).to eq(['name'])
    expect(row.keys - %w[id name seo_url short_description description translation]).to eq([])
    category.update_column(:name, 'Inversores novos')
    expect(described_class.build(results, 'en')[:categories].first['name']).to eq('Inversores novos')
  end

  it 'finds reviewed translations in autocomplete and excludes inactive categories' do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_WEB_SEARCH_ENABLED').and_return('true')
    category = create(:category, status: 'active', name: 'Inversores', description: 'Equipamento solar')
    entry = LocalizedContent::Workflow.stage!(
      type: 'Category', id: category.id, field: 'name', locale: 'en',
      text: 'Inverters', expected_digest: LocalizedContent::Registry.digest(category.name)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    expect(Search::SuggestionService.new(q: 'inverters', locale: 'en').call[:categories]).to include(category)
    without_unaccent = Search::SuggestionService.new(q: 'inverters', locale: 'en')
    allow(without_unaccent).to receive(:unaccent_enabled?).and_return(false)
    expect(without_unaccent.call[:categories]).to include(category)
    category.update_column(:status, 'inactive')
    expect(Search::SuggestionService.new(q: 'inverters', locale: 'en').call[:categories]).not_to include(category)
  end
  it 'does not retry a failed PostgreSQL suggestion query as an OpenSearch fallback' do
    service = Search::SuggestionService.new(q: 'inverters')
    allow(service).to receive(:search_enabled?).and_return(false)
    expect(service).to receive(:sql_search_companies).once.and_raise(ActiveRecord::StatementInvalid, 'invalid query')
    expect { service.call }.to raise_error(ActiveRecord::StatementInvalid, 'invalid query')
  end
end
