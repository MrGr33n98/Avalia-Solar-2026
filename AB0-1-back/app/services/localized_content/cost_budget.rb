# frozen_string_literal: true

module LocalizedContent
  # Reservas configuradas pelo operador em milionésimos de USD. Não são fatura,
  # cotação de modelo nem garantia do preço cobrado pelo provedor.
  module CostBudget
    MAX_MICROS = 1_000_000_000_000
    module_function

    def positive_config(key)
      amount = Integer(ENV.fetch(key, '0'), exception: false)
      amount if amount && (1..MAX_MICROS).cover?(amount)
    end

    def configuration!
      daily = positive_config('LOCALIZED_CONTENT_DAILY_USD_MICROS')
      monthly = positive_config('LOCALIZED_CONTENT_MONTHLY_USD_MICROS')
      per_attempt = positive_config('LOCALIZED_CONTENT_ATTEMPT_USD_MICROS')
      unless daily && monthly && per_attempt && per_attempt <= daily && daily <= monthly
        raise ArgumentError, 'Reserva monetária não configurada ou inválida'
      end
      { daily: daily, monthly: monthly, per_attempt: per_attempt }
    end

    # Chamado dentro da mesma transação e do advisory lock de AttemptBudget.
    # Inclui todas as reservas e mantém reserva após falha/timeout.
    def reserve_amount!(day)
      config = configuration!
      daily = LocalizedContentAttempt.where(attempted_on: day)
      monthly = LocalizedContentAttempt.where(attempted_on: day.beginning_of_month..day.end_of_month)
      raise ArgumentError, 'Há tentativas do mês sem reserva monetária' if monthly.where(reserved_usd_micros: nil).exists?

      amount = config.fetch(:per_attempt)
      raise ArgumentError, 'Limite diário monetário atingido' if daily.sum(:reserved_usd_micros) + amount > config.fetch(:daily)
      raise ArgumentError, 'Limite mensal monetário atingido' if monthly.sum(:reserved_usd_micros) + amount > config.fetch(:monthly)

      amount
    end

    def observe!(attempt, result)
      tokens = result[:token_count]
      tokens = nil unless tokens.is_a?(Integer) && tokens >= 0
      attempt.update!(outcome: result[:success] ? 'success' : 'failed',
                      reported_tokens: tokens, reported_model: result[:model].to_s.first(200))
    end
  end
end
