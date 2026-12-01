# frozen_string_literal: true

module Mcp
  module Public
    # Adapta a vitrine legada ao envelope público MCP sem alterar sua API Web.
    module StorefrontAdapter
      module_function

      def call(arguments)
        args = InputValidator.normalize('show_storefront_profile', arguments)
        company = args.key?('company_id') ? Company.active.find_by(id: args['company_id']) :
                                           Company.active.find_by(slug: args['slug'])
        raise InputValidator::Invalid, 'Company not found or inactive.' unless company

        payload = ::Storefront::PublicProfileService.new(company: company).call
        payload[:schema_version] = Mcp::PublicToolRegistry::CONTRACT_VERSION
        # A vitrine contém dados declarados, não uma certificação de todas as informações.
        payload[:source_type] = 'company_declared'
        sanitize_products!(payload.fetch(:data), company)
        localize!(payload, company, args['locale'])
        payload
      end

      def sanitize_products!(data, company)
        ids = data.fetch(:curated_products).filter_map { |item| item[:id] if item[:id].is_a?(Integer) }
        records = company.products.active_status.where(id: ids).includes(:brand).index_by(&:id)
        data[:curated_products] = data.fetch(:curated_products).filter_map do |item|
          record = records[item[:id]]
          next unless record

          { id: record.id, category: item[:category].is_a?(String) ? item[:category].first(160) : 'Solar',
            brand: record.brand&.name.to_s.first(160), model: record.name.to_s.first(160),
            warranty_years: item[:warranty_years].is_a?(Numeric) ? item[:warranty_years] : nil }
        end
      end

      def localize!(payload, company, locale)
        return unless LocalizedContent::Registry::LOCALES.include?(locale)

        settings = payload.fetch(:data).fetch(:settings)
        fields = LocalizedContent::Reader.overlays([company], locale).fetch(company.id, {})
        translated = ['cta_label']
        fallback = []
        settings[:cta_label] = LocalizedCopy.text('Solicitar Orçamento', locale)
        if fields['description'].present?
          settings[:headline] = fields['description'].truncate(120)
          translated << 'headline'
        elsif company.description.blank?
          settings[:headline] = LocalizedCopy.text('Soluções solares com %{company}', locale, company: company.name)
          translated << 'headline'
        else
          fallback << 'headline'
        end
        settings[:translation] = { requested_locale: locale, source_locale: 'pt-BR',
                                   translated_fields: translated, fallback_fields: fallback }
        payload[:limitations] = LocalizedCopy.limitations(payload.fetch(:limitations), locale)
        payload[:limitations] << LocalizedCopy.text('Alguns campos permanecem no idioma original.', locale)
      end
    end
  end
end
