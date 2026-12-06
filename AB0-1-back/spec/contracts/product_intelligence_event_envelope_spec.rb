# frozen_string_literal: true

require 'spec_helper'
require 'json_schemer'

RSpec.describe 'Proposed Product Intelligence event envelope v1' do
  let(:schema_path) do
    File.expand_path('../support/contracts/product_intelligence/event-envelope.v1.proposed.schema.json', __dir__)
  end
  let(:fixture_path) do
    File.expand_path('../fixtures/product_intelligence/event-envelope.v1.synthetic.json', __dir__)
  end
  let(:schemer) { JSONSchemer.schema(JSON.parse(File.read(schema_path))) }
  let(:event) { JSON.parse(File.read(fixture_path)) }

  it 'accepts a synthetic event with no person identifier' do
    expect(schemer.valid?(event)).to be(true)
  end

  it 'rejects fields outside the proposed envelope' do
    expect(schemer.valid?(event.merge('user_identifier' => 'synthetic'))).to be(false)
  end

  it 'rejects duplicate product ids and more than four products' do
    expect(schemer.valid?(event.merge('product_ids' => [1, 1]))).to be(false)
    expect(schemer.valid?(event.merge('product_ids' => [1, 2, 3, 4, 5]))).to be(false)
  end

  it 'rejects unregistered names and malformed markets' do
    expect(schemer.valid?(event.merge('event_name' => 'product_compared_v2'))).to be(false)
    expect(schemer.valid?(event.merge('market' => 'br'))).to be(false)
  end
end
