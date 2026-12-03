# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Mcp::SearchProductsService do
  def search(arguments = nil, user: nil, **keyword_arguments)
    arguments ||= keyword_arguments
    described_class.new(arguments: arguments, user: user, tool_name: 'search_products').call
  end

  it 'returns active matches with the additive versioned contract and legacy products key' do
    active = create(:product, name: 'Módulo Solar 500', status: 'active')
    create(:product, name: 'Módulo Solar rascunho', status: 'draft')

    result = search(query: 'solar')

    expect(result[:schema_version]).to eq(1)
    expect(result[:items].map { |item| item[:id] }).to eq([active.id])
    expect(result[:products]).to eq(result[:items])
    expect(result[:count]).to eq(1)
    expect(result[:next_cursor]).to be_nil
    expect(result[:has_more]).to be(false)
    expect(result[:pagination_limited]).to be(false)
    expect(result[:applied_filters]).to eq('query' => 'solar', 'category_id' => nil)
    expect(result[:source_refs]).to eq([])
    expect(result[:limitations]).to be_present
    expect(result[:data_as_of]).to be_present
  end

  it 'defaults to 20 results and accepts the maximum page size of 50' do
    51.times do |index|
      create(:product, name: "Painel Solar #{index}", status: 'active')
    end

    default_page = search(query: 'solar')
    maximum_page = search(query: 'solar', limit: 50)

    expect(default_page[:count]).to eq(20)
    expect(default_page[:next_cursor]).to be_present
    expect(maximum_page[:count]).to eq(50)
    expect(maximum_page[:next_cursor]).to be_present
  end

  it 'reports when the shared cursor prevents another page' do
    create_list(:product, 2, name: 'Painel Solar', status: 'active')
    allow(Mcp::Public::Cursor).to receive(:encode).and_return(nil)

    result = search(query: 'solar', limit: 1)

    expect(result[:has_more]).to be(true)
    expect(result[:next_cursor]).to be_nil
    expect(result[:pagination_limited]).to be(true)
    expect(result[:limitations]).to include(include('janela máxima'))
  end

  it 'uses signed cursors bound to the query, page size and agent' do
    products = 3.times.map do |index|
      create(:product, name: "Inversor Solar #{index}", status: 'active')
    end
    common = { query: 'solar', limit: 2, _agent_id: 'agent-a' }

    first_page = search(common)
    second_page = search(common.merge(cursor: first_page.fetch(:next_cursor)))

    expect(first_page.fetch(:items).length).to eq(2)
    expect(second_page.fetch(:items).length).to eq(1)
    expect((first_page[:items] + second_page[:items]).map { |item| item[:id] }).to match_array(products.map(&:id))

    expect do
      search(common.merge(query: 'panel', cursor: first_page.fetch(:next_cursor)))
    end.to raise_error(Mcp::Error) { |error| expect(error.code).to eq('invalid_params') }

    expect do
      search(common.merge(limit: 1, cursor: first_page.fetch(:next_cursor)))
    end.to raise_error(Mcp::Error) { |error| expect(error.code).to eq('invalid_params') }

    expect do
      search(common.merge(_agent_id: 'agent-b', cursor: first_page.fetch(:next_cursor)))
    end.to raise_error(Mcp::Error) { |error| expect(error.code).to eq('invalid_params') }
  end

  it 'filters by an active category and rejects inactive or unknown categories' do
    category = create(:category, name: 'Painéis solares', status: 'active')
    product = create(:product, name: 'Painel Solar', status: 'active')
    product.categories << category
    other_product = create(:product, name: 'Painel Solar sem categoria', status: 'active')

    result = search(query: 'solar', category_id: category.id)
    expect(result[:items].map { |item| item[:id] }).to eq([product.id])
    expect(result[:applied_filters]['category_id']).to eq(category.id)
    expect(result[:items].map { |item| item[:id] }).not_to include(other_product.id)

    expect do
      search(query: 'solar', category_id: -1)
    end.to raise_error(Mcp::Error)
  end

  it 'rejects oversized queries, invalid limits, and unsupported filters' do
    expect { search(query: 'x' * 201) }.to raise_error(Mcp::Error)
    expect { search(query: 'solar', limit: 0) }.to raise_error(Mcp::Error)
    expect { search(query: 'solar', limit: 51) }.to raise_error(Mcp::Error)
    expect { search(query: 'solar', limit: 1.5) }.to raise_error(Mcp::Error)
    expect { search(query: 'solar', market: 'BR') }.to raise_error(Mcp::Error)
    expect { search(query: 'solar', filters: { potencia: 500 }) }.to raise_error(Mcp::Error)
  end
end
