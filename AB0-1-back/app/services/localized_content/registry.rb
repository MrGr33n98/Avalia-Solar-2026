# frozen_string_literal: true

require 'digest'

module LocalizedContent
  module Registry
    LOCALES = %w[en es pt-PT zh-CN].freeze
    MAX_BYTES = 4_000
    # Nomes de marcas, modelos, SKU, CNPJ, preços e especificações nunca são traduzidos.
    FIELDS = {
      'Product' => %w[description short_description seo_title seo_description],
      'Company' => %w[description seo_title seo_description],
      'Category' => %w[name description short_description seo_title seo_description],
      'Article' => %w[title excerpt seo_title seo_description content],
      'CompanyService' => %w[name description],
      'CompanyFaq' => %w[question answer],
      'CategoryFaq' => %w[question answer],
      'Review' => %w[comment]
    }.transform_values(&:freeze).freeze

    module_function

    def scope(type)
      case type
      when 'Product' then Product.where(status: 'active')
      when 'Company' then Company.active
      when 'Category' then Category.active
      when 'Article' then Article.published
      when 'CompanyService' then CompanyService.visible.where(company_id: Company.active.select(:id))
      when 'CompanyFaq' then CompanyFaq.published_only.where(company_id: Company.active.select(:id))
      when 'CategoryFaq' then CategoryFaq.published_only.where(category_id: Category.active.select(:id))
      when 'Review'
        return Review.none unless ENV['LOCALIZED_CONTENT_REVIEW_PREVIEW_ENABLED'] == 'true'

        Review.approved_only.where(company_id: Company.active.select(:id), reviewable_type: ['Company', nil])
      else raise ArgumentError, 'Tipo não permitido'
      end
    end

    def source(record, field)
      raise ArgumentError, 'Campo não permitido' unless FIELDS.fetch(record.class.name, []).include?(field)

      record[field].to_s
    end

    def digest(text)
      Digest::SHA256.hexdigest(text)
    end

    def safe_plain_text?(text)
      text.is_a?(String) && text.valid_encoding? && text.present? &&
        text.bytesize <= MAX_BYTES && !text.match?(/[<>]/)
    end

    # Conservador: exige os mesmos números literais; não comprova fidelidade semântica.
    def numbers(text)
      text.scan(/\d+(?:[.,]\d+)*/).sort
    end
  end
end
