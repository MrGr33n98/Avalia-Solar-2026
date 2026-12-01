# frozen_string_literal: true

module LocalizedContent
  module AttemptBudget
    LOCK_ID = 1_724_615_031
    HARD_LIMIT = 100
    module_function

    def limit
      configured = Integer(ENV.fetch('LOCALIZED_CONTENT_DAILY_ATTEMPT_LIMIT', '0'), exception: false)
      [[configured.to_i, 0].max, HARD_LIMIT].min
    end

    # A reserva é persistida antes da chamada externa. Não liberar em erro:
    # o provedor pode ter cobrado, mesmo sem resposta. Uma tentativa pode usar o fallback do gateway.
    def reserve!(type:, id:, field:, locale:, source_digest:)
      raise ArgumentError, 'Orçamento diário de tentativas não configurado' if limit.zero?

      LocalizedContentAttempt.transaction do
        LocalizedContentAttempt.connection.execute("SELECT pg_advisory_xact_lock(#{LOCK_ID})")
        day = Time.current.utc.to_date
        daily = LocalizedContentAttempt.where(attempted_on: day)
        key = { entity_type: type, entity_id: id, field: field, locale: locale, source_digest: source_digest }
        raise ArgumentError, 'Tentativa já reservada hoje' if daily.exists?(key)
        raise ArgumentError, 'Limite diário de tentativas atingido' if daily.count >= limit

        amount = CostBudget.reserve_amount!(day)
        daily.create!(key.merge(reserved_usd_micros: amount, outcome: 'reserved'))
      end
    end
  end
end
