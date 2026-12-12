module SolarPanelIngestion
  class RevokeWave
    def self.call(**args)
      new(**args).call
    end

    def initialize(actor:, authorization:, reason:, correlation_id:)
      @actor = actor
      @authorization = authorization
      @reason = reason.to_s.strip
      @correlation_id = correlation_id
    end

    def call
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, @authorization.run).approve?
      raise Error.new('WAVE_REVOCATION_FORBIDDEN', 'Somente o aprovador pode revogar esta onda') unless
        @authorization.approver_id == @actor&.id
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5

      @authorization.with_lock do
        next @authorization if @authorization.revoked_at.present?

        @authorization.update!(revoked_at: Time.current, revoked_by: @actor)
        LedgerEvent.record!(run: @authorization.run, action: 'revoke_wave', actor: @actor, reason: @reason,
                            correlation_id: @correlation_id,
                            metadata: { authorization_id: @authorization.id,
                                        operator_id: @authorization.operator_id })
        @authorization
      end
    end
  end
end
