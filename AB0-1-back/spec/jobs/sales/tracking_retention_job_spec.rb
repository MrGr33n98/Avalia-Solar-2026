# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Sales::TrackingRetentionJob, type: :job do
  def event_at(time, session_id: 'sess-1')
    Sales::TrackingEvent.create!(session_id: session_id, event_name: 'page_view', occurred_at: time)
  end

  it 'roda na fila de manutenção' do
    expect(described_class.new.queue_name).to eq('maintenance')
  end

  it 'apaga só eventos mais antigos que a janela de retenção' do
    old_event = event_at(14.months.ago)
    recent_event = event_at(2.months.ago)

    deleted = described_class.perform_now

    expect(deleted).to eq(1)
    expect(Sales::TrackingEvent.exists?(old_event.id)).to be(false)
    expect(Sales::TrackingEvent.exists?(recent_event.id)).to be(true)
  end

  it 'apaga em lotes até esgotar os eventos antigos' do
    3.times { |i| event_at(20.months.ago, session_id: "sess-#{i}") }

    expect(described_class.perform_now(batch_size: 2)).to eq(3)
    expect(Sales::TrackingEvent.count).to eq(0)
  end

  it 'respeita a janela informada e ignora valores inválidos' do
    event_at(4.months.ago)

    expect(described_class.perform_now(retention_months: 3)).to eq(1)

    event_at(4.months.ago)
    expect(described_class.perform_now(retention_months: 0)).to eq(0)
  end
end
