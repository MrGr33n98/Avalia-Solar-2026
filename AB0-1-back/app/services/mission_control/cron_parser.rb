# frozen_string_literal: true

module MissionControl
  # Safe 5-field cron expression parser & next-run calculator (no shell/eval).
  class CronParser
    FIELD_RANGES = [
      (0..59), # minute
      (0..23), # hour
      (1..31), # day of month
      (1..12), # month
      (0..6)   # day of week (0 = Sunday)
    ].freeze

    def self.valid?(expr)
      return false unless expr.is_a?(String)

      fields = expr.strip.split(/\s+/)
      return false unless fields.length == 5

      fields.each_with_index.all? { |field, idx| parse_field(field, FIELD_RANGES[idx]).present? }
    end

    def self.next_run(expr, from: Time.current, timezone: 'America/Sao_Paulo')
      return nil unless valid?(expr)

      tz = ActiveSupport::TimeZone[timezone.to_s] || Time.zone
      fields = expr.strip.split(/\s+/).each_with_index.map { |f, i| parse_field(f, FIELD_RANGES[i]) }
      min_set, hour_set, dom_set, mon_set, dow_set = fields

      cursor = from.in_time_zone(tz).beginning_of_minute + 1.minute
      # Bound search to 366 days of minutes (~527k iterations max; jump by day when date mismatches)
      limit = cursor + 366.days
      while cursor <= limit
        unless mon_set.include?(cursor.month) && dom_set.include?(cursor.day) && dow_set.include?(cursor.wday)
          cursor = cursor.next_day.beginning_of_day
          next
        end
        unless hour_set.include?(cursor.hour)
          cursor = (cursor + 1.hour).beginning_of_hour
          next
        end
        return cursor.utc if min_set.include?(cursor.min)

        cursor += 1.minute
      end
      nil
    end

    def self.parse_field(field, range)
      return nil if field.blank?

      values = []
      field.split(',').each do |part|
        base, step_str = part.split('/', 2)
        step = if step_str.nil?
                 1
               elsif /\A[1-9][0-9]*\z/.match?(step_str)
                 step_str.to_i
               else
                 return nil
               end

        if base == '*'
          range.step(step) { |v| values << v }
        elsif base.include?('-')
          a_str, b_str = base.split('-', 2)
          return nil unless /\A[0-9]+\z/.match?(a_str) && /\A[0-9]+\z/.match?(b_str)

          a = a_str.to_i
          b = b_str.to_i
          return nil if a > b || a < range.begin || b > range.end

          (a..b).step(step) { |v| values << v }
        elsif /\A[0-9]+\z/.match?(base)
          v = base.to_i
          return nil unless range.cover?(v)

          values << v
        else
          return nil
        end
      end
      values.uniq.sort
    end
  end
end

