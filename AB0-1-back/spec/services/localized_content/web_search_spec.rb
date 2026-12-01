# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::WebSearch do
  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_WEB_SEARCH_ENABLED').and_return('true')
  end

  it 'matches published current category translations without altering original records' do
    category = create(:category, status: 'active', name: 'Inversores', description: 'Equipamento fotovoltaico')
    entry = LocalizedContent::Workflow.stage!(
      type: 'Category', id: category.id, field: 'name', locale: 'en',
      text: 'Solar inverters', expected_digest: LocalizedContent::Registry.digest(category.name)
    )
    expect(SearchService.new('inverters', locale: 'en').call[:categories]).not_to include(category)
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    expect(SearchService.new('inverters', locale: 'en').call[:categories]).to include(category)
    expect(SearchService.new('inverters', locale: 'es').call[:categories]).not_to include(category)
    expect(SearchService.new('inverters').call[:categories]).not_to include(category)
    category.update_column(:name, 'Inversores novos')
    expect(SearchService.new('inverters', locale: 'en').call[:categories]).not_to include(category)
  end

  it 'keeps wildcard queries literal for localized search and rejects unrecognized locales' do
    expect(described_class.pattern('a%b_', 'en')).to eq('%a\\%b\\_%')
    expect(described_class.additional_match('Company', 'fr')).to eq('')
  end
end
