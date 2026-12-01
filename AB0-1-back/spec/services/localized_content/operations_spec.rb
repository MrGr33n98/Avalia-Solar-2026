# frozen_string_literal: true

require 'rails_helper'

RSpec.describe LocalizedContent::Operations do
  before { allow(ENV).to receive(:[]).and_call_original }

  def translation(record, field, text, status)
    entry = LocalizedContent::Workflow.stage!(
      type: record.class.name, id: record.id, field: field, locale: 'en',
      text: text, expected_digest: LocalizedContent::Registry.digest(record[field])
    )
    LocalizedContent::Workflow.publish!(entry, reviewer: 'spec') if %w[published revoked].include?(status)
    LocalizedContent::Workflow.revoke!(entry, reviewer: 'spec') if status == 'revoked'
    entry
  end

  it 'distinguishes current published, draft, revoked and stale fields without exposing text' do
    category = create(:category, status: 'active', name: 'Inversores', description: 'Potência 10 kW',
                      short_description: 'Energia solar', seo_title: 'Título solar', seo_description: 'Descrição solar')
    translation(category, 'name', 'Inverters', 'published')
    translation(category, 'description', 'Power 10 kW', 'published')
    translation(category, 'short_description', 'Solar energy', 'draft')
    translation(category, 'seo_title', 'Solar title', 'revoked')
    category.update_column(:description, 'Potência 12 kW')

    result = described_class.inventory(type: 'Category', locale: 'en', after_id: category.id - 1, limit: 1)
    expect(result[:counts]).to eq('published' => 1, 'draft' => 1, 'revoked' => 1, 'stale' => 1, 'missing' => 1)
    expect(result[:eligible_fields]).to eq(5)
    expect(result[:coverage_pct]).to eq(20.0)
    expect(result[:items].all? { |item| item.keys.sort == %i[entity_id field source_digest status] }).to be(true)
    expect(result.to_json).not_to include('Inverters', 'Potência', 'Solar energy')
    category.update_column(:status, 'inactive')
    expect(described_class.inventory(type: 'Category', locale: 'en', after_id: category.id - 1, limit: 1)[:items]).not_to include(a_hash_including(entity_id: category.id))
  end

  it 'uses bounded cursor pagination and rejects untrusted parameters' do
    first = create(:category, status: 'active')
    second = create(:category, status: 'active')
    page = described_class.inventory(type: 'Category', locale: 'es', after_id: first.id - 1, limit: 1)
    expect(page[:records_scanned]).to eq(1)
    expect(page[:next_after_id]).to eq(first.id)
    following = described_class.inventory(type: 'Category', locale: 'es', after_id: page[:next_after_id], limit: 1)
    expect(following[:items].map { |item| item[:entity_id] }.uniq).to eq([second.id])
    expect { described_class.inventory(type: 'User', locale: 'en') }.to raise_error(ArgumentError)
    expect { described_class.inventory(type: 'Category', locale: 'fr') }.to raise_error(ArgumentError)
    expect { described_class.inventory(type: 'Category', locale: 'en', limit: 101) }.to raise_error(ArgumentError)
    expect { described_class.inventory(type: 'Category', locale: 'en', after_id: -1) }.to raise_error(ArgumentError)
  end

  it 'reports disabled generation and invalid budget without invoking providers' do
    allow(ENV).to receive(:[]).with('LOCALIZED_CONTENT_GENERATION_ENABLED').and_return('false')
    allow(LocalizedContent::AttemptBudget).to receive(:limit).and_return(0)
    allow(LocalizedContent::CostBudget).to receive(:configuration!).and_raise(ArgumentError)
    result = described_class.readiness
    expect(result[:generation_budget_ready]).to be(false)
    expect(result[:blockers]).to include('generation_disabled', 'attempt_limit_unconfigured_or_exhausted', 'monetary_configuration_invalid')
    expect(result[:provider_billing_verified]).to be(false)
    expect(result[:production_release_verified]).to be(false)
  end

  it 'rejects apply for read-only operator commands' do
    %w[inventory readiness].each do |action|
      expect { LocalizedContent::OperatorCommand.call('action' => action, 'apply' => true) }.to raise_error(ArgumentError, 'Inspeção é somente leitura')
    end
    expect(LocalizedContent::OperatorCommand.call('action' => 'readiness')).to include(action: 'readiness', applied: false)
  end
end
