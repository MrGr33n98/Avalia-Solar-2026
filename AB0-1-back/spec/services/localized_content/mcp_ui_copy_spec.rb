# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::Public::UiCopy do
  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with('MCP_PUBLIC_LOCALIZATION_ENABLED').and_return('true')
  end

  it 'sends only one locale and preserves original data' do
    payload = { data: { id: 42 } }
    result = described_class.attach(payload, 'zh-CN')
    expect(result.dig(:data, :ui_copy, :labels, 'Simulador')).to eq('计算器')
    expect(result.dig(:data, :id)).to eq(42)
    expect(payload[:data]).not_to have_key(:ui_copy)
    expect(described_class.attach(payload, nil)).to eq(payload)
    expect(described_class.attach(payload, 'pt-BR')).to eq(payload)
  end

  it 'does not exceed the public output budget' do
    payload = { data: { large: 'x' * 64_000 } }
    expect(described_class.attach(payload, 'en')).to eq(payload)
  end
end
