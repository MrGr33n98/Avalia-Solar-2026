# frozen_string_literal: true

module Mcp
  module Public
    # Shared deterministic builders for Spec 032 Intelligence & Commerce UI SDK payloads.
    module SdkV2Builders
      PROFILE_ORIGIN = 'https://www.avaliasolar.com.br'

      module_function

      def safe_logo_url(company)
        url = company.logo_url.to_s.strip
        url.start_with?('https://') ? url : nil
      rescue StandardError
        nil
      end

      def company_identity(company)
        {
          company_id: company.id,
          name: company.name.to_s.first(160),
          slug: company.slug,
          logo_url: safe_logo_url(company),
          profile_url: "#{PROFILE_ORIGIN}/companies/#{company.slug}",
          verification_state: company.verified? ? 'platform_verified' : 'unverified'
        }
      end

      def metric(id:, label:, value:, unit: 'count', status: nil, display_text: nil, note: nil)
        numeric = value.nil? ? nil : value.to_f.round(2)
        resolved_status = status || (numeric.nil? ? 'unknown' : 'observed')
        {
          id: id,
          label: label,
          value: numeric,
          unit: unit,
          display_text: display_text,
          status: resolved_status,
          note: note
        }.compact
      end

      def meta_block(source_type:, limitations:, state: 'ready', scope: nil, methodology: nil)
        {
          schema_version: '1.0.0',
          data_as_of: Time.current.utc.iso8601,
          source_type: source_type,
          state: state,
          scope: scope,
          methodology: methodology,
          evidence: [],
          limitations: limitations,
          execution_enabled: false
        }.compact
      end

      def envelope(widget:, meta:, props:, limitations:, source_type: 'platform_derived')
        {
          schema_version: Mcp::PublicToolRegistry::CONTRACT_VERSION,
          data_as_of: meta.fetch(:data_as_of),
          source_type: source_type,
          data: {
            widget: widget,
            meta: meta,
            props: props
          },
          limitations: limitations
        }
      end

      def find_company!(args)
        scope = Company.active.preload(:categories, :products, :company_services, :company_faqs)
        company = if args.key?('company_id')
                    scope.find_by(id: args.fetch('company_id'))
                  else
                    scope.find_by(slug: args.fetch('slug'))
                  end
        raise DirectoryService::NotFound, 'Company not found.' unless company

        company
      end

      def cohort_for(company, limit: 4)
        cat_ids = company.categories.select { |cat| cat.status == 'active' }.map(&:id)
        scope = Company.active.where.not(id: company.id)
        if cat_ids.any?
          scope = scope.joins(:categories).where(categories: { id: cat_ids }).distinct
        end
        scope.order(Arel.sql('companies.rating_avg DESC NULLS LAST, companies.rating_count DESC NULLS LAST'))
             .limit(limit)
             .to_a
      end

      def review_stats(company)
        scope = Review.approved_only.where(company_id: company.id)
        total = scope.count
        avg = total.positive? ? scope.average(:rating)&.to_f&.round(2) : nil
        { total: total, avg: avg }
      end

      def action_item(id:, title:, priority:, reason:, company: nil)
        {
          id: id,
          title: title,
          priority: priority,
          reason: reason,
          deepLinkUrl: company ? "#{PROFILE_ORIGIN}/companies/#{company.slug}" : nil,
          actionLabel: company ? 'Abrir perfil' : nil
        }.compact
      end

      def monthly_review_trend(company, months: 6)
        start_at = (months - 1).months.ago.beginning_of_month
        rows = Review.approved_only
                     .where(company_id: company.id)
                     .where('created_at >= ?', start_at)
                     .pluck(:created_at)
        grouped = rows.group_by { |ts| ts.strftime('%Y-%m') }
        (0...months).map do |offset|
          month = (months - 1 - offset).months.ago.strftime('%Y-%m')
          {
            id: "trend-#{month}",
            period: month,
            value: (grouped[month]&.size || 0),
            unit: 'count',
            kind: 'observed'
          }
        end
      end
    end
  end
end
