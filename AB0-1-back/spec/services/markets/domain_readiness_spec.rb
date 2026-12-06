# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Markets::DomainReadiness do
  it 'rejects credentials, paths and internal BR origins' do
    %w[http://example.com https://user@example.com https://example.com/path https://crm.avaliasolar.com.br https://example.com:8443].each do |origin|
      expect(described_class.validated_origin(origin)).to be_nil
    end
    expect(described_class.validated_origin('https://www.avaliasolar.com')).to eq('https://www.avaliasolar.com')
  end

  it 'does not claim external verification or enable commercial capabilities' do
    result = described_class.call
    expect(result[:verification]).to eq(dns: 'not_checked', tls: 'not_checked', frontend: 'not_checked')
    expect(result[:execution_enabled]).to be(false)
    expect(result[:markets].last).to include(code: 'US', paid_ads: false, billing: false, seo_indexing: false)
  end
end
