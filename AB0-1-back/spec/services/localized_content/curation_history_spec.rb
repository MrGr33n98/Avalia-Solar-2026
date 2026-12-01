# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::OperatorCommand do
  let(:category) { create(:category, status: 'active', name: 'Inversores', description: 'Potência 10 kW') }
  let(:operator) { { 'operator' => 'curator', 'reason' => 'Revisão manual do catálogo' } }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_CLI_WRITE_ENABLED').and_return('true')
  end

  it 'imports and revises with confirmed plans, preserving a persistent history' do
    payload = { 'action' => 'import', 'type' => 'Category', 'entity_id' => category.id,
                'field' => 'description', 'locale' => 'en', 'text' => 'Power 10 kW',
                'source_digest' => LocalizedContent::Registry.digest(category.description) }.merge(operator)
    plan = described_class.call(payload)
    expect(LocalizedContentEvent.count).to eq(0)
    entry = described_class.call(payload.merge('apply' => true, 'plan_digest' => plan[:plan_digest]))
    expect(entry[:status]).to eq('draft')
    expect { described_class.call(payload) }.to raise_error(ArgumentError, 'Tradução já existe; use revisão')

    revision = { 'action' => 'revise', 'entry_id' => entry[:id], 'text' => 'Rated power 10 kW' }.merge(operator)
    plan = described_class.call(revision)
    expect { described_class.call(revision.merge('apply' => true, 'plan_digest' => 'wrong')) }.to raise_error(ArgumentError)
    revised = described_class.call(revision.merge('apply' => true, 'plan_digest' => plan[:plan_digest]))
    expect(revised[:status]).to eq('draft')
    published = described_class.call(operator.merge('action' => 'publish', 'entry_id' => entry[:id],
                                                  'apply' => true, 'text_digest' => revised[:text_digest]))
    expect(published[:status]).to eq('published')
    events = LocalizedContentEvent.where(localized_content_entry_id: entry[:id]).order(:id)
    expect(events.pluck(:action)).to eq(%w[stage revise publish])
    expect(events.second.before_text_digest).to eq(entry[:text_digest])
    expect(events.second.after_text_digest).to eq(revised[:text_digest])
    expect(events.last.reason).to eq(operator['reason'])
    expect { events.last.update!(reason: 'changed') }.to raise_error(ActiveRecord::ReadOnlyRecord)
  end
end
