# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::TranslationMemory do
  let(:source) { 'Potência nominal 10 kW' }
  let(:original) { create(:category, status: 'active', name: 'Categoria original', description: source) }
  let(:target) { create(:category, status: 'active', name: 'Categoria destino', description: source) }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_MEMORY_ENABLED').and_return('true')
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_GENERATION_ENABLED').and_return('true')
  end

  def publish_source(record, text)
    entry = LocalizedContent::Workflow.stage!(
      type: 'Category', id: record.id, field: 'description', locale: 'en',
      text: text, expected_digest: LocalizedContent::Registry.digest(source)
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec')
    entry
  end

  def find_memory
    described_class.find(type: 'Category', id: target.id, field: 'description', locale: 'en', source: source)
  end

  it 'reuses an exact current approved match as a new draft without provider calls' do
    approved = publish_source(original, 'Rated power 10 kW')
    expect(Chat::LlmGateway).not_to receive(:call)
    expect(LocalizedContent::AttemptBudget).not_to receive(:reserve!)
    entry = LocalizedContent::Generator.call(type: 'Category', id: target.id, field: 'description', locale: 'en')
    expect(entry.status).to eq('draft')
    expect(entry.translated_text).to eq('Rated power 10 kW')
    expect(entry.provider).to eq("memory:#{approved.id}")
    expect(LocalizedContent::Reader.overlays([target], 'en')).to eq({})
  end

  it 'rejects outdated sources and disabled reuse' do
    publish_source(original, 'Rated power 10 kW')
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_MEMORY_ENABLED').and_return(nil)
    expect(find_memory).to be_nil
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_MEMORY_ENABLED').and_return('true')
    original.update_column(:description, 'Potência nominal 12 kW')
    expect(find_memory).to be_nil
  end

  it 'does not choose between conflicting approved translations' do
    publish_source(original, 'Rated power 10 kW')
    other = create(:category, status: 'active', name: 'Categoria alternativa', description: source)
    publish_source(other, 'Nominal power 10 kW')
    expect(find_memory).to be_nil
  end
end
