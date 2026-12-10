module SolarPanelIngestion
  # Rollback em duas etapas (R0 plano / R2 apply): arquiva somente drafts criados pela própria
  # execução, inalterados e sem dependências. Sem hard delete nem update_all; repetir é no-op.
  class RollbackRun
    def self.call(**args)
      new(**args).call
    end

    def initialize(actor:, run:, apply:, reason:, correlation_id:)
      @actor = actor
      @run = run
      @apply = apply == true
      @reason = reason.to_s.strip
      @correlation_id = correlation_id
    end

    def call
      authorize!
      return plan if !@apply || plan[:eligible].empty?

      start_rollback
      mark_blocked
      results = plan[:eligible].map { |entry| archive(entry[:item]) }
      finish(results)
    end

    private

    def authorize!
      raise Pundit::NotAuthorizedError unless SolarPanelIngestionPolicy.new(@actor, @run).rollback?
      raise Error.new('REASON_REQUIRED', 'Motivo obrigatório') if @reason.length < 5
      raise Error.new('WRONG_ENVIRONMENT', 'Execução aprovada para outro ambiente') unless
        @run.environment_key == Environment.key

      Environment.ensure_writable!(@run.plan_sha256) if @apply
    end

    def plan
      @plan ||= begin
        eligible = []
        blocked = []
        candidates.each do |item|
          reason = blocking_reason(item)
          reason ? blocked << { item: item, source_id: item.source_id, reason: reason } : eligible << { item: item }
        end
        { eligible: eligible, blocked: blocked,
          already_rolled_back: @run.items.where(status: 'rolled_back').count }
      end
    end

    def candidates
      @run.items.where(status: %w[created rollback_blocked], created_by_run: true).includes(:product).to_a
    end

    def blocking_reason(item)
      product = item.product
      return 'PRODUCT_MISSING' if product.nil?
      return 'NOT_DRAFT' unless product.status == 'draft'
      return 'MODIFIED_EXTERNALLY' unless product.updated_at.to_i == item.product_updated_at_snapshot.to_i &&
                                          product.updated_at.usec == item.product_updated_at_snapshot.usec
      return 'IDENTITY_NOT_OWNED' unless CatalogSourceIdentity.exists?(product: product, created_by_run_id: @run.id)
      return 'HAS_DEPENDENCIES' if dependencies?(product)

      nil
    end

    def dependencies?(product)
      product.company_products.exists? || product.reviews.exists? || product.favorites.exists? ||
        product.product_price_histories.exists?
    end

    def start_rollback
      return if @run.status == 'rollback_pending'

      raise Error.new('RUN_NOT_ROLLBACKABLE', "Execução em estado #{@run.status}") unless
        CatalogIngestionRun::ROLLBACKABLE.include?(@run.status)

      transition('rollback_pending')
    end

    def mark_blocked
      plan[:blocked].each do |entry|
        item = entry[:item]
        settle(item, 'rollback_blocked', entry[:reason]) unless item.status == 'rollback_blocked' &&
                                                                item.error_code == entry[:reason]
      end
    end

    # Revalida sob lock do produto antes de arquivar via modelo (callbacks preservados).
    def archive(item)
      Product.transaction(requires_new: true) do
        item.product.lock!
        reason = blocking_reason(item.reload)
        next settle(item, 'rollback_blocked', reason) if reason

        item.product.update!(status: 'archived')
        settle(item, 'rolled_back', nil)
      end
    end

    def settle(item, status, error_code)
      from = item.status
      item.update!(status: status, error_code: error_code)
      LedgerEvent.record!(run: @run, item: item, actor: @actor, action: 'rollback_item', from_status: from,
                          to_status: status, reason: @reason, correlation_id: @correlation_id,
                          metadata: { error_code: error_code }.compact)
      status
    end

    def finish(results)
      blocked = results.count('rollback_blocked') + plan[:blocked].size
      transition(blocked.zero? ? 'rolled_back' : 'rollback_partial')
      @run.refresh_counters!
      { run: @run, rolled_back: results.count('rolled_back'), blocked: blocked }
    end

    def transition(status)
      from = @run.status
      @run.update!(status: status)
      LedgerEvent.record!(run: @run, action: 'run_status', actor: @actor, from_status: from, to_status: status,
                          reason: @reason, correlation_id: @correlation_id)
    end
  end
end
