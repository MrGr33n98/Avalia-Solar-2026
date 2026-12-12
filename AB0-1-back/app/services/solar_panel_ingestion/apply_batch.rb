module SolarPanelIngestion
  # Aplica um lote do plano aprovado (ADR-04): advisory lock por execução, transação por item,
  # replay idempotente por identidade + fingerprint e falha registrada fora da transação do item.
  # Também serve para retomar (resume): processa apenas itens pendentes ou com falha transitória.
  class ApplyBatch
    MAX_LIMIT = 100

    def self.call(**args)
      new(**args).call
    end

    # rubocop:disable Metrics/ParameterLists -- contrato explícito do lote auditado (ator, plano, limite, motivo)
    def initialize(actor:, run:, payloads:, limit:, reason:, correlation_id:, wave_authorization_token: nil,
                   operator_mfa_verified: false)
      @actor = actor
      @run = run
      @payloads = payloads.to_h.transform_keys(&:to_s)
      @limit = Integer(limit)
      @reason = reason.to_s.strip
      @correlation_id = correlation_id
      @wave_authorization_token = wave_authorization_token
      @operator_mfa_verified = operator_mfa_verified
    end
    # rubocop:enable Metrics/ParameterLists

    def call
      authorize!
      with_run_lock do
        authorization = authorize_wave_batch
        items_scope = @run.items.processable
        items_scope = items_scope.where(source_id: authorization.source_ids) if authorization
        items = items_scope.limit(@limit).to_a
        raise Error.new('WAVE_SCOPE_EXHAUSTED', 'Não há itens pendentes nesta onda autorizada') if
          authorization && items.empty?

        batch = start_batch
        items.each do |item|
          process(item, batch)
          break if %w[failed conflict].include?(item.reload.status)
        end
        finish(batch)
      end
    end

    private

    def authorize!
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, @run).apply?

      Governance.ensure_not_killed!
      raise Error.new('SEGREGATION_REQUIRED', 'Quem aprova não pode aplicar') if @actor.id == @run.approved_by_id
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5
      raise Error.new('INVALID_LIMIT', "Limite deve estar entre 1 e #{MAX_LIMIT}") unless @limit.between?(1, MAX_LIMIT)
      raise Error.new('WRONG_ENVIRONMENT', 'Execução aprovada para outro ambiente') unless
        @run.environment_key == Environment.key

      Environment.ensure_writable!(@run.plan_sha256)
    end

    def authorize_wave_batch
      return if @wave_authorization_token.blank?

      authorization = CatalogIngestionWaveAuthorization.authenticate!(
        token: @wave_authorization_token, actor: @actor, run: @run, action: 'apply',
        source_ids: @payloads.keys
      )
      authorization.with_lock do
        authorization.authorize!(token: @wave_authorization_token, actor: @actor, run: @run,
                                 action: 'apply', source_ids: @payloads.keys)
        claim_wave!(authorization) unless authorization.claimed?
        record_wave_use(authorization)
        authorization
      end
    end

    def claim_wave!(authorization)
      raise Error.new('WAVE_OPERATOR_MFA_REQUIRED', 'Operador deve autenticar a primeira aplicação') unless
        @operator_mfa_verified

      authorization.update!(claimed_at: Time.current)
      LedgerEvent.record!(run: @run, action: 'wave_authorization_claimed', actor: @actor,
                          reason: @reason, correlation_id: @correlation_id,
                          metadata: { authorization_id: authorization.id })
    end

    def record_wave_use(authorization)
      authorization.update!(use_count: authorization.use_count + 1, last_used_at: Time.current)
      LedgerEvent.record!(run: @run, action: 'wave_authorization_used', actor: @actor,
                          reason: @reason, correlation_id: @correlation_id,
                          metadata: { authorization_id: authorization.id,
                                      source_count: @payloads.keys.length, use_count: authorization.use_count })
    end

    def with_run_lock
      lock_key = Digest::SHA256.hexdigest("catalog_ingestion:#{@run.id}")[0, 15].to_i(16)
      acquired = ActiveRecord::Base.connection.select_value("SELECT pg_try_advisory_lock(#{lock_key})")
      raise Error.new('RUN_LOCKED', 'Execução em andamento em outro processo', retryable: true) unless acquired

      yield
    ensure
      ActiveRecord::Base.connection.select_value("SELECT pg_advisory_unlock(#{lock_key})") if acquired
    end

    def start_batch
      @run.reload
      raise Error.new('RUN_NOT_APPLICABLE', "Execução em estado #{@run.status}") unless
        CatalogIngestionRun::APPLICABLE.include?(@run.status)

      @run.batches.where(status: 'running').find_each { |stale| stale.update!(status: 'interrupted') }
      transition_run('applying')
      sequence = @run.batches.unscope(:order).maximum(:sequence).to_i + 1
      @run.batches.create!(sequence: sequence, status: 'running', actor: @actor, reason: @reason,
                           requested_limit: @limit, started_at: Time.current)
    end

    def process(item, batch)
      payload_text = @payloads[item.source_id]
      return fail_item(item, batch, 'PAYLOAD_MISSING', retryable: true) if payload_text.nil?

      unless Digest::SHA256.hexdigest(payload_text) == item.payload_sha256
        return fail_item(item, batch,
                         'PAYLOAD_MISMATCH')
      end

      write_item(item, batch, JSON.parse(payload_text))
    rescue ActiveRecord::RecordNotUnique
      retry_after_race(item, batch, payload_text)
    rescue JSON::ParserError
      fail_item(item, batch, 'PAYLOAD_INVALID')
    rescue Error => e
      fail_item(item, batch, e.code, retryable: e.retryable)
    rescue ArgumentError, ActiveRecord::RecordInvalid, Pundit::NotAuthorizedError => e
      fail_item(item, batch, e.class.name.demodulize.underscore.upcase)
    end

    # Outra escrita venceu a corrida: reclassifica uma vez (replay ou conflito), nunca sobrescreve.
    def retry_after_race(item, batch, payload_text)
      write_item(item, batch, JSON.parse(payload_text))
    rescue ActiveRecord::RecordNotUnique
      fail_item(item, batch, 'CONCURRENT_WRITE', retryable: true)
    rescue Error => e
      fail_item(item, batch, e.code, retryable: e.retryable)
    end

    def write_item(item, batch, payload)
      ActiveRecord::Base.transaction(requires_new: true) do
        identity = CatalogSourceIdentity.lock.find_by(source_system: payload.dig('source', 'system'),
                                                      source_id: item.source_id)
        next replay(item, batch, identity, payload) if identity
        next conflict(item, batch, 'SKU_EXISTS_WITHOUT_IDENTITY') if Product.exists?(sku: item.sku)

        create_product(item, batch, payload)
      end
    end

    def create_product(item, batch, payload)
      raise Error.new('CONTRACT_INVALID', 'Payload não corresponde ao item') unless
        payload.dig('source', 'source_id') == item.source_id && payload.dig('identity', 'sku') == item.sku

      product = PersistProduct.call(actor: @actor, item: payload)
      CatalogSourceIdentity.create!(source_system: payload.dig('source', 'system'), source_id: item.source_id,
                                    product: product, fingerprint_sha256: payload.fetch('fingerprint_sha256'),
                                    created_by_run: @run)
      settle(item, batch, 'created', product: product, created_by_run: true,
                                     product_updated_at_snapshot: product.reload.updated_at)
    end

    def replay(item, batch, identity, payload)
      return conflict(item, batch, 'IDENTITY_FINGERPRINT_MISMATCH') unless
        identity.fingerprint_sha256 == payload['fingerprint_sha256']

      settle(item, batch, 'already_applied', product: identity.product)
    end

    def conflict(item, batch, code)
      settle(item, batch, 'conflict', error_code: code)
    end

    def settle(item, batch, status, **attributes)
      from = item.status
      item.update!(status: status, batch: batch, attempts: item.attempts + 1, retryable: false,
                   error_code: attributes.delete(:error_code), **attributes)
      LedgerEvent.record!(run: @run, batch: batch, item: item, actor: @actor, action: 'apply_item',
                          from_status: from, to_status: status, correlation_id: @correlation_id,
                          metadata: { error_code: item.error_code }.compact)
    end

    def fail_item(item, batch, code, retryable: false)
      item.reload
      settle(item, batch, 'failed', error_code: code)
      item.update!(retryable: retryable)
    end

    def finish(batch)
      processed = batch.items.group(:status).count
      batch.update!(status: processed.keys.intersect?(%w[failed conflict]) ? 'partial' : 'completed',
                    finished_at: Time.current)
      remaining = @run.items.processable.exists?
      transition_run(remaining || @run.items.exists?(status: %w[failed conflict]) ? 'partial' : 'completed')
      @run.refresh_counters!
      { run: @run, batch: batch, processed: processed }
    end

    def transition_run(status)
      from = @run.status
      return if from == status

      @run.update!(status: status)
      LedgerEvent.record!(run: @run, action: 'run_status', actor: @actor, from_status: from, to_status: status,
                          reason: @reason, correlation_id: @correlation_id)
    end
  end
end
