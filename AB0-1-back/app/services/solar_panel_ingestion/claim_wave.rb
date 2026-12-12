module SolarPanelIngestion
  # O operador confirma a segregação e autentica por MFA na interface administrativa, antes da CLI.
  class ClaimWave
    def self.call(**args)
      new(**args).call
    end

    def initialize(actor:, authorization:, reason:, mfa:)
      @actor = actor
      @authorization = authorization
      @reason = reason.to_s.strip
      @mfa = mfa
    end

    def call
      validate_claim!
      Governance.verify_mfa!(@actor, @mfa)
      @authorization.with_lock { claim_locked }
    end

    private

    def validate_claim!
      validate_policy!
      validate_operator!
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5
    end

    def validate_policy!
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, @authorization.run).apply?
    end

    def validate_operator!
      valid_operator = @authorization.operator_id == @actor&.id && @authorization.approver_id != @actor&.id
      raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Autorização de onda inválida ou inativa') unless valid_operator

      raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Autorização de onda inválida ou inativa') unless
        @authorization.active?
    end

    def claim_locked
      raise Error.new('WAVE_AUTHORIZATION_REJECTED', 'Autorização de onda inválida ou inativa') unless
        @authorization.active?

      return @authorization if @authorization.claimed?

      @authorization.update!(claimed_at: Time.current)
      LedgerEvent.record!(run: @authorization.run, action: 'wave_authorization_claimed', actor: @actor,
                          reason: @reason, correlation_id: SecureRandom.uuid,
                          metadata: { authorization_id: @authorization.id })
      @authorization
    end
  end
end
