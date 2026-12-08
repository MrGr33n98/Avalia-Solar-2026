class ProductSpecification < ApplicationRecord
  DECIMAL_PATTERN = /\A[+-]?(?:\d+(?:\.\d*)?|\.\d+)\z/
  DECIMAL_SCALE_FACTOR = 1_000_000
  DECIMAL_LIMIT = BigDecimal('100000000000000')

  belongs_to :product
  belongs_to :spec_template
  has_many :product_specification_evidences, dependent: :destroy

  validates :spec_template_id, uniqueness: { scope: :product_id }
  validate :value_presence_for_required
  validate :structured_value_is_valid, if: :will_save_change_to_value_json?

  delegate :key, :label, :value_type, :unit, :filterable, :sortable, :comparable, :seo_weight, to: :spec_template

  def value
    case value_type
    when 'decimal', 'integer'
      value_number
    when 'boolean'
      value_boolean
    when 'enum', 'string'
      value_string
    when 'range', 'multienum', 'json'
      value_json
    else
      return value_json unless value_json.nil?
      return value_string unless value_string.nil?

      value_number
    end
  end

  def assign_typed_value(raw_value)
    clear_typed_values

    case value_type
    when 'decimal' then assign_numeric_value(raw_value)
    when 'integer' then assign_numeric_value(raw_value, integer: true)
    when 'boolean'
      self.value_boolean = boolean_value(raw_value)
    when 'enum'
      assign_enum_value(raw_value)
    when 'string'
      self.value_string = string_value(raw_value)
    when 'range'
      self.value_json = typed_range(raw_value)
    when 'multienum'
      self.value_json = typed_multienum(raw_value)
    when 'json'
      self.value_json = raw_value
    else
      raise ArgumentError, "Tipo de especificação inválido para #{key}"
    end
  end

  private

  def structured_value_is_valid
    return unless spec_template
    typed_range(value_json) if value_type == 'range'
    typed_multienum(value_json) if value_type == 'multienum'
  rescue ArgumentError => e
    errors.add(:value_json, e.message)
  end

  def value_presence_for_required
    return unless spec_template&.required?

    errors.add(:base, "value required for #{spec_template.key}") if value.blank? && value != false
  end

  def clear_typed_values
    self.value_string = nil
    self.value_number = nil
    self.value_boolean = nil
    self.value_json = nil
  end

  def numeric_value(raw_value)
    return nil if blank_input?(raw_value)

    literal = numeric_literal(raw_value)
    number = BigDecimal(literal)
    raise decimal_error unless valid_decimal?(literal, number)

    number
  rescue ArgumentError, TypeError
    raise decimal_error
  end

  def typed_range(raw)
    return nil if raw.nil?
    raise ArgumentError, "Intervalo inválido para #{key}" unless raw.is_a?(Hash)
    bounds = raw.stringify_keys
    raise ArgumentError, "Intervalo inválido para #{key}" unless bounds.keys.sort == %w[max min]
    lower = numeric_value(bounds['min'])
    upper = numeric_value(bounds['max'])
    raise ArgumentError, "Intervalo inválido para #{key}" unless lower && upper && lower <= upper

    { 'min' => lower.to_s('F'), 'max' => upper.to_s('F') }
  end

  def typed_multienum(raw)
    return nil if raw.nil?
    allowed = Array(spec_template.enum_values)
    unless raw.is_a?(Array) && raw.size.between?(1, 50) &&
           raw.all? { |entry| entry.is_a?(String) && allowed.include?(entry) } && raw.uniq.size == raw.size
      raise ArgumentError, "Multienum inválido para #{key}"
    end

    raw.sort
  end

  def assign_numeric_value(raw_value, integer: false)
    number = numeric_value(raw_value)
    raise ArgumentError, "Valor inteiro inválido para #{key}" if integer && number && !number.frac.zero?

    self.value_number = number
    self.value_string = raw_value.to_s unless blank_input?(raw_value)
  end

  def numeric_literal(raw_value)
    return BigDecimal(raw_value.to_s).to_s('F') if raw_value.is_a?(Numeric)
    return raw_value.strip if raw_value.is_a?(String)

    raise decimal_error
  end

  def valid_decimal?(literal, number)
    DECIMAL_PATTERN.match?(literal) && number.finite? && number.abs < DECIMAL_LIMIT &&
      (number * DECIMAL_SCALE_FACTOR).frac.zero?
  end

  def decimal_error
    ArgumentError.new("Valor decimal inválido para #{key}")
  end

  def boolean_value(raw_value)
    return nil if blank_input?(raw_value)
    return raw_value if [true, false].include?(raw_value)

    parsed = raw_value.to_s.strip.downcase
    return true if parsed == 'true'
    return false if parsed == 'false'

    raise ArgumentError, "Valor booleano inválido para #{key}"
  end

  def assign_enum_value(raw_value)
    value = string_value(raw_value)
    return if value.nil?
    raise ArgumentError, "Valor fora do enum de #{key}" unless Array(spec_template.enum_values).include?(value)

    self.value_string = value
  end

  def string_value(raw_value)
    return nil if blank_input?(raw_value)
    raise ArgumentError, "Valor textual inválido para #{key}" unless raw_value.is_a?(String)

    value = raw_value
    raise ArgumentError, "Valor textual muito longo para #{key}" if value.bytesize > 255

    value
  end

  def blank_input?(raw_value)
    raw_value.nil? || (raw_value.is_a?(String) && raw_value.strip.empty?)
  end
end
