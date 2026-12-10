module SolarPanelIngestion
  # Espelha catalog_contract.template_schema_digest (Python): linhas ordenadas por chave.
  module TemplateDigest
    module_function

    def current(product_type = 'solar.painel')
      lines = SpecTemplate.where(product_type: product_type).map { |template| line(template) }.sort
      Digest::SHA256.hexdigest(lines.join("\n"))
    end

    def line(template)
      enums = Array(template.enum_values).map(&:to_s).sort.join(',')
      [template.key, template.value_type, template.unit.to_s, enums, template.required ? '1' : '0'].join('|')
    end
  end
end
