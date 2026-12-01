# frozen_string_literal: true

module LocalizedContent
  module WebSearch
    FIELDS = {
      'Company' => %w[description],
      'Product' => %w[description short_description],
      'Category' => %w[name description short_description],
      'Article' => %w[title excerpt]
    }.freeze

    module_function

    def locale(value)
      return unless ENV['LOCALIZED_CONTENT_WEB_SEARCH_ENABLED'] == 'true'
      return unless Registry::LOCALES.include?(value)
      return unless ActiveRecord::Base.connection.adapter_name == 'PostgreSQL'

      value
    end

    # Only trusted identifiers from this allowlist; q is bound by the caller.
    def additional_match(type, requested_locale)
      return '' unless locale(requested_locale)

      fields = FIELDS.fetch(type)
      table = type.tableize
      connection = ActiveRecord::Base.connection
      cases = fields.map { |field| "WHEN #{connection.quote(field)} THEN COALESCE(#{table}.#{field}, '')" }.join(' ')
      <<~SQL.squish
        OR EXISTS (
          SELECT 1 FROM localized_content_entries t
          WHERE t.entity_type = #{connection.quote(type)}
            AND t.entity_id = #{table}.id
            AND t.locale = #{connection.quote(requested_locale)}
            AND t.status = 'published'
            AND t.field IN (#{fields.map { |field| connection.quote(field) }.join(', ')})
            AND t.source_digest = encode(digest(convert_to(CASE t.field #{cases} END, 'UTF8'), 'sha256'), 'hex')
            AND t.translated_text ILIKE :q
        )
      SQL
    end

    def pattern(query, requested_locale)
      value = locale(requested_locale) ? ActiveRecord::Base.sanitize_sql_like(query) : query
      "%#{value}%"
    end
  end
end
