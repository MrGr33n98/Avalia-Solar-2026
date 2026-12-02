# frozen_string_literal: true

require 'rails_helper'

RSpec.describe ProductSpecifications::UpsertService do
  let(:product) { create(:product, status: 'draft') }

  def create_template(key:, value_type:, product_type: 'solar.painel', required: false, enum_values: [])
    SpecTemplate.create!(
      product_type: product_type,
      key: key,
      label: key.humanize,
      value_type: value_type,
      enum_values: enum_values,
      required: required
    )
  end

  it 'preserves false for required boolean specifications' do
    template = create_template(key: 'bifacial', value_type: 'boolean', required: true)

    described_class.call(product: product, specs_payload: [{ 'key' => 'bifacial', 'value' => false }])

    expect(product.product_specifications.find_by!(spec_template: template).value).to be(false)
  end

  it 'preserves zero for required numeric specifications' do
    template = create_template(key: 'potencia_wp', value_type: 'integer', required: true)

    described_class.call(product: product, specs_payload: [{ key: 'potencia_wp', value: 0 }])

    expect(product.product_specifications.find_by!(spec_template: template).value).to eq(0)
  end

  it 'accepts numeric JSON values within the database scale' do
    template = create_template(key: 'resolucao', value_type: 'decimal')

    described_class.call(product: product, specs_payload: [{ key: 'resolucao', value: 0.000001 }])

    expect(product.product_specifications.find_by!(spec_template: template).value_number).to eq(0.000001)
  end

  it 'keeps null as unknown for optional specifications' do
    template = create_template(key: 'peso_kg', value_type: 'decimal')

    described_class.call(product: product, specs_payload: [{ key: 'peso_kg', value: nil }])

    expect(product.product_specifications.find_by!(spec_template: template).value).to be_nil
  end

  it 'rejects malformed decimal values and rolls back the whole batch' do
    create_template(key: 'eficiencia_pct', value_type: 'decimal')
    create_template(key: 'peso_kg', value_type: 'decimal')

    expect do
      described_class.call(
        product: product,
        specs_payload: [
          { key: 'eficiencia_pct', value: '21.4' },
          { key: 'peso_kg', value: '12.5oops' }
        ]
      )
    end.to raise_error(ArgumentError, /decimal/i)

    expect(product.product_specifications).to be_empty
  end

  it 'rejects unknown template keys instead of silently skipping them' do
    expect do
      described_class.call(product: product, specs_payload: [{ key: 'private_cost', value: 40 }])
    end.to raise_error(ArgumentError, /desconhecida/i)
  end

  it 'rejects permissive boolean casts and fractional integer values' do
    create_template(key: 'bifacial', value_type: 'boolean')
    create_template(key: 'potencia_wp', value_type: 'integer')

    expect do
      described_class.call(product: product, specs_payload: [{ key: 'bifacial', value: 'yes' }])
    end.to raise_error(ArgumentError, /booleano/i)

    expect do
      described_class.call(product: product, specs_payload: [{ key: 'potencia_wp', value: '5.2' }])
    end.to raise_error(ArgumentError, /inteiro/i)
    expect(product.product_specifications).to be_empty
  end

  it 'requires product type when a template key is ambiguous' do
    create_template(key: 'potencia_kw', value_type: 'decimal', product_type: 'solar.inversor')
    wallbox_template = create_template(key: 'potencia_kw', value_type: 'decimal', product_type: 'ev.wallbox')

    expect do
      described_class.call(product: product, specs_payload: [{ key: 'potencia_kw', value: '7.4' }])
    end.to raise_error(ArgumentError, /ambígua/i)

    described_class.call(
      product: product,
      specs_payload: [{ key: 'potencia_kw', product_type: 'ev.wallbox', value: '7.4' }]
    )

    expect(product.product_specifications.find_by!(spec_template: wallbox_template).value_number).to eq(7.4)
  end
end
