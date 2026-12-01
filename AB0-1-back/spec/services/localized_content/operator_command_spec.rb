# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::OperatorCommand do
  let(:category) { create(:category, status: 'active', name: 'Inversores', description: 'Potência 10 kW') }
  let(:entry) do
    LocalizedContent::Workflow.stage!(
      type: 'Category', id: category.id, field: 'description', locale: 'en',
      text: 'Power 10 kW', expected_digest: LocalizedContent::Registry.digest(category.description)
    )
  end

  before { allow(ENV).to receive(:[]).and_call_original }

  it 'does not publish on dry run and blocks writes by default' do
    payload = { 'action' => 'publish', 'entry_id' => entry.id }
    expect(described_class.call(payload)).to include(applied: false, status: 'draft')
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_CLI_WRITE_ENABLED').and_return(nil)
    expect { described_class.call(payload.merge('apply' => true)) }.to raise_error(ArgumentError, 'Escrita CLI desativada')
    expect(entry.reload.status).to eq('draft')
  end

  it 'requires a matching digest and explicit operator and reason' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_CLI_WRITE_ENABLED').and_return('true')
    payload = { 'action' => 'publish', 'entry_id' => entry.id, 'apply' => true,
                'operator' => 'curator', 'reason' => 'Revisão manual concluída', 'text_digest' => 'incorrect' }
    expect { described_class.call(payload) }.to raise_error(ArgumentError, 'Texto alterado desde a revisão')
    digest = LocalizedContent::Registry.digest(entry.translated_text)
    expect(described_class.call(payload.merge('text_digest' => digest))).to include(status: 'published', applied: true)
    expect(entry.reload.reviewed_by).to eq('cli:curator')
    expect(described_class.call(payload.merge('action' => 'revoke', 'text_digest' => digest))).to include(status: 'revoked')
  end
end
