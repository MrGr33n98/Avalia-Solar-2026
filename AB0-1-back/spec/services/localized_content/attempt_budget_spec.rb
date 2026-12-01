# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::AttemptBudget do
  before { allow(ENV).to receive(:fetch).and_call_original }

  it 'é desligado por padrão' do
    allow(ENV).to receive(:fetch).with('LOCALIZED_CONTENT_DAILY_ATTEMPT_LIMIT', '0').and_return('0')
    expect(described_class.limit).to eq(0)
  end

  it 'limita o volume a cem tentativas por dia e rejeita configurações inválidas' do
    allow(ENV).to receive(:fetch).with('LOCALIZED_CONTENT_DAILY_ATTEMPT_LIMIT', '0').and_return('500')
    expect(described_class.limit).to eq(100)
    allow(ENV).to receive(:fetch).with('LOCALIZED_CONTENT_DAILY_ATTEMPT_LIMIT', '0').and_return('invalid')
    expect(described_class.limit).to eq(0)
  end
end
