module SolarPanelIngestion
  # Adaptador da CLI (ADR-02): recebe uma requisição JSON (via STDIN do runner), identifica o ator
  # por e-mail explícito e delega aos serviços de domínio. Nunca interpola dados em Ruby/SQL.
  class Gateway
    ACTIONS = %w[approve apply status audit rollback revoke_wave].freeze
    RESULT_MARKER = 'CATALOG_INGESTION_RESULT '.freeze
    CLI_ADVISORY_LOCK_KEY = 734_118_205_882_019

    def self.acquire_cli_slot
      ActiveRecord::Base.connection.select_value("SELECT pg_try_advisory_lock(#{CLI_ADVISORY_LOCK_KEY})")
    end

    def self.release_cli_slot
      ActiveRecord::Base.connection.select_value("SELECT pg_advisory_unlock(#{CLI_ADVISORY_LOCK_KEY})")
    end

    def self.call(request)
      new(request).call
    end

    def initialize(request)
      @request = request.to_h.deep_stringify_keys
      @mfa = @request.delete('mfa') # nunca registrado nem devolvido
      @correlation_id = @request['correlation_id'].presence || SecureRandom.uuid
    end

    def call
      action = @request['action']
      raise Error.new('INVALID_ACTION', 'Ação inválida') unless ACTIONS.include?(action)

      { ok: true, action: action, correlation_id: @correlation_id, environment_key: Environment.key,
        **send(action) }
    rescue Error => e
      failure(e.code, e.message, e.retryable)
    rescue Pundit::NotAuthorizedError
      failure('NOT_AUTHORIZED', 'Ator sem permissão para a operação', false)
    rescue ActiveRecord::RecordNotFound
      failure('RUN_NOT_FOUND', 'Execução não encontrada', false)
    end

    private

    def approve
      Governance.verify_mfa!(actor, @mfa)
      result = ApproveRun.call(actor: actor, plan_text: @request['plan_text'], plan_sha256: @request['plan_sha256'],
                               reason: @request['reason'], correlation_id: @correlation_id,
                               wave_authorization: @request['wave_authorization'])
      response = { run_id: result[:run].id, already_approved: result[:already_approved],
                   counts: result[:run].item_counts }
      return response unless result[:wave_authorization]

      authorization = result[:wave_authorization]
      response.merge(wave_authorization: { id: authorization.id, operator_id: authorization.operator_id,
                                           source_count: authorization.source_ids.length,
                                           allowed_actions: authorization.allowed_actions,
                                           expires_at: authorization.expires_at.iso8601 })
    end

    def apply
      authorization = wave_authorization_for_apply
      verify_apply_mfa!(authorization)
      result = apply_authorized_batch(authorization)
      apply_response(result, authorization)
    end

    def wave_authorization_for_apply
      token = @request['wave_authorization_token']
      return if token.blank?

      CatalogIngestionWaveAuthorization.authenticate!(
        token: token, actor: actor, run: run, action: 'apply', source_ids: (@request['payloads'] || {}).keys
      )
    end

    def verify_apply_mfa!(authorization)
      needs_mfa = authorization.nil? || !authorization.claimed? || @mfa.present?
      Governance.verify_mfa!(actor, @mfa) if needs_mfa
      raise Error.new('WAVE_OPERATOR_MFA_REQUIRED', 'A primeira aplicação exige --otp ask') if
        authorization && !authorization.claimed? && @mfa.blank?
    end

    def apply_authorized_batch(authorization)
      ApplyBatch.call(actor: actor, run: run, payloads: @request['payloads'] || {},
                      limit: @request['limit'], reason: @request['reason'], correlation_id: @correlation_id,
                      wave_authorization_token: @request['wave_authorization_token'],
                      operator_mfa_verified: authorization.nil? || !authorization.claimed? || @mfa.present?)
    end

    def apply_response(result, authorization)
      response = { run_id: result[:run].id, batch_sequence: result[:batch].sequence, processed: result[:processed],
                   **LedgerReport.status(result[:run].reload).slice(:status, :counts, :processable_source_ids) }
      return response unless authorization

      response[:wave_authorization] = { claimed: authorization.reload.claimed?, use_count: authorization.use_count,
                                        expires_at: authorization.expires_at.iso8601 }
      response
    end

    def status
      result = LedgerReport.status(run)
      token = @request['wave_authorization_token']
      return result if token.blank?

      authorization = CatalogIngestionWaveAuthorization.authenticate!(
        token: token, actor: actor, run: run, action: 'apply', source_ids: []
      )
      result.merge(wave_authorization: { claimed: authorization.claimed?, use_count: authorization.use_count,
                                         expires_at: authorization.expires_at.iso8601 })
    end

    def audit
      LedgerReport.audit(run)
    end

    def rollback
      Governance.verify_mfa!(actor, @mfa) if @request['apply'] == true
      result = RollbackRun.call(actor: actor, run: run, apply: @request['apply'] == true,
                                reason: @request['reason'], correlation_id: @correlation_id)
      return rollback_plan(result) unless result.key?(:rolled_back)

      { run_id: run.id, mode: 'apply', rolled_back: result[:rolled_back], blocked: result[:blocked],
        status: result[:run].status, counts: result[:run].item_counts }
    end

    def revoke_wave
      Governance.verify_mfa!(actor, @mfa)
      authorization = CatalogIngestionWaveAuthorization.find(@request.fetch('authorization_id'))
      result = RevokeWave.call(actor: actor, authorization: authorization, reason: @request['reason'],
                               correlation_id: @correlation_id)
      { authorization_id: result.id, revoked_at: result.revoked_at&.iso8601 }
    end

    def rollback_plan(result)
      { run_id: run.id, mode: 'plan', eligible: result[:eligible].map { |e| e[:item].source_id },
        blocked: result[:blocked].map { |b| b.slice(:source_id, :reason) },
        already_rolled_back: result[:already_rolled_back] }
    end

    def run
      @run ||= CatalogIngestionRun.find(@request.fetch('run_id'))
    end

    def actor
      email = @request['actor_email'].to_s.strip
      email.present? ? AdminUser.find_by(email: email) : nil
    end

    def failure(code, message, retryable)
      { ok: false, correlation_id: @correlation_id, errors: [{ code: code, message: message, retryable: retryable }] }
    end
  end
end
