# frozen_string_literal: true

module QueryBudgetHelper
  IGNORED_NAMES = %w[SCHEMA TRANSACTION].freeze
  IGNORED_SQL_REGEX = /\A\s*(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT|SHOW|SET|SELECT pg_try_advisory)/i

  def measure_sql_queries(&block)
    uncached = []
    cached = []
    fingerprints = Hash.new(0)

    subscriber = ActiveSupport::Notifications.subscribe('sql.active_record') do |_name, _start, _finish, _id, payload|
      next if IGNORED_NAMES.include?(payload[:name].to_s)
      next if payload[:sql].to_s.match?(IGNORED_SQL_REGEX)

      sql = payload[:sql].to_s
      if payload[:cached]
        cached << sql
      else
        uncached << sql
      end

      # Eager-load batch queries (WHERE ... IN (...)) are not N+1s
      next if sql.match?(/\bIN\s*\(\s*\$\d+(?:\s*,\s*\$\d+)+\s*\)/i)

      fp = normalize_sql_fingerprint(sql)
      if sql.include?('"active_storage_attachments"') && payload[:type_casted_binds].is_a?(Array)
        # Distinguish distinct attachment names (e.g. logo vs banner vs icon) on single-record preloads
        attachment_dims = payload[:type_casted_binds].select { |v| v.is_a?(String) }.join(':')
        fp = "#{fp} [#{attachment_dims}]" if attachment_dims.present?
      end
      fingerprints[fp] += 1
    end

    yield

    {
      uncached_count: uncached.size,
      cached_count: cached.size,
      total_count: uncached.size + cached.size,
      uncached_queries: uncached,
      cached_queries: cached,
      repeated_fingerprints: fingerprints.select { |_fp, count| count >= 3 }
    }
  ensure
    ActiveSupport::Notifications.unsubscribe(subscriber) if subscriber
  end

  def normalize_sql_fingerprint(sql)
    sql.to_s
       .gsub(/\s+/, ' ')
       .gsub(/'(?:''|[^'])*'/, '?')
       .gsub(/\b\d+\b/, '?')
       .gsub(/IN\s*\(\s*\?(?:\s*,\s*\?)*\s*\)/i, 'IN (?)')
       .strip
  end
end

RSpec.configure do |config|
  config.include QueryBudgetHelper, type: :request
end

