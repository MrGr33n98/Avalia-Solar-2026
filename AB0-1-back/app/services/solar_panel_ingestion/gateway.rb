module SolarPanelIngestion
  # Adaptador da CLI (ADR-02): recebe uma requisição JSON (via STDIN do runner), identifica o ator
  # por e-mail explícito e delega aos serviços de domínio. Nunca interpola dados em Ruby/SQL.
  class Gateway
    ACTIONS = %w[approve apply status audit rollback].freeze
    RESULT_MARKER = 'CATALOG_INGESTION_RESULT '.freeze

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
                               reason: @request['reason'], correlation_id: @correlation_id)
      { run_id: result[:run].id, already_approved: result[:already_approved], counts: result[:run].item_counts }
    end

    def apply
      Governance.verify_mfa!(actor, @mfa)
      result = ApplyBatch.call(actor: actor, run: run, payloads: @request['payloads'] || {},
                               limit: @request['limit'], reason: @request['reason'], correlation_id: @correlation_id)
      { run_id: result[:run].id, batch_sequence: result[:batch].sequence, processed: result[:processed],
        **LedgerReport.status(result[:run].reload).slice(:status, :counts, :processable_source_ids) }
    end

    def status
      LedgerReport.status(run)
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
