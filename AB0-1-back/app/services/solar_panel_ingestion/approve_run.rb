module SolarPanelIngestion
  # Registra a aprovação de um plano imutável para o ambiente atual (digest + ambiente + ator + motivo).
  # Não escreve produtos. Reaprovar o mesmo plano no mesmo ambiente devolve a execução existente.
  class ApproveRun
    def self.call(**args)
      new(**args).call
    end

    # rubocop:disable Metrics/ParameterLists -- API explícita da aprovação e concessão auditada
    def initialize(actor:, plan_text:, plan_sha256:, reason:, correlation_id:, wave_authorization: nil)
      @actor = actor
      @plan_text = plan_text.to_s
      @plan_sha256 = plan_sha256.to_s
      @reason = reason.to_s.strip
      @correlation_id = correlation_id
      @wave_authorization = wave_authorization
    end
    # rubocop:enable Metrics/ParameterLists

    def call
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, CatalogIngestionRun).approve?

      Governance.ensure_not_killed!
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5

      plan = verified_plan
      Environment.ensure_writable!(@plan_sha256)
      existing = CatalogIngestionRun.find_by(plan_sha256: @plan_sha256, environment_key: Environment.key)
      return approved_result(existing, already_approved: true) if existing

      approved_result(create_run(plan), already_approved: false)
    end

    private

    def verified_plan
      raise Error.new('PLAN_STALE', 'Digest do plano não confere') unless
        Digest::SHA256.hexdigest(@plan_text) == @plan_sha256

      plan = JSON.parse(@plan_text)
      validate_header!(plan)
      plan
    rescue JSON::ParserError
      raise Error.new('CONTRACT_INVALID', 'Plano não é JSON válido')
    end

    def validate_header!(plan)
      raise Error.new('CONTRACT_INVALID', 'Versão de plano incompatível') unless
        plan['schema_version'] == Contract::SCHEMA_VERSION && plan['product_type'] == Contract::PRODUCT_TYPE

      unless plan['import_authorized'] == false
        raise Error.new('CONTRACT_INVALID',
                        'Plano não pode autorizar importação')
      end
      raise Error.new('TEMPLATE_DRIFT', 'Templates do ambiente divergem do plano') unless
        plan['template_schema_digest'] == TemplateDigest.current
      raise Error.new('PLAN_EMPTY', 'Plano sem itens elegíveis') if eligible_entries(plan).empty?
    end

    def eligible_entries(plan)
      Array(plan['items']).select { |entry| entry['state'] == 'eligible' && entry['reasons'].blank? }
    end

    def create_run(plan)
      CatalogIngestionRun.transaction do
        run = CatalogIngestionRun.create!(run_attributes(plan))
        insert_items(run, eligible_entries(plan))
        run.refresh_counters!
        LedgerEvent.record!(run: run, action: 'approve', actor: @actor, reason: @reason, to_status: 'approved',
                            correlation_id: @correlation_id, metadata: { eligible: run.items.count })
        run
      end
    end

    def approved_result(run, already_approved:)
      authorization = issue_wave_authorization(run) if @wave_authorization.present?
      { run: run, already_approved: already_approved, wave_authorization: authorization }
    end

    def issue_wave_authorization(run)
      wave = @wave_authorization.to_h.stringify_keys
      operator = AdminUser.find_by('LOWER(email) = ?', wave['operator_email'].to_s.strip.downcase)
      AuthorizeWave.call(run: run, approver: @actor, operator: operator, token: wave['token'],
                         source_ids: wave['source_ids'], reason: @reason, correlation_id: @correlation_id)
    end

    def run_attributes(plan)
      { source_system: plan.fetch('source_system'), schema_version: plan.fetch('schema_version'),
        plan_sha256: @plan_sha256, dataset_sha256: plan.fetch('dataset_sha256'),
        template_schema_digest: plan.fetch('template_schema_digest'), decisions_sha256: plan['decisions_sha256'],
        environment_key: Environment.key, status: 'approved', approved_by: @actor, approval_reason: @reason,
        approved_at: Time.current }
    end

    def insert_items(run, entries)
      now = Time.current
      rows = entries.each_with_index.map do |entry, index|
        { run_id: run.id, position: index, source_id: entry.fetch('source_id'), sku: entry.fetch('sku'),
          payload_sha256: entry.fetch('item_sha256'), status: 'pending', created_at: now, updated_at: now }
      end
      rows.each_slice(1000) { |slice| CatalogIngestionItem.insert_all!(slice) }
    end
  end
end
