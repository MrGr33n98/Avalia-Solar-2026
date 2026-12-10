module SpecTemplates
  # Additive only. Do not change scalar template types or infer variants from a family range.
  class SolarPanelStructuredSeed
    DEFINITIONS = [
      { key: 'power_range_wp', label: 'Faixa de potência', value_type: 'range', unit: 'Wp' },
      { key: 'efficiency_range_pct', label: 'Faixa de eficiência', value_type: 'range', unit: '%' },
      { key: 'cell_architectures', label: 'Arquitetura de células', value_type: 'multienum', enum_values: %w[topcon hjt perc back_contact] },
      { key: 'substrate_type', label: 'Substrato', value_type: 'enum', enum_values: %w[n_type p_type] },
      { key: 'form_factors', label: 'Formato construtivo', value_type: 'multienum', enum_values: %w[flexible bipv] },
      { key: 'cell_material', label: 'Tipo de célula', value_type: 'enum', enum_values: %w[monocrystalline polycrystalline thin_film] },
      { key: 'operating_temperature_c', label: 'Temperatura operacional', value_type: 'range', unit: '°C' },
      { key: 'power_tolerance_pct', label: 'Tolerância de potência', value_type: 'range', unit: '%' },
      { key: 'power_warranty_milestones', label: 'Garantia de potência', value_type: 'json' },
      { key: 'pmax_temp_coefficient_pct', label: 'Coeficiente térmico Pmax', value_type: 'decimal', unit: '%/°C' },
      { key: 'voc_temp_coefficient_pct', label: 'Coeficiente térmico Voc', value_type: 'decimal', unit: '%/°C' },
      { key: 'isc_temp_coefficient_pct', label: 'Coeficiente térmico Isc', value_type: 'decimal', unit: '%/°C' },
      { key: 'bifacial', label: 'Bifacial', value_type: 'boolean' },
      { key: 'max_system_voltage_v', label: 'Tensão máxima do sistema', value_type: 'decimal', unit: 'V' },
      { key: 'height_mm', label: 'Altura', value_type: 'decimal', unit: 'mm' },
      { key: 'width_mm', label: 'Largura', value_type: 'decimal', unit: 'mm' },
      { key: 'depth_mm', label: 'Espessura', value_type: 'decimal', unit: 'mm' }
    ].freeze

    def self.call(dry_run: true)
      result = { existing: [], missing: [], created: [], conflicts: [] }
      SpecTemplate.transaction do
        DEFINITIONS.each do |definition|
          key = definition.fetch(:key)
          template = SpecTemplate.find_by(product_type: 'solar.painel', key: key)
          if template
            compatible = template.value_type == definition[:value_type] && template.unit == definition[:unit] &&
              Array(template.enum_values).sort == Array(definition[:enum_values]).sort
            result[compatible ? :existing : :conflicts] << key
            next
          end
          result[:missing] << key
          next if dry_run

          SpecTemplate.create!({
            product_type: 'solar.painel', filterable: definition[:value_type] != 'json',
            comparable: true, required: false, sortable: false, seo_weight: 0
          }.merge(definition))
          result[:created] << key
        end
        raise ActiveRecord::Rollback if !dry_run && result[:conflicts].any?
      end
      result[:created].clear if !dry_run && result[:conflicts].any?
      result
    end
  end
end
