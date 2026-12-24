module SolarPanelIngestion
  # Leitura R0 do ledger para status/audit; nunca expõe payload, PII ou credenciais.
  module LedgerReport
    module_function

    def status(run)
      { run_id: run.id, status: run.status, plan_sha256: run.plan_sha256, environment_key: run.environment_key,
        approved_at: run.approved_at&.iso8601, counts: run.item_counts,
        batches: run.batches.map { |b| batch_summary(b) },
        wave_authorizations: run.wave_authorizations.map { |authorization| authorization_summary(authorization) },
        processable_source_ids: run.items.processable.pluck(:source_id) }
    end

    def audit(run, limit: 500)
      events = run.events.limit(limit).map do |event|
        { at: event.created_at.iso8601(6), action: event.action, from: event.from_status, to: event.to_status,
          item_source_id: event.item&.source_id, batch_sequence: event.batch&.sequence,
          actor_id: event.actor_id, reason: event.reason, correlation_id: event.correlation_id,
          metadata: event.metadata }
      end
      { **status(run).except(:processable_source_ids), events: events, items: run.items.map { |i| item_summary(i) } }
    end

    def item_summary(item)
      { source_id: item.source_id, sku: item.sku, status: item.status, product_id: item.product_id,
        error_code: item.error_code, retryable: item.retryable }
    end

    def batch_summary(batch)
      { sequence: batch.sequence, status: batch.status, requested_limit: batch.requested_limit,
        actor_id: batch.actor_id, started_at: batch.started_at&.iso8601, finished_at: batch.finished_at&.iso8601,
        items: batch.items.group(:status).count }
    end

    def authorization_summary(authorization)
      { id: authorization.id, approver_id: authorization.approver_id, operator_id: authorization.operator_id,
        source_count: authorization.source_ids.length, allowed_actions: authorization.allowed_actions,
        expires_at: authorization.expires_at.iso8601, claimed_at: authorization.claimed_at&.iso8601,
        revoked_at: authorization.revoked_at&.iso8601, last_used_at: authorization.last_used_at&.iso8601,
        use_count: authorization.use_count, active: authorization.active? }
    end
  end
end
