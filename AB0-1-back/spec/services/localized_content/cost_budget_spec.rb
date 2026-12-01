# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::CostBudget do
  let(:day) { Time.current.utc.to_date }
  let(:key) do
    { type: 'Category', id: 42, field: 'description', locale: 'en',
      source_digest: LocalizedContent::Registry.digest('Texto') }
  end

  before do
    allow(ENV).to receive(:fetch).and_call_original
    { 'LOCALIZED_CONTENT_DAILY_USD_MICROS' => '2000',
      'LOCALIZED_CONTENT_MONTHLY_USD_MICROS' => '3000',
      'LOCALIZED_CONTENT_ATTEMPT_USD_MICROS' => '1000',
      'LOCALIZED_CONTENT_DAILY_ATTEMPT_LIMIT' => '100' }.each do |name, value|
      allow(ENV).to receive(:fetch).with(name, '0').and_return(value)
    end
  end

  it 'reserves before provider access and retains failed reservations' do
    attempt = LocalizedContent::AttemptBudget.reserve!(**key)
    expect(attempt.reserved_usd_micros).to eq(1000)
    described_class.observe!(attempt, { success: false, model: 'fallback', token_count: 0 })
    expect(attempt.reload.outcome).to eq('failed')
    LocalizedContent::AttemptBudget.reserve!(**key.merge(id: 43))
    expect do
      LocalizedContent::AttemptBudget.reserve!(**key.merge(id: 44))
    end.to raise_error(ArgumentError, 'Limite diário monetário atingido')
    expect(LocalizedContentAttempt.sum(:reserved_usd_micros)).to eq(2000)
  end

  it 'blocks an unpriced month and missing configuration' do
    LocalizedContentAttempt.create!(attempted_on: day, entity_type: 'Category', entity_id: 1,
                                    field: 'description', locale: 'en', source_digest: 'a' * 64)
    expect { described_class.reserve_amount!(day) }.to raise_error(ArgumentError, 'Há tentativas do mês sem reserva monetária')
    allow(ENV).to receive(:fetch).with('LOCALIZED_CONTENT_ATTEMPT_USD_MICROS', '0').and_return('0')
    expect { described_class.configuration! }.to raise_error(ArgumentError)
  end

  it 'checks the monthly ceiling independently' do
    LocalizedContentAttempt.create!(attempted_on: day, entity_type: 'Category', entity_id: 1,
                                    field: 'description', locale: 'en', source_digest: 'a' * 64,
                                    reserved_usd_micros: 3000)
    allow(ENV).to receive(:fetch).with('LOCALIZED_CONTENT_DAILY_USD_MICROS', '0').and_return('3000')
    expect { described_class.reserve_amount!(day) }.to raise_error(ArgumentError, 'Limite diário monetário atingido')
    # On a synthetic date with room today but a filled monthly allowance.
    date = day.beginning_of_month.prev_month + 1
    LocalizedContentAttempt.create!(attempted_on: date - 1, entity_type: 'Category', entity_id: 2,
                                    field: 'description', locale: 'en', source_digest: 'b' * 64,
                                    reserved_usd_micros: 3000)
    expect { described_class.reserve_amount!(date) }.to raise_error(ArgumentError, 'Limite mensal monetário atingido')
  end
end
