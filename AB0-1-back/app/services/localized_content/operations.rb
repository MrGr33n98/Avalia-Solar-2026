# frozen_string_literal: true

require 'set'

module LocalizedContent
  # Bounded read-only snapshot. No source/translation text, personal data,
  # provider calls, jobs, or writes. This is not a full-catalog percentage.
  module Operations
    MAX_RECORDS = 100
    FLAGS = %w[
      LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED LOCALIZED_CONTENT_PRODUCT_API_ENABLED
      LOCALIZED_CONTENT_WEB_SEARCH_ENABLED LOCALIZED_CONTENT_ADMIN_ENABLED
      LOCALIZED_CONTENT_GENERATION_ENABLED LOCALIZED_CONTENT_CLI_WRITE_ENABLED
      LOCALIZED_CONTENT_MEMORY_ENABLED LOCALIZED_CONTENT_ARTICLE_HTML_ENABLED
      LOCALIZED_CONTENT_REVIEW_PREVIEW_ENABLED LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED
      MCP_PUBLIC_LOCALIZATION_ENABLED
    ].freeze
    STATES = %w[published draft revoked stale missing].freeze
    module_function

    def inventory(type:, locale:, after_id: 0, limit: 25)
      raise ArgumentError, 'Tipo inválido' unless Registry::FIELDS.key?(type)
      raise ArgumentError, 'Idioma inválido' unless Registry::LOCALES.include?(locale)
      raise ArgumentError, 'Cursor inválido' unless after_id.is_a?(Integer) && (0...10**18).cover?(after_id)
      raise ArgumentError, 'Limite inválido' unless limit.is_a?(Integer) && (1..MAX_RECORDS).cover?(limit)

      page = Registry.scope(type).where('id > ?', after_id).reorder(id: :asc).limit(limit + 1).to_a
      records = page.first(limit)
      candidates = records.flat_map do |record|
        Registry::FIELDS.fetch(type).filter_map do |field|
          source = Registry.source(record, field)
          eligible = if ArticleBody.field?(type, field)
                       ArticleBody.enabled? && ArticleBody.safe?(source)
                     else
                       Registry.safe_plain_text?(source)
                     end
          [record.id, field, Registry.digest(source)] if eligible
        end
      end
      entries = LocalizedContentEntry.where(entity_type: type, entity_id: records.map(&:id), locale: locale)
      current = entries.where(source_digest: candidates.map(&:last).uniq)
                       .pluck(:entity_id, :field, :source_digest, :status)
                       .to_h { |id, field, digest, status| [[id, field, digest], status] }
      previously_published = entries.where(status: 'published').distinct.pluck(:entity_id, :field).to_set

      counts = Registry::FIELDS.fetch(type).to_h { |field| [field, STATES.index_with(0)] }
      items = candidates.map do |id, field, digest|
        status = current.fetch([id, field, digest], nil)
        status = previously_published.include?([id, field]) ? 'stale' : 'missing' unless STATES.include?(status)
        counts.fetch(field)[status] += 1
        { entity_id: id, field: field, status: status, source_digest: digest }
      end
      totals = STATES.to_h { |status| [status, counts.values.sum { |row| row.fetch(status) }] }
      { scope: 'eligible_fields_in_cursor_window', entity_type: type, locale: locale,
        records_scanned: records.size, eligible_fields: items.size,
        counts: totals, fields: counts, items: items,
        coverage_pct: items.empty? ? nil : (100.0 * totals.fetch('published') / items.size).round(2),
        next_after_id: page.size > limit ? records.last.id : nil }
    end

    def readiness
      day = Time.current.utc.to_date
      daily = LocalizedContentAttempt.where(attempted_on: day)
      monthly = LocalizedContentAttempt.where(attempted_on: day.beginning_of_month..day.end_of_month)
      config = begin
        CostBudget.configuration!
      rescue ArgumentError
        nil
      end
      unpriced = monthly.where(reserved_usd_micros: nil).count
      daily_reserved = daily.sum(:reserved_usd_micros)
      monthly_reserved = monthly.sum(:reserved_usd_micros)
      attempts = daily.count
      attempt_limit = AttemptBudget.limit
      blockers = []
      blockers << 'generation_disabled' unless ENV['LOCALIZED_CONTENT_GENERATION_ENABLED'] == 'true'
      blockers << 'attempt_limit_unconfigured_or_exhausted' if attempt_limit <= attempts
      blockers << 'monetary_configuration_invalid' unless config
      blockers << 'unpriced_monthly_attempts' if unpriced.positive?
      if config
        blockers << 'daily_reservation_exhausted' if daily_reserved + config.fetch(:per_attempt) > config.fetch(:daily)
        blockers << 'monthly_reservation_exhausted' if monthly_reserved + config.fetch(:per_attempt) > config.fetch(:monthly)
      end
      { scope: 'runtime_configuration_and_reservations_only', flags: FLAGS.index_with { |flag| ENV[flag] == 'true' },
        daily_attempts: attempts, daily_attempt_limit: attempt_limit,
        daily_reserved_usd_micros: daily_reserved, monthly_reserved_usd_micros: monthly_reserved,
        monthly_unpriced_attempts: unpriced, configured_budget: config,
        generation_budget_ready: blockers.empty?, blockers: blockers,
        provider_billing_verified: false, production_release_verified: false }
    end
  end
end
