module ProductSpecifications
  class ComparisonEvidencePolicy
    POLICIES = {
      'potencia_wp' => %w[stc],
      'eficiencia_pct' => %w[stc],
      'tensao_vmp' => %w[stc],
      'corrente_imp' => %w[stc],
      'voc_v' => %w[stc],
      'isc_a' => %w[stc],
      'height_mm' => %w[manufacturer_dimensions],
      'width_mm' => %w[manufacturer_dimensions],
      'depth_mm' => %w[manufacturer_dimensions],
      'peso_kg' => %w[manufacturer_dimensions],
      'max_system_voltage_v' => %w[nameplate]
    }.freeze

    def self.call(template, specs)
      return false unless template.product_type == 'solar.painel' && template.numeric?
      allowed = POLICIES.fetch(template.key, [])
      return false if allowed.empty?

      per_spec_conditions = specs.map do |spec|
        evidence = spec.product_specification_evidences.select do |item|
          item.value_fingerprint == ProductSpecificationEvidence.fingerprint(spec)
        end
        return false if evidence.any? { |item| %w[conflicted revoked].include?(item.verification_status) || item.revoked_at.present? }
        evidence.select(&:current_verified?).map(&:measurement_condition).uniq & allowed
      end
      per_spec_conditions.reduce(allowed) { |common, conditions| common & conditions }.any?
    end
  end
end
