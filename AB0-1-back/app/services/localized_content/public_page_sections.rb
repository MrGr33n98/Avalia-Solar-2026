# frozen_string_literal: true

module LocalizedContent
  module PublicPageSections
    FAQ_LIMIT = 20
    SERVICE_LIMIT = 12
    module_function

    def faqs(record, locale)
      scope = case record
              when Company then Registry.scope('CompanyFaq').where(company_id: record.id)
              when Category then Registry.scope('CategoryFaq').where(category_id: record.id)
              end
      return [] unless scope

      records = scope.order(:position, :id).limit(FAQ_LIMIT).to_a
      translations = Reader.overlays(records, locale)
      records.filter_map do |faq|
        fields = translations.fetch(faq.id, {})
        next unless fields.values_at('question', 'answer').all? { |text| Registry.safe_plain_text?(text) }

        { id: faq.id, question: fields['question'], answer: fields['answer'] }
      end
    end

    def services(record, locale)
      return [] unless record.is_a?(Company)

      records = Registry.scope('CompanyService').where(company_id: record.id).order(:id).limit(SERVICE_LIMIT).to_a
      translations = Reader.overlays(records, locale)
      records.filter_map do |service|
        fields = translations.fetch(service.id, {})
        next unless fields.values_at('name', 'description').all? { |text| Registry.safe_plain_text?(text) }

        { id: service.id, name: fields['name'], description: fields['description'] }
      end
    end
  end
end
