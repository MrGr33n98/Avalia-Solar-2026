# frozen_string_literal: true

module MissionControl
  class BulkBatchWorker < ApplicationJob
    queue_as :default

    def perform(batch_id, actor_id)
      batch = MissionControlBulkBatch.find(batch_id)
      actor = User.find(actor_id)
      BulkEngine.process_batch!(batch: batch, actor: actor)
    end
  end
end

