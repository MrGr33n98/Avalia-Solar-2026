require 'rails_helper'

RSpec.describe SpecTemplates::SolarFilterExpansion do
  it 'defaults to a read-only inventory' do
    expect { described_class.call }.not_to change(SpecTemplate, :count)
  end

  it 'creates missing definitions without overwriting existing templates' do
    existing = SpecTemplate.create!(product_type: 'solar.painel', key: 'bifacial',
                                    label: 'Custom label', value_type: 'boolean', seo_weight: 0)
    result = described_class.call(dry_run: false)
    expect(result[:created]).not_to be_empty
    expect(existing.reload.label).to eq('Custom label')
    expect { described_class.call(dry_run: false) }.not_to change(SpecTemplate, :count)
  end
end
