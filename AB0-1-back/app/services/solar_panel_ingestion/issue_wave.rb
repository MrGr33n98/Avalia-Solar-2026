module SolarPanelIngestion
  # Emite uma autorização temporária somente após MFA web do aprovador.
  class IssueWave
    def self.call(**args)
      new(**args).call
    end

    # rubocop:disable Metrics/ParameterLists -- a wave binds actor, plan, operator, item scope and MFA
    def initialize(actor:, plan_text:, plan_sha256:, operator_email:, source_ids:, reason:, mfa:)
      @actor = actor
      @plan_text = plan_text.to_s
      @plan_sha256 = plan_sha256.to_s
      @operator_email = operator_email.to_s.strip.downcase
      @source_ids = Array(source_ids).map(&:to_s)
      @reason = reason.to_s
      @mfa = mfa
    end
    # rubocop:enable Metrics/ParameterLists

    def call
      Governance.verify_mfa!(@actor, @mfa)
      token = "cgw_#{SecureRandom.hex(32)}"
      result = ApproveRun.call(
        actor: @actor, plan_text: @plan_text, plan_sha256: @plan_sha256,
        reason: @reason, correlation_id: SecureRandom.uuid,
        wave_authorization: { token: token, operator_email: @operator_email, source_ids: @source_ids }
      )
      { run: result.fetch(:run), authorization: result.fetch(:wave_authorization), token: token }
    end
  end
end
