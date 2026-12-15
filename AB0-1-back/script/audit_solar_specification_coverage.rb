# frozen_string_literal: true

# Read-only audit. Run through bin/rails runner with a read-only DB credential.
# Cohort is the active AS-PV-* SKU prefix, not a verified ingestion ledger.
require 'json'

Product.transaction do
  Product.connection.execute('SET TRANSACTION READ ONLY')
  Product.connection.execute("SET LOCAL statement_timeout = '60s'")
  cohort = Product.active_status.where('sku LIKE ?', 'AS-PV-%')
  templates = SpecTemplate.where(product_type: 'solar.painel').where.not(key: 'price').order(:key).to_a
  counts = templates.to_h { |template| [template.id, { key: template.key, reported: 0, verified: 0, conflicted: 0, revoked: 0, units_mismatch: 0 }] }
  product_count = 0
  empty_count = 0
  mixed_family_count = 0
  distribution = Hash.new(0)

  cohort.includes(product_specifications: [:spec_template, :product_specification_evidences]).find_each(batch_size: 200) do |product|
    product_count += 1
    specifications = product.product_specifications
    families = specifications.map { |spec| spec.spec_template.product_type }.uniq
    mixed_family_count += 1 unless families == ['solar.painel']
    reported = 0
    specifications.each do |spec|
      entry = counts[spec.spec_template_id]
      next unless entry && !spec.value.nil? && spec.value != ''
      reported += 1
      entry[:reported] += 1
      entry[:units_mismatch] += 1 if spec.spec_template.unit.present? && spec.value_unit != spec.spec_template.unit
      fingerprint = ProductSpecificationEvidence.fingerprint(spec)
      evidence = spec.product_specification_evidences.select { |record| record.value_fingerprint == fingerprint }
      if evidence.any? { |record| record.verification_status == 'revoked' || record.revoked_at.present? }
        entry[:revoked] += 1
      elsif evidence.any? { |record| record.verification_status == 'conflicted' }
        entry[:conflicted] += 1
      elsif evidence.any?(&:current_verified?)
        entry[:verified] += 1
      end
    end
    empty_count += 1 if reported.zero?
    distribution[reported] += 1
  end

  puts JSON.pretty_generate(
    cohort: 'active AS-PV-* SKU prefix; reconcile against ingestion ledger before asserting lot coverage',
    products: product_count,
    no_reported_solar_specs: empty_count,
    unresolved_or_mixed_family: mixed_family_count,
    reported_count_distribution: distribution.sort.to_h,
    templates: counts.values.map { |entry| entry.merge(missing: product_count - entry[:reported]) }
  )
  raise ActiveRecord::Rollback
end
