require 'bigdecimal'

module ProductSpecifications
  # Pure normalization of a supplied panel record. It never resolves ownership,
  # downloads documents, writes Product rows or authorizes publication.
  class SolarPanelNormalizer
    NUMBER = '[+-]?[0-9]+(?:[.,][0-9]+)?'.freeze
    ARCHITECTURES = { 'topcon' => 'topcon', 'hjt' => 'hjt', 'perc' => 'perc', 'back contact' => 'back_contact' }.freeze
    FORM_FACTORS = { 'flexible' => 'flexible', 'bipv' => 'bipv' }.freeze

    def self.call(record)
      new(record).call
    end

    def initialize(record)
      raise ArgumentError, 'Expected an object' unless record.is_a?(Hash)
      @raw = stringify_keys(record)
      @specs = @raw['especificacoes_tecnicas'] || @raw['specs'] || {}
      raise ArgumentError, 'Expected specifications object' unless @specs.is_a?(Hash)
      @values = {}
      @issues = []
    end

    def call
      identity = { external_id: @raw['id'], reported_company_name: @raw['fabricante'], model: @raw['modelo'] }
      @issues << 'identity_unresolved' unless identity.values.all? { |value| !blank?(value) }
      @issues << 'numeric_specification_key' if @specs.keys.any? { |key| key.match?(/\A\s*\d/) }
      parse_range('power_range_wp', @raw['potencia'], 'Wp')
      parse_range('efficiency_range_pct', @raw['eficiencia'], '%')
      parse_range('operating_temperature_c', @specs['Operating Temperature Range'], '°C')
      parse_range('power_tolerance_pct', @specs['Power Tolerance'], '%')
      parse_scalar('pmax_temp_coefficient_pct', @specs['Temperature Coefficient of Pmax'], '%/°C')
      parse_scalar('voc_temp_coefficient_pct', @specs['Temperature Coefficient of Voc'], '%/°C')
      parse_scalar('isc_temp_coefficient_pct', @specs['Temperature Coefficient of Isc'], '%/°C')
      parse_scalar('peso_kg', @specs['Weight'], 'kg')
      parse_scalar('max_system_voltage_v', @specs['Maximum System Voltage'], 'V')
      parse_scalar('cell_count', @specs['Cell Number'], '')
      parse_scalar('garantia_produto_anos', @specs['Product Warranty'], 'Years')
      parse_dimensions
      parse_technology
      parse_warranty
      {
        identity: identity, product_type: 'solar.painel', source_url: @raw['link_enfsolar'] || @raw['url_origem'],
        specifications: @values, raw: @raw, issues: @issues.uniq,
        publication_status: 'review_required',
        price_reference_raw: @raw['preco_wp'],
        documents: { datasheet_url: @raw['link_pdf'] || @raw['pdf'], image_url: @raw['link_imagem'] || @raw['imagem'] }
      }
    end

    private

    def stringify_keys(value)
      case value
      when Hash
        value.transform_keys(&:to_s).transform_values { |entry| stringify_keys(entry) }
      when Array
        value.map { |entry| stringify_keys(entry) }
      else
        value
      end
    end

    def blank?(value)
      value.nil? || (value.is_a?(String) && value.strip.empty?) || (value.respond_to?(:empty?) && value.empty?)
    end

    def decimal(value)
      number = BigDecimal(value.tr(',', '.'))
      raise ArgumentError unless number.finite? && number.abs < BigDecimal('100000000000000') &&
        (number * 1_000_000).frac.zero?
      number
    end

    def parse_range(key, raw, unit)
      return if blank?(raw)
      match = /\A\s*(#{NUMBER})(?:\s*(?:~|–|-)\s*(#{NUMBER}))?\s*#{Regexp.escape(unit)}\s*\z/i.match(raw.to_s)
      raise ArgumentError unless match
      lower = decimal(match[1])
      upper = decimal(match[2] || match[1])
      raise ArgumentError if lower > upper
      @values[key] = { min: lower.to_s('F'), max: upper.to_s('F') }
    rescue ArgumentError
      @issues << "invalid:#{key}"
    end

    def parse_scalar(key, raw, unit)
      return if blank?(raw)
      match = /\A\s*(#{NUMBER})\s*#{Regexp.escape(unit)}\s*\z/i.match(raw.to_s)
      raise ArgumentError unless match
      @values[key] = decimal(match[1]).to_s('F')
    rescue ArgumentError
      @issues << "invalid:#{key}"
    end

    def parse_dimensions
      raw = @specs['Panel Dimension (H/W/D)']
      return if blank?(raw)
      match = /\A\s*(#{NUMBER})\s*[x×]\s*(#{NUMBER})\s*[x×]\s*(#{NUMBER})\s*mm\s*\z/i.match(raw.to_s)
      raise ArgumentError unless match
      values = match.captures.map { |value| decimal(value) }
      raise ArgumentError unless values.all?(&:positive?)
      %w[height_mm width_mm depth_mm].zip(values).each { |key, value| @values[key] = value.to_s('F') }
    rescue ArgumentError
      @issues << 'invalid:dimensions'
    end

    def parse_technology
      tokens = @raw['tecnologia'].to_s.downcase.split(',').map(&:strip)
      architectures = tokens.filter_map { |token| ARCHITECTURES[token] }.uniq.sort
      formats = tokens.filter_map { |token| FORM_FACTORS[token] }.uniq.sort
      @values['cell_architectures'] = architectures if architectures.any?
      @values['form_factors'] = formats if formats.any?
      substrates = tokens & %w[n-type p-type]
      @values['substrate_type'] = substrates.first.tr('-', '_') if substrates.size == 1
      @issues << 'conflicting:substrate_type' if substrates.size > 1
      @values['bifacial'] = true if tokens.include?('bifacial')
      materials = { 'monocrystalline' => 'monocrystalline', 'polycrystalline' => 'polycrystalline', 'thin film' => 'thin_film' }
      material = materials[@specs['Type'].to_s.downcase.strip]
      @values['cell_material'] = material if material
    end

    def parse_warranty
      raw = @specs['Power Warranty']
      return if blank?(raw)
      points = raw.to_s.split(',').map do |part|
        match = /\A\s*(\d+)\s+Years?\s+of\s+(#{NUMBER})\s*%\s*\z/i.match(part)
        raise ArgumentError unless match
        year = Integer(match[1], 10)
        pct = decimal(match[2])
        raise ArgumentError unless year.positive? && pct.between?(0, 100)
        { year: year, retained_power_pct: pct.to_s('F') }
      end.sort_by { |point| point[:year] }
      raise ArgumentError unless points.map { |point| point[:year] }.uniq.size == points.size
      raise ArgumentError unless points.each_cons(2).all? { |a, b| BigDecimal(a[:retained_power_pct]) >= BigDecimal(b[:retained_power_pct]) }
      @values['power_warranty_milestones'] = points
    rescue ArgumentError
      @issues << 'invalid:power_warranty'
    end
  end
end
