# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Sales::ApiKey do
  let(:company) { create(:company) }
  let(:seller) { create(:user, company: company, role: :company) }
  let(:admin) { create(:user, company: company, role: :admin) }

  it 'recusa escopo fora da lista' do
    expect { described_class.issue!(user: seller, name: 'x', scopes: %w[tudo]) }
      .to raise_error(described_class::InvalidScopes)
  end

  it 'não deixa usuário comum emitir escopo de admin' do
    expect { described_class.issue!(user: seller, name: 'x', scopes: %w[mcp:admin]) }
      .to raise_error(described_class::InvalidScopes)
  end

  it 'permite escopo de admin para admin' do
    key, = described_class.issue!(user: admin, name: 'x', scopes: %w[mcp:admin])
    expect(key.scopes).to eq(%w[mcp:admin])
  end

  it 'usa só leitura quando nenhum escopo é pedido e expira em 90 dias' do
    key, = described_class.issue!(user: seller, name: 'x')
    expect(key.scopes).to eq(%w[mcp:read])
    expect(key.expires_at).to be_within(1.minute).of(90.days.from_now)
  end

  it 'não autentica chave expirada' do
    key, raw = described_class.issue!(user: seller, name: 'x')
    key.update!(expires_at: 1.minute.ago)
    expect(described_class.authenticate(raw)).to be_nil
  end

  it 'não autentica chave revogada' do
    key, raw = described_class.issue!(user: seller, name: 'x')
    key.update!(revoked_at: Time.current)
    expect(described_class.authenticate(raw)).to be_nil
  end

  it 'libera só o nível de acesso do escopo' do
    key, = described_class.issue!(user: seller, name: 'x', scopes: %w[mcp:read])
    expect(key.allows_access?(:public)).to be(true)
    expect(key.allows_access?(:company)).to be(false)
    expect(key.allows_access?(:admin)).to be(false)
  end
end
