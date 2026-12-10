# frozen_string_literal: true

module MissionControl
  # O worker reautoriza tudo no momento da execução: flags, kill switch, ator ainda admin e operador
  # declarado, aprovação dentro do TTL e status do lote. Nada é confiado ao estado do enfileiramento.
  class BulkBatchWorker < ApplicationJob
    queue_as :default

    def perform(batch_id, actor_id)
      batch = MissionControlBulkBatch.find_by(id: batch_id)
      actor = User.find_by(id: actor_id)
      return unless batch && actor

      BulkEngine.process_batch!(batch: batch, actor: actor)
    rescue BulkGovernance::Blocked, BulkEngine::Denied, BulkEngine::Conflict => e
      code = e.respond_to?(:code) ? e.code : e.class.name.demodulize.upcase
      AuditLogger.log!(action: 'bulk.worker_refused', actor: actor, resource: batch, risk_tier: 'R2',
                       status: 'blocked', details: { code: code })
    end
  end
end
