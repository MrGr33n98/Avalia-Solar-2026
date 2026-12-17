# frozen_string_literal: true

module Recommendation
  class EligibilityQuery
    def self.call(context:)
      new(context: context).call
    end

    def initialize(context:)
      @context = context
    end

    def call
      scope = Company.active
                     .where(moderation_status: 'approved')
                     .includes(:categories, :company_service_areas, :plan, billing_company_subscriptions: :plan, logo_attachment: :blob)

      if context.exclude_company_id.present?
        scope = scope.where.not(id: context.exclude_company_id)
      end

      if context.segment.present?
        scope = scope.where(segment: context.segment)
      end

      if context.category_slug.present?
        scope = scope.joins(:categories).where(categories: { slug: context.category_slug })
      elsif context.category_id.present?
        scope = scope.joins(:categories).where(categories: { id: context.category_id })
      end

      if context.local?
        # Filter companies that match either via CompanyServiceArea or direct sede location
        matching_company_ids = fetch_matching_location_ids(context.city, context.state)
        scope = scope.where(id: matching_company_ids)
      elsif context.state_only?
        matching_company_ids = fetch_matching_state_ids(context.state)
        scope = scope.where(id: matching_company_ids)
      end

      scope
    end

    private

    attr_reader :context

    def fetch_matching_location_ids(city, state)
      state_upcase = state.to_s.strip.upcase
      city_downcase = ActiveSupport::Inflector.transliterate(city.to_s.strip).downcase

      # 1. Sede location match (accent-insensitive when unaccent is available)
      sede_ids = if unaccent_enabled?
                   Company.where(state: state_upcase).where('unaccent(LOWER(city)) = ?', city_downcase).pluck(:id)
                 else
                   Company.where(state: state_upcase).where('LOWER(city) = ?', city.to_s.strip.downcase).pluck(:id)
                 end

      # 2. Service area match
      service_area_ids = if unaccent_enabled?
                           CompanyServiceArea.active
                                             .where(state_code: state_upcase)
                                             .where('coverage_type = ? OR (coverage_type = ? AND unaccent(LOWER(city_name)) = ?)', 'state', 'city', city_downcase)
                                             .pluck(:company_id)
                         else
                           CompanyServiceArea.active
                                             .where(state_code: state_upcase)
                                             .where('coverage_type = ? OR (coverage_type = ? AND LOWER(city_name) = ?)', 'state', 'city', city.to_s.strip.downcase)
                                             .pluck(:company_id)
                         end

      national_ids = CompanyServiceArea.active.where(coverage_type: 'national').pluck(:company_id)

      (sede_ids + service_area_ids + national_ids).uniq
    end

    def fetch_matching_state_ids(state)
      state_upcase = state.to_s.strip.upcase

      sede_ids = Company.where(state: state_upcase).pluck(:id)
      service_area_ids = CompanyServiceArea.active
                                            .where(state_code: state_upcase, coverage_type: %w[state city])
                                            .pluck(:company_id)
      national_ids = CompanyServiceArea.active.where(coverage_type: 'national').pluck(:company_id)

      (sede_ids + service_area_ids + national_ids).uniq
    end

    def unaccent_enabled?
      ::Companies::CompanySearchQuery.unaccent_enabled?
    rescue StandardError
      false
    end
  end
end
