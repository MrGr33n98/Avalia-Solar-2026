# frozen_string_literal: true

module CategoryDiscovery
  class LocalPagePolicy
    MIN_CITY_ELIGIBLE_COMPANIES = 2
    MIN_STATE_ELIGIBLE_COMPANIES = 1

    Decision = Struct.new(
      :indexable,
      :robots,
      :reason_codes,
      :eligible_companies_count,
      :verified_companies_count,
      :quality_score,
      :publication_tier,
      keyword_init: true
    )

    def self.evaluate(scope:, state:, city: nil)
      return non_indexable('INVALID_STATE', 0, 0) if state.blank?

      clean_scope = scope.except(:includes, :preload, :eager_load, :order)
      total_count = clean_scope.distinct.count('companies.id')
      verified_count = if ::Company.column_names.include?('verified')
                         clean_scope.where(companies: { verified: true }).distinct.count('companies.id')
                       else
                         0
                       end
      installers_count = if ::Company.column_names.include?('segment')
                           clean_scope.where(companies: { segment: %w[installer integrator] })
                                      .distinct.count('companies.id')
                         else
                           total_count
                         end
      reviews_count = if ::Company.column_names.include?('rating_count')
                        clean_scope.sum('COALESCE(companies.rating_count, 0)').to_i
                      else
                        0
                      end

      evaluate_counts(
        total_count: total_count,
        verified_count: verified_count,
        installers_count: installers_count,
        reviews_count: reviews_count,
        state: state,
        city: city
      )
    end

    def self.evaluate_counts(
      total_count:,
      verified_count:,
      state:,
      city: nil,
      installers_count: nil,
      reviews_count: 0
    )
      return non_indexable('INVALID_STATE', 0, 0) if state.blank?

      reason_codes = []

      if total_count.zero?
        reason_codes << 'NOINDEX_LOCAL_EMPTY'
      elsif city.present?
        if total_count < MIN_CITY_ELIGIBLE_COMPANIES
          reason_codes << 'NOINDEX_DOORWAY_CITY_SINGLE_COMPANY'
        elsif verified_count.zero? && total_count < 3
          reason_codes << 'NOINDEX_DOORWAY_CITY_UNVERIFIED_COVERAGE'
        end
      elsif total_count < MIN_STATE_ELIGIBLE_COMPANIES
        reason_codes << 'NOINDEX_STATE_INSUFFICIENT_COVERAGE'
      end

      indexable = reason_codes.empty?
      score = compute_quality_score(
        total_count: total_count,
        verified_count: verified_count,
        installers_count: installers_count.nil? ? total_count : installers_count,
        reviews_count: reviews_count.to_i
      )

      Decision.new(
        indexable: indexable,
        robots: indexable ? 'index,follow' : 'noindex,follow',
        reason_codes: reason_codes,
        eligible_companies_count: total_count,
        verified_companies_count: verified_count,
        quality_score: score,
        publication_tier: publication_tier_for(indexable, score)
      )
    end

    def self.compute_quality_score(total_count:, verified_count:, installers_count:, reviews_count:)
      return 0 if total_count <= 0

      score = 0
      # Coverage depth (up to 4 pts)
      score += if total_count >= 10
                 4
               elsif total_count >= 5
                 3
               elsif total_count >= 3
                 2
               else
                 1
               end

      # Local installer relevance (up to 2 pts)
      installer_ratio = installers_count.to_f / total_count
      score += 2 if installer_ratio >= 0.7
      score += 1 if installer_ratio >= 0.3 && installer_ratio < 0.7

      # Trust / verification presence (up to 2 pts)
      score += 2 if verified_count >= 3
      score += 1 if verified_count.between?(1, 2)

      # First-party review signal (up to 2 pts)
      score += 2 if reviews_count >= 5
      score += 1 if reviews_count.between?(1, 4)

      [score, 10].min
    end

    def self.publication_tier_for(indexable, score)
      return 'ineligible' unless indexable
      return 'gold' if score >= 8
      return 'silver' if score >= 5

      'bronze'
    end

    def self.non_indexable(code, total_count, verified_count)
      Decision.new(
        indexable: false,
        robots: 'noindex,follow',
        reason_codes: [code],
        eligible_companies_count: total_count,
        verified_companies_count: verified_count,
        quality_score: 0,
        publication_tier: 'ineligible'
      )
    end
  end
end
