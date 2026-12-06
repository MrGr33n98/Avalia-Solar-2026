# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'US market Mission Control contracts' do
  it 'registers the reader and both typed operations at risk R3' do
    expect(MissionControl::ResourceReader::RESOURCES).to have_key('market_company_presences')
    %w[create update].each do |action|
      spec = MissionControl::TypedAdapters.spec("market_company_presence.#{action}")
      expect(spec).to include(model_name: 'MarketCompanyPresence', risk_tier: 'R3', handler: :auxiliary)
    end
  end

  it 'only permits drafts for creation' do
    input = { 'operation' => 'market_company_presence.create', 'business_name' => 'Example US Native',
              'state_code' => 'US-CA', 'city' => 'Los Angeles', 'evidence_url' => 'https://example.com/us' }
    expect(MissionControl::TypedAdapters.validate_input!(input)).to eq(input)
    expect do
      MissionControl::TypedAdapters.validate_input!(input.merge('status' => 'published'))
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
    expect do
      MissionControl::TypedAdapters.validate_input!(input.merge('state_code' => 'BR-SP'))
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
  end

  it 'validates native identity in preview without persisting it' do
    allow(Markets::UsDirectory).to receive(:enabled?).and_return(true)
    input = { 'operation' => 'market_company_presence.create', 'business_name' => 'Native Example Solar',
              'state_code' => 'US-CA', 'city' => 'Los Angeles', 'evidence_url' => 'https://example.com/us' }
    expect do
      expect(MissionControl::TypedAdapters.changes(nil, input)).not_to be_empty
    end.not_to change(MarketCompanyPresence, :count)
    expect do
      MissionControl::TypedAdapters.changes(nil, input.except('business_name'))
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
  end

  it 'blocks planning when the US directory flag is off' do
    allow(Markets::UsDirectory).to receive(:enabled?).and_return(false)
    input = { 'operation' => 'market_company_presence.create', 'company_id' => 1,
              'state_code' => 'US-CA', 'city' => 'Los Angeles', 'evidence_url' => 'https://example.com/us' }
    expect do
      MissionControl::TypedAdapters.changes(nil, input)
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
  end
end
