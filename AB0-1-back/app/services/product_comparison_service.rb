class ProductComparisonService
  MIN_PRODUCTS = 2
  MAX_PRODUCTS = 4

  def self.call(raw_ids)
    new(raw_ids).call
  end

  def initialize(raw_ids)
    @raw_ids = raw_ids
  end

  def call
    ids = parse_ids
    return failure(:bad_request, 'Informe de dois a quatro IDs distintos e positivos.') unless ids

    products = load_products(ids)
    return failure(:not_found, 'Um ou mais produtos não foram encontrados.') unless products.size == ids.size

    ordered_products = ids.map { |id| products.fetch(id) }
    rows = comparison_rows(ordered_products)
    success(ordered_products, rows, presentation_rows(ordered_products))
  end

  private

  def parse_ids
    raw_ids = Array(@raw_ids)
    return unless raw_ids.size.between?(MIN_PRODUCTS, MAX_PRODUCTS)

    ids = raw_ids.map { |raw_id| positive_integer_id(raw_id) }
    return if ids.any?(&:nil?) || ids.uniq.size != ids.size

    ids
  end

  def positive_integer_id(raw_id)
    return unless raw_id.is_a?(Integer) || (raw_id.is_a?(String) && /\A[0-9]{1,16}\z/.match?(raw_id))
    id = raw_id.to_i
    id if id.positive? && id <= 9_007_199_254_740_991
  rescue ArgumentError, TypeError
    nil
  end

  def load_products(ids)
    active = Product.active_status
    active.where(company_id: nil).or(active.where(company_id: Company.active_status.select(:id)))
           .includes(product_specifications: [:spec_template, :product_specification_evidences], categories: [], company: [], brand: { logo_attachment: :blob }, images_attachments: :blob)
           .where(id: ids)
           .index_by(&:id)
  end

  def comparison_rows(products)
    template_ids = products.flat_map do |product|
      product.product_specifications.map(&:spec_template_id)
    end.uniq
    templates = SpecTemplate.comparable.where(id: template_ids).order(:product_type, :key)
    rows = templates.map { |template| comparison_row(template, products) }

    {
      comparisons: rows.select { |row| row[:reason].nil? }.map { |row| row.except(:reason) },
      non_comparable: rows.reject { |row| row[:reason].nil? }
    }
  end

  # Family comes from assigned canonical templates, never from titles or marketing categories.
  # Keep legacy comparison arrays stable. Additional descriptive rows are explicitly non-comparable.
  def presentation_rows(products)
    families = products.to_h do |product|
      [product.id, product.product_specifications.map { |spec| spec.spec_template.product_type }.uniq]
    end
    known = families.values.flatten.uniq
    mode = if families.values.any?(&:empty?) || families.values.any? { |types| types.size != 1 }
             'unresolved'
           elsif known.size == 1
             'homogeneous'
           else
             'heterogeneous'
           end
    templates = SpecTemplate.where(product_type: known).where.not(key: 'price').order(:product_type, :key)
    rows = templates.map do |template|
      row = comparison_row(template, products)
      row[:family] = template.product_type
      row[:reason] ||= 'conditions_unverified' unless template.comparable? && mode == 'homogeneous'
      row[:values].each do |value|
        product_families = families.fetch(value[:product_id])
        value[:status] = if product_families.size == 1 && !product_families.include?(template.product_type)
                           'not_applicable'
                         elsif value[:value].nil?
                           'missing'
                         elsif value[:evidence_state]
                           value[:evidence_state]
                         elsif value[:evidence]
                           'verified'
                         else
                           'source_reported'
                         end
      end
      row
    end
    coverage = products.to_h do |product|
      applicable = rows.map { |row| row[:values].find { |value| value[:product_id] == product.id } }
                       .reject { |value| value.nil? || value[:status] == 'not_applicable' }
      [
        product.id,
        {
          reported: applicable.count { |value| !value[:value].nil? },
          verified: applicable.count { |value| value[:status] == 'verified' },
          total: applicable.size
        }
      ]
    end
    { comparison_mode: mode, product_families: families, presentation_rows: rows, technical_coverage: coverage }
  end

  def comparison_row(template, products)
    specs = products.map do |product|
      product.product_specifications.detect { |spec| spec.spec_template_id == template.id }
    end

    {
      key: template.key,
      label: template.label,
      unit: template.unit,
      type: template.value_type,
      reason: non_comparable_reason(template, specs),
      values: products.zip(specs).map { |product, spec| comparison_value(product, spec) }
    }
  end

  def non_comparable_reason(template, specs)
    missing_template_reason(specs) || unit_reason(template, specs) || value_reason(specs) ||
      (ProductSpecifications::ComparisonEvidencePolicy.call(template, specs) ? nil : 'conditions_unverified')
  end

  def missing_template_reason(specs)
    'template_not_shared' if specs.any?(&:nil?)
  end

  def unit_reason(template, specs)
    if template.unit.blank? || specs.any? { |spec| spec.value_unit.blank? }
      'unit_unverified'
    elsif specs.any? { |spec| spec.value_unit != template.unit }
      'unit_mismatch'
    end
  end

  def value_reason(specs)
    'value_unknown' if specs.any? { |spec| spec.value.nil? }
  end

  def comparison_value(product, spec)
    result = { product_id: product.id, value: spec&.value, unit: spec&.value_unit }
    return result unless spec

    fingerprint = ProductSpecificationEvidence.fingerprint(spec)
    records = spec.product_specification_evidences.select { |record| record.value_fingerprint == fingerprint }
    if records.any? { |record| record.verification_status == 'revoked' || record.revoked_at.present? }
      return result.merge(evidence_state: 'revoked')
    end
    if records.any? { |record| record.verification_status == 'conflicted' }
      return result.merge(evidence_state: 'conflicted')
    end

    evidence = records.select(&:current_verified?).max_by(&:verified_at)
    if evidence
      result[:evidence] = {
        status: 'verified', source_url: evidence.source_url, document_revision: evidence.document_revision,
        measurement_condition: evidence.measurement_condition
      }
    end
    result
  end

  def success(products, rows, presentation)
    {
      status: :ok,
      body: {
        products: products.map { |product| product.as_json(include_specs: true) },
        comparisons: rows.fetch(:comparisons),
        non_comparable: rows.fetch(:non_comparable)
      }.merge(presentation)
    }
  end

  def failure(status, message)
    { status: status, body: { error: message } }
  end
end
