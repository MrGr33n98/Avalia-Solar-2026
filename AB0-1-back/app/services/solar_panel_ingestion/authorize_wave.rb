module SolarPanelIngestion
  # Emite um segredo somente após MFA no Gateway. O banco armazena exclusivamente seu digest.
  class AuthorizeWave
    def self.call(**args)
      new(**args).call
    end

    # rubocop:disable Metrics/ParameterLists -- autorização vincula identidade, plano, escopo e auditoria
    def initialize(run:, approver:, operator:, token:, source_ids:, reason:, correlation_id:)
      @run = run
      @approver = approver
      @operator = operator
      @token = token.to_s
      @source_ids = Array(source_ids).map(&:to_s)
      @reason = reason.to_s.strip
      @correlation_id = correlation_id
    end
    # rubocop:enable Metrics/ParameterLists

    def call
      validate_request!
      @run.with_lock do
        digest = CatalogIngestionWaveAuthorization.digest(@token)
        existing = CatalogIngestionWaveAuthorization.find_by(token_digest: digest)
        return existing if matching_existing?(existing)
        raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Token já vinculado a outro escopo') if existing

        validate_scope!
        authorization = create_authorization
        record_issue(authorization)
        authorization
      end
    end

    private

    def validate_request!
      Governance.ensure_not_killed!
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@approver, @run).approve?

      validate_segregation!
      validate_operator!
      validate_token!
      validate_reason!
    end

    def validate_segregation!
      raise Error.new('SEGREGATION_REQUIRED', 'Aprovador e operador devem ser pessoas distintas') if
        @approver.id == @operator&.id
    end

    def validate_operator!
      raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Operador inválido') unless
        @operator.is_a?(AdminUser) && @operator.otp_required_for_login?
    end

    def validate_token!
      raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Token de autorização inválido') unless
        CatalogIngestionWaveAuthorization::TOKEN_PATTERN.match?(@token)
    end

    def validate_reason!
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5
    end

    def validate_scope!
      raise Error.new('INVALID_WAVE_SCOPE', 'A onda deve conter entre 1 e 100 itens distintos') unless
        @source_ids.length.between?(1, CatalogIngestionWaveAuthorization::MAX_ITEMS) &&
        @source_ids.uniq.length == @source_ids.length

      pending_ids = @run.items.where(source_id: @source_ids)
                        .where("status = 'pending' OR (status = 'failed' AND retryable = TRUE)")
                        .pluck(:source_id)
      raise Error.new('INVALID_WAVE_SCOPE', 'A onda inclui itens fora da execução ou não pendentes') unless
        pending_ids.sort == @source_ids.sort

      overlap = @run.wave_authorizations.where(revoked_at: nil).where('expires_at > ?', Time.current)
                    .pluck(:source_ids).any? { |authorized_ids| authorized_ids.intersect?(@source_ids) }
      raise Error.new('INVALID_WAVE_SCOPE', 'Itens já autorizados por outra onda ativa') if overlap
    end

    def matching_existing?(authorization)
      authorization && authorization.run_id == @run.id && authorization.approver_id == @approver.id &&
        authorization.operator_id == @operator.id && authorization.source_ids == @source_ids &&
        authorization.plan_sha256 == @run.plan_sha256 && authorization.active?
    end

    def create_authorization
      @run.wave_authorizations.create!(
        approver: @approver, operator: @operator, environment_key: @run.environment_key,
        plan_sha256: @run.plan_sha256, token_digest: CatalogIngestionWaveAuthorization.digest(@token),
        source_ids: @source_ids, allowed_actions: CatalogIngestionWaveAuthorization::ACTIONS,
        expires_at: Time.current + CatalogIngestionWaveAuthorization::TTL
      )
    end

    def record_issue(authorization)
      LedgerEvent.record!(run: @run, action: 'authorize_wave', actor: @approver, reason: @reason,
                          correlation_id: @correlation_id,
                          metadata: { authorization_id: authorization.id, operator_id: @operator.id,
                                      source_count: @source_ids.length, allowed_actions: authorization.allowed_actions,
                                      expires_at: authorization.expires_at.iso8601 })
    end
  end
end
