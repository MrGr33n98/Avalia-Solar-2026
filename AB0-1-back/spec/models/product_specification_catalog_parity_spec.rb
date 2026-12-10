require 'rails_helper'

# Paridade com tools/avalia-cli (catalog_spec_validation.validate_value): ambos consomem as mesmas fixtures.
RSpec.describe ProductSpecification, 'paridade com o validador do catálogo' do
  fixtures = Rails.root.join('spec/fixtures/files/catalog')
  cases = JSON.parse(fixtures.join('spec_value_cases.json').read).fetch('cases')

  def rails_accepts?(template_attrs, value)
    template = SpecTemplate.new(product_type: 'solar.painel', key: 'parity_key', label: 'Paridade',
                                value_type: template_attrs['value_type'], unit: template_attrs['unit'],
                                enum_values: template_attrs['enum_values'], required: template_attrs['required'])
    specification = described_class.new(spec_template: template)
    specification.assign_typed_value(value)
    specification.send(:value_presence_for_required)
    specification.send(:structured_value_is_valid)
    specification.errors.empty?
  rescue ArgumentError
    false
  end

  cases.each do |example|
    it "#{example['name']}: #{example['accepted'] ? 'aceita' : 'rejeita'}" do
      expect(rails_accepts?(example['template'], example['value'])).to eq(example['accepted'])
    end
  end

  describe 'contrato dos seeds de solar.painel' do
    contract = JSON.parse(fixtures.join('solar_panel_seed_contract.json').read)

    def normalize(definition)
      definition = definition.stringify_keys
      { 'key' => definition['key'], 'label' => definition['label'], 'value_type' => definition['value_type'],
        'unit' => definition['unit'], 'enum_values' => definition['enum_values'],
        'required' => definition['required'] == true }
    end

    it 'espelha SpecTemplates::EnterpriseSeedService' do
      actual = SpecTemplates::EnterpriseSeedService::TEMPLATE_SETS.fetch('solar.painel').map { |item| normalize(item) }
      expect(actual).to eq(contract.fetch('enterprise_seed'))
    end

    it 'espelha SpecTemplates::SolarPanelStructuredSeed' do
      actual = SpecTemplates::SolarPanelStructuredSeed::DEFINITIONS.map { |item| normalize(item) }
      expect(actual).to eq(contract.fetch('structured_seed'))
    end
  end
end

RSpec.describe SolarPanelIngestion::TemplateDigest, 'paridade com catalog_contract.template_schema_digest' do
  it 'produz o mesmo digest que o Python para o contrato de seeds' do
    fixtures = Rails.root.join('spec/fixtures/files/catalog')
    contract = JSON.parse(fixtures.join('solar_panel_seed_contract.json').read)
    expected = JSON.parse(fixtures.join('template_digest.json').read)
    SpecTemplate.where(product_type: 'solar.painel').delete_all
    (contract['enterprise_seed'] + contract['structured_seed']).each do |definition|
      SpecTemplate.create!(definition.slice('key', 'label', 'value_type', 'unit', 'required')
                                     .merge(product_type: 'solar.painel', enum_values: definition['enum_values'] || []))
    end
    expect(SpecTemplate.where(product_type: 'solar.painel').count).to eq(expected['template_count'])
    expect(described_class.current).to eq(expected['seed_contract_digest'])
  end
end
