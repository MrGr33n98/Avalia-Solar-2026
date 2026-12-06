# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Markets::UsDirectory do
  it 'includes 50 states and DC, without Brazilian codes' do
    expect(described_class.states.size).to eq(51)
    expect(described_class.state_code('US-CA')).to eq('CA')
    expect(described_class.state_code('BR-SC')).to be_nil
    expect(described_class.state_code('US-XX')).to be_nil
  end

  it 'keeps commercial and SEO capabilities closed' do
    expect(described_class.configuration[:capabilities]).to include(paid_ads: false, billing: false, seo_indexing: false)
  end
end
