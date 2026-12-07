# frozen_string_literal: true

module QueryBudgetHelper
  IGNORED_NAMES = %w[SCHEMA TRANSACTION].freeze
  IGNORED_SQL_REGEX = /\A\s*(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT|SHOW|SET|SELECT pg_try_advisory)/i

  def measure_sql_queries(&block)
    uncached = []
    cached = []

    subscriber = ActiveSupport::Notifications.subscribe('sql.active_record') do |_name, _start, _finish, _id, payload|
      next if IGNORED_NAMES.include?(payload[:name].to_s)
      next if payload[:sql].to_s.match?(IGNORED_SQL_REGEX)

      if payload[:cached]
        cached << payload[:sql]
      else
        uncached << payload[:sql]
      end
    end

    yield

    fingerprints = Hash.new(0)
    (uncached + cached).each do |sql|
      # Eager-load batch queries (WHERE ... IN (...)) are not N+1s
      next if sql.match?(/\bIN\s*\(\s*\$\d+(?:\s*,\s*\$\d+)+\s*\)/i)

      fingerprints[normalize_sql_fingerprint(sql)] += 1
    end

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

