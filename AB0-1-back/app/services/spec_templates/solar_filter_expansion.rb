module SpecTemplates
  # Explicit, additive operation; never invoked automatically by deployment.
  class SolarFilterExpansion
    DEFINITIONS = {
      'solar.painel' => [
        ['bifacial', 'Bifacial', 'boolean'],
        ['cell_count', 'Número de células', 'integer'],
        ['voc_v', 'Tensão de circuito aberto', 'decimal', 'V'],
        ['isc_a', 'Corrente de curto-circuito', 'decimal', 'A'],
        ['max_system_voltage_v', 'Tensão máxima do sistema', 'decimal', 'V'],
        ['height_mm', 'Altura', 'decimal', 'mm'],
        ['width_mm', 'Largura', 'decimal', 'mm'],
        ['depth_mm', 'Espessura', 'decimal', 'mm'],
        ['bifaciality_pct', 'Bifacialidade', 'decimal', '%'],
        ['front_load_pa', 'Carga frontal', 'integer', 'Pa'],
        ['rear_load_pa', 'Carga traseira', 'integer', 'Pa'],
        ['annual_degradation_pct', 'Degradação anual', 'decimal', '%']
      ],
      'solar.inversor' => [
        ['max_dc_power_kw', 'Potência CC máxima', 'decimal', 'kW'],
        ['max_dc_voltage_v', 'Tensão CC máxima', 'decimal', 'V'],
        ['startup_voltage_v', 'Tensão de partida', 'decimal', 'V'],
        ['strings_per_mppt', 'Strings por MPPT', 'integer'],
        ['max_mppt_current_a', 'Corrente máxima por MPPT', 'decimal', 'A'],
        ['nominal_ac_voltage_v', 'Tensão CA nominal', 'decimal', 'V'],
        ['euro_efficiency_pct', 'Eficiência europeia', 'decimal', '%'],
        ['afci', 'Proteção AFCI', 'boolean'],
        ['backup_output', 'Saída de backup', 'boolean'],
        ['backup_power_kw', 'Potência de backup', 'decimal', 'kW'],
        ['parallel_operation', 'Operação em paralelo', 'boolean'],
        ['max_altitude_m', 'Altitude máxima', 'integer', 'm']
      ],
      'solar.bateria' => [
        ['usable_capacity_kwh', 'Capacidade útil', 'decimal', 'kWh'],
        ['capacity_ah', 'Capacidade', 'decimal', 'Ah'],
        ['cycle_test_dod_pct', 'DoD no ensaio de ciclos', 'decimal', '%'],
        ['cycle_test_temperature_c', 'Temperatura do ensaio', 'decimal', '°C'],
        ['peak_power_kw', 'Potência de pico', 'decimal', 'kW'],
        ['peak_power_duration_s', 'Duração do pico', 'decimal', 's'],
        ['max_charge_current_a', 'Corrente máxima de carga', 'decimal', 'A'],
        ['max_discharge_current_a', 'Corrente máxima de descarga', 'decimal', 'A'],
        ['roundtrip_efficiency_pct', 'Eficiência de ciclo completo', 'decimal', '%'],
        ['bms_integrated', 'BMS integrado', 'boolean'],
        ['max_parallel_units', 'Unidades em paralelo', 'integer'],
        ['max_system_capacity_kwh', 'Capacidade máxima do sistema', 'decimal', 'kWh'],
        ['height_mm', 'Altura', 'decimal', 'mm'],
        ['width_mm', 'Largura', 'decimal', 'mm'],
        ['depth_mm', 'Profundidade', 'decimal', 'mm']
      ]
    }.freeze

    def self.call(dry_run: true)
      result = { existing: [], missing: [], created: [] }
      SpecTemplate.transaction do
        DEFINITIONS.each do |family, definitions|
          definitions.each do |key, label, type, unit|
            identity = { product_type: family, key: key }
            if SpecTemplate.exists?(identity)
              result[:existing] << identity
              next
            end
            result[:missing] << identity
            next if dry_run

            SpecTemplate.create!(identity.merge(label: label, value_type: type, unit: unit,
                                                filterable: true, comparable: true, required: false,
                                                sortable: false, seo_weight: 0, enum_values: []))
            result[:created] << identity
          end
        end
      end
      result
    end
  end
end
