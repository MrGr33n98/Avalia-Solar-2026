require 'rails_helper'

RSpec.describe 'Structured technical filters' do
  let!(:power) { SpecTemplate.create!(product_type: 'solar.test_structured', key: 'power_range_wp', label: 'Power', unit: 'Wp', value_type: 'range', filterable: true) }
  let!(:tech) { SpecTemplate.create!(product_type: 'solar.test_structured', key: 'cell_architectures', label: 'Technology', value_type: 'multienum', enum_values: %w[topcon hjt perc], filterable: true) }
  let!(:a) { create(:product, status: 'active') }
  let!(:b) { create(:product, status: 'active') }

  def assign(product, template, value)
    spec = ProductSpecification.new(product: product, spec_template: template, value_unit: template.unit)
    spec.assign_typed_value(value)
    spec.save!
  end

  it 'validates ordered bounds and allowed unique enum values' do
    expect { assign(a, power, { min: 475, max: 450 }) }.to raise_error(ArgumentError)
    expect { assign(a, tech, ['topcon', 'unknown']) }.to raise_error(ArgumentError)
    expect { assign(a, tech, ['topcon', 'topcon']) }.to raise_error(ArgumentError)
    assign(a, power, { min: '450.25', max: '475' })
    expect(a.product_specifications.find_by!(spec_template: power).value).to eq('min' => '450.25', 'max' => '475.0')
  end

  it 'applies inclusive range overlap and OR within multienum, AND across attributes' do
    skip 'PostgreSQL structured query' unless ActiveRecord::Base.connection.adapter_name == 'PostgreSQL'
    assign(a, power, { min: 450, max: 475 })
    assign(b, power, { min: 600, max: 650 })
    assign(a, tech, %w[topcon perc])
    assign(b, tech, %w[hjt])
    scope = Product.where(id: [a.id, b.id])
    filters = { 'power_range_wp' => { 'min' => 475, 'max' => 500 }, 'cell_architectures' => { 'in' => %w[topcon hjt] } }
    result = ProductSpecifications::FilterQuery.call(scope, family: 'solar.test_structured', filters: filters)
    expect(result.pluck(:id)).to eq([a.id])
    facets = ProductSpecifications::FacetQuery.call(scope, family: 'solar.test_structured', filters: filters)
    options = facets.find { |facet| facet[:key] == 'cell_architectures' }[:options]
    expect(options).to include({ value: 'topcon', count: 1 }, { value: 'hjt', count: 0 })
  end
end
