require 'rails_helper'

RSpec.describe ProductSpecifications::SolarPanelNormalizer do
  let(:record) do
    {
      'id' => 'fixture-1', 'modelo' => 'Synthetic 450–475', 'fabricante' => 'Reported supplier',
      'potencia' => '450 ~ 475 Wp', 'eficiencia' => '22.53 ~ 23.18 %',
      'tecnologia' => 'Bifacial, TOPCon, N-type',
      'preco_wp' => '€0.0905 / Wp',
      'especificacoes_tecnicas' => {
        'Type' => 'Monocrystalline', 'Operating Temperature Range' => '-40 - +85 °C',
        'Temperature Coefficient of Pmax' => '-0.29 %/°C', 'Panel Dimension (H/W/D)' => '1800x1134x30 mm',
        'Power Warranty' => '15 Years of 90 %, 30 Years of 87.4 %'
      }
    }
  end

  it 'preserves ranges, technology axes, signed values and milestones without claiming identity or publication rights' do
    result = described_class.call(record)
    expect(result[:publication_status]).to eq('review_required')
    expect(result[:identity][:reported_company_name]).to eq('Reported supplier')
    expect(result[:price_reference_raw]).to eq('€0.0905 / Wp')
    expect(result[:specifications]).to include(
      'power_range_wp' => { min: '450.0', max: '475.0' },
      'operating_temperature_c' => { min: '-40.0', max: '85.0' },
      'pmax_temp_coefficient_pct' => '-0.29',
      'cell_architectures' => ['topcon'], 'substrate_type' => 'n_type',
      'bifacial' => true, 'cell_material' => 'monocrystalline', 'height_mm' => '1800.0',
      'power_warranty_milestones' => [{ year: 15, retained_power_pct: '90.0' }, { year: 30, retained_power_pct: '87.4' }]
    )
    expect(result[:raw]).to eq(record)
  end

  it 'flags malformed numeric table keys and inverted ranges' do
    record['potencia'] = '475 ~ 450 Wp'
    record['especificacoes_tecnicas']['440 Wp'] = '33 V'
    result = described_class.call(record)
    expect(result[:issues]).to include('numeric_specification_key', 'invalid:power_range_wp')
    expect(result[:specifications]).not_to have_key('power_range_wp')
  end

  it 'previews duplicate records deterministically without publishing' do
    batch = ProductSpecifications::SolarPanelBatchPreview.call([record, record.deep_dup])
    expect(batch[:ready_to_publish]).to eq(0)
    expect(batch[:review_required]).to eq(2)
    expect(batch[:items].map { |item| item[:issues] }).to all(include('duplicate_record'))
    expect(ProductSpecifications::SolarPanelBatchPreview.call([record, record])[:source_manifest_sha256]).to eq(batch[:source_manifest_sha256])
  end
end
