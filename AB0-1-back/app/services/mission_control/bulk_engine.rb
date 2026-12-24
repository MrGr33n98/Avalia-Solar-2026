# frozen_string_literal: true

require 'csv'
require 'digest'

module MissionControl
  # Persistent Bulk Operations Engine:
  # IMPORT -> VALIDATION -> DEDUPLICATION -> DRY-RUN -> PERSISTENT BATCH PLAN ->
  # HUMAN APPROVAL -> QUEUED EXECUTION -> ITEM-LEVEL RECEIPTS -> RECONCILIATION -> FINAL REPORT
  class BulkEngine
    class InvalidBatch < StandardError; end
    class Conflict < StandardError; end
    class Denied < StandardError; end

    MAX_ROWS = 10_000
    MAX_BYTES = 10 * 1024 * 1024

    def self.create_and_preview!(actor:, operation:, source_format:, raw_payload:, chunk_size: 50, max_concurrency: 2)
      raise Denied unless actor&.admin?

      BulkGovernance.ensure_stage!(:preview)
      raise InvalidBatch unless %w[csv json].include?(source_format.to_s)
      raise InvalidBatch unless raw_payload.is_a?(String) && raw_payload.bytesize.between?(1, MAX_BYTES)
      raise InvalidBatch unless TypedAdapters.supported?(operation)

      spec = TypedAdapters.spec(operation)
      raise Denied if RiskPolicy.blocked?(spec[:risk_tier])

      rows = parse_rows(source_format, raw_payload, operation)
      raise InvalidBatch if rows.empty? || rows.length > MAX_ROWS

      batch_digest = Digest::SHA256.hexdigest(
        Mcp::CanonicalPayloadService.to_canonical_json('operation' => operation, 'format' => source_format, 'rows' => rows)
      )

      existing = MissionControlBulkBatch.find_by(batch_digest: batch_digest)
      return existing if existing

      MissionControlBulkBatch.transaction do
        batch = MissionControlBulkBatch.create!(
          created_by: actor,
          operation: operation,
          source_format: source_format,
          status: 'previewed',
          batch_digest: batch_digest,
          total_items: rows.length,
          chunk_size: chunk_size.to_i.clamp(1, 500),
          max_concurrency: max_concurrency.to_i.clamp(1, 10)
        )

        seen_keys = {}
        dup_count = 0
        invalid_count = 0

        rows.each_with_index do |row_hash, idx|
          row_num = idx + 1
          input = row_hash.merge('operation' => operation)
          id_key = spec[:id_key]
          dedup_token = id_key && input[id_key] ? "#{operation}:#{input[id_key]}" : Digest::SHA256.hexdigest(input.sort.to_json)
          idem_key = Digest::SHA256.hexdigest("#{batch_digest}:#{row_num}:#{dedup_token}")

          if seen_keys.key?(dedup_token)
            dup_count += 1
            batch.mission_control_bulk_items.create!(
              row_number: row_num, idempotency_key: idem_key, target_id: input[id_key],
              payload: input, status: 'duplicate', error_code: 'DUPLICATE_IN_BATCH',
              error_message: "Duplicate of row #{seen_keys[dedup_token]}"
            )
            next
          end
          seen_keys[dedup_token] = row_num

          begin
            TypedAdapters.validate_input!(input)
            record = id_key ? TypedAdapters.record(operation, input.fetch(id_key)) : nil
            changes = TypedAdapters.changes(record, input)
            batch.mission_control_bulk_items.create!(
              row_number: row_num, idempotency_key: idem_key, target_id: record&.id,
              payload: input, diff_preview: changes, status: 'pending'
            )
          rescue TypedAdapters::Invalid, ActiveRecord::RecordNotFound => e
            invalid_count += 1
            batch.mission_control_bulk_items.create!(
              row_number: row_num, idempotency_key: idem_key, target_id: input[id_key],
              payload: input, status: 'invalid', error_code: 'VALIDATION_FAILED',
              error_message: e.message.presence || 'Schema or domain precondition failed'
            )
          end
        end

        batch.update!(
          duplicate_items: dup_count,
          report: {
            total_rows: rows.length,
            ready_items: rows.length - dup_count - invalid_count,
            duplicate_items: dup_count,
            invalid_items: invalid_count
          }
        )
        AuditLogger.log!(action: 'bulk.preview', actor: actor, resource: batch, risk_tier: spec[:risk_tier],
                         details: batch.report)
        batch
      end
    end

    REAPPROVABLE_STATUSES = %w[approved paused completed_with_errors].freeze

    # Aprovação inicial (previewed -> approved) ou renovação de uma aprovação expirada, sem mudar o status.
    def self.approve!(batch:, actor:, expected_digest:, reason:, password: nil, otp: nil)
      raise Denied unless actor&.admin?

      BulkGovernance.ensure_stage!(:approve)
      BulkGovernance.approver_user!(actor, batch)
      raise Conflict unless batch.batch_digest == expected_digest
      raise Conflict unless batch.status == 'previewed' ||
                            (REAPPROVABLE_STATUSES.include?(batch.status) && BulkGovernance.approval_expired?(batch))
      raise InvalidBatch unless reason.is_a?(String) && reason.strip.present? && reason.length <= 500

      risk_tier = TypedAdapters.spec(batch.operation)[:risk_tier]
      BulkGovernance.verify_mfa!(risk_tier: risk_tier, password: password, otp: otp, actor: actor)

      batch.with_lock do
        status = batch.status == 'previewed' ? 'approved' : batch.status
        batch.update!(status: status, approved_by: actor, approval_reason: reason.strip, approved_at: Time.current)
      end
      AuditLogger.log!(action: 'bulk.approve', actor: actor, resource: batch, risk_tier: risk_tier,
                       details: { batch_digest: expected_digest, reason: reason.strip,
                                  expires_at: (batch.approved_at + BulkGovernance.approval_ttl).iso8601 })
      batch
    end

    def self.ensure_executable!(batch:, actor:)
      raise Denied unless actor&.admin?

      BulkGovernance.ensure_stage!(:execute)
      BulkGovernance.executor_user!(actor, batch)
      raise BulkGovernance::Blocked, 'APPROVAL_EXPIRED' if BulkGovernance.approval_expired?(batch)

      BulkGovernance.approval_still_valid!(batch)
    end

    def self.execute!(batch:, actor:, async: false)
      ensure_executable!(batch: batch, actor: actor)
      raise Conflict unless %w[approved paused queued].include?(batch.status)

      if async
        batch.with_lock do
          raise Conflict unless %w[approved paused].include?(batch.status)

          batch.update!(status: 'queued')
        end
        AuditLogger.log!(action: 'bulk.enqueue', actor: actor, resource: batch, risk_tier: 'R2',
                         details: { batch_digest: batch.batch_digest })
        MissionControl::BulkBatchWorker.perform_later(batch.id, actor.id)
        return batch
      end

      process_batch!(batch: batch, actor: actor)
    end

    # Reivindica o lote atomicamente: dois workers/requests nunca processam o mesmo lote ao mesmo tempo.
    def self.claim!(batch)
      batch.with_lock do
        raise Conflict unless %w[approved paused queued].include?(batch.status)

        batch.update!(status: 'running', started_at: batch.started_at || Time.current)
      end
    end

    def self.process_batch!(batch:, actor:)
      ensure_executable!(batch: batch, actor: actor)
      admin = BulkGovernance.operator_admin!
      claim!(batch)
      AuditLogger.log!(action: 'bulk.execute_start', actor: actor, resource: batch, risk_tier: 'R2',
                       details: { batch_digest: batch.batch_digest })

      loop do
        batch.reload
        break if %w[paused cancelled].include?(batch.status)

        chunk = batch.mission_control_bulk_items.where(status: 'pending').order(:row_number).limit(batch.chunk_size).to_a
        break if chunk.empty?

        chunk.each do |item|
          break if BulkGovernance.kill_switch?

          process_item!(batch: batch, item: item, admin: admin)
        end
        next unless BulkGovernance.kill_switch?

        batch.update!(status: 'paused')
        AuditLogger.log!(action: 'bulk.kill_switch_pause', actor: actor, resource: batch, risk_tier: 'R2',
                         status: 'blocked')
        break
      end

      reconcile!(batch).tap do |result|
        AuditLogger.log!(action: 'bulk.execute_finish', actor: actor, resource: result, risk_tier: 'R2',
                         details: result.report.slice('succeeded_items', 'failed_items', 'pending_items',
                                                      'receipts_digest', 'reconciliation'))
      end
    end

    def self.process_item!(batch:, item:, admin:)
      return if item.status == 'succeeded'

      operation = batch.operation
      spec = TypedAdapters.spec(operation)
      id_key = spec[:id_key]
      input = item.payload

      ActiveRecord::Base.transaction do
        # Idempotência sob concorrência: só um processo aplica um item pendente.
        item.lock!
        next unless item.status == 'pending'

        record = id_key ? TypedAdapters.record(operation, input.fetch(id_key), lock: true) : nil
        before_state = record ? SecretRedactor.redact_hash(record.attributes) : {}
        planned = TypedAdapters.changes(record, input)
        applied = TypedAdapters.apply!(record, input, planned, admin: admin)
        target = applied.respond_to?(:id) ? applied : record
        after_state = target ? SecretRedactor.redact_hash(target.reload.attributes) : {}

        item.update!(
          status: 'succeeded', target_id: target&.id,
          before_state: before_state, after_state: after_state, processed_at: Time.current
        )
        if target&.id
          MissionControlSnapshot.create!(
            mission_control_bulk_item: item, record_type: spec[:model_name],
            record_id: target.id, reversibility: spec[:reversibility],
            before_state: before_state, after_state: after_state, recorded_updated_at: target.updated_at
          )
        end
      end
    rescue StandardError => e
      item.update!(status: 'failed', error_code: e.class.name.demodulize.upcase,
                   error_message: e.message.to_s.slice(0, 500), processed_at: Time.current)
      MissionControlDeadLetter.find_or_create_by!(idempotency_key: "bulk_item:#{item.idempotency_key}") do |dlq|
        dlq.source_type = 'bulk_item'
        dlq.source_id = item.id
        dlq.operation = operation
        dlq.payload = item.payload
        dlq.error_class = e.class.name
        dlq.error_message = e.message.to_s.slice(0, 500)
        dlq.next_retry_at = 5.minutes.from_now
      end
    end

    def self.reconcile!(batch)
      batch.reload
      succeeded = batch.mission_control_bulk_items.where(status: 'succeeded').count
      failed = batch.mission_control_bulk_items.where(status: 'failed').count
      pending = batch.mission_control_bulk_items.where(status: 'pending').count
      processed = succeeded + failed
      receipts = receipts_for(batch)

      final_status = if %w[paused cancelled].include?(batch.status)
                       batch.status
                     elsif pending.zero? && failed.zero?
                       'completed'
                     elsif pending.zero?
                       'completed_with_errors'
                     else
                       batch.status
                     end

      batch.update!(
        status: final_status,
        processed_items: processed,
        succeeded_items: succeeded,
        failed_items: failed,
        finished_at: (%w[completed completed_with_errors cancelled].include?(final_status) ? Time.current : nil),
        report: batch.report.merge(
          succeeded_items: succeeded,
          failed_items: failed,
          pending_items: pending,
          receipts_digest: receipts[:digest],
          reconciliation: verify_targets(batch),
          reconciled_at: Time.current.iso8601
        )
      )
      batch
    end

    # Recibo determinístico do lote: um hash por item processado (chave de idempotência, status,
    # alvo e estado final) e um hash do conjunto, que permite auditar o que foi aplicado.
    def self.receipts_for(batch)
      rows = batch.mission_control_bulk_items.where(status: %w[succeeded failed compensated]).order(:row_number)
                  .pluck(:idempotency_key, :status, :target_id, :after_state)
      receipts = rows.map do |key, status, target_id, after_state|
        Digest::SHA256.hexdigest(Mcp::CanonicalPayloadService.to_canonical_json(
                                   'idempotency_key' => key, 'status' => status,
                                   'target_id' => target_id, 'after_state' => after_state || {}
                                 ))
      end
      { count: receipts.size, digest: Digest::SHA256.hexdigest(receipts.join("\n")) }
    end

    # Reconciliação: confirma que cada item aplicado aponta para um registro que existe.
    def self.verify_targets(batch)
      spec = TypedAdapters.spec(batch.operation)
      model = Adapters::Catalog::MODEL_MAP.fetch(spec[:model_name]).call
      ids = batch.mission_control_bulk_items.where(status: 'succeeded').where.not(target_id: nil).pluck(:target_id)
      found = ids.empty? ? 0 : model.where(id: ids).count
      { verified: found, missing: ids.uniq.size - found }
    end

    # Pausar e cancelar são sempre permitidos a admins (inclusive com kill switch): só reduzem risco.
    def self.pause!(batch:, actor:)
      raise Denied unless actor&.admin?

      batch.with_lock do
        raise Conflict unless %w[running queued approved].include?(batch.status)

        batch.update!(status: 'paused')
      end
      AuditLogger.log!(action: 'bulk.pause', actor: actor, resource: batch, risk_tier: 'R1')
      batch
    end

    def self.resume!(batch:, actor:)
      ensure_executable!(batch: batch, actor: actor)
      raise Conflict unless batch.status == 'paused'

      AuditLogger.log!(action: 'bulk.resume', actor: actor, resource: batch, risk_tier: 'R2')
      execute!(batch: batch, actor: actor, async: false)
    end

    def self.cancel!(batch:, actor:)
      raise Denied unless actor&.admin?

      batch.with_lock do
        raise Conflict if %w[completed rolled_back cancelled running].include?(batch.status)

        batch.update!(status: 'cancelled', finished_at: Time.current)
      end
      AuditLogger.log!(action: 'bulk.cancel', actor: actor, resource: batch, risk_tier: 'R1')
      batch
    end

    def self.retry_failed!(batch:, actor:)
      ensure_executable!(batch: batch, actor: actor)

      batch.with_lock do
        raise Conflict unless %w[completed_with_errors paused].include?(batch.status)

        batch.mission_control_bulk_items.where(status: 'failed')
             .update_all(status: 'pending', error_code: nil, error_message: nil, updated_at: Time.current)
        batch.update!(status: 'approved')
      end
      AuditLogger.log!(action: 'bulk.retry_failed', actor: actor, resource: batch, risk_tier: 'R2')
      execute!(batch: batch, actor: actor, async: false)
    end

    ROLLBACK_SOURCE_STATUSES = %w[completed completed_with_errors paused cancelled].freeze
    IMMUTABLE_COLUMNS = %w[id created_at updated_at].freeze

    # Rollback homologável do lote: desfaz, em ordem reversa, cada item aplicado a partir do snapshot.
    # Nunca sobrescreve um registro alterado depois do lote (stale), nunca restaura valor redigido e
    # nunca apaga um registro criado que já tenha dependentes.
    def self.rollback!(batch:, actor:, expected_digest:, reason:, password: nil, otp: nil)
      raise Denied unless actor&.admin?

      BulkGovernance.ensure_stage!(:rollback)
      BulkGovernance.executor_user!(actor, batch)
      raise Conflict unless batch.batch_digest == expected_digest && ROLLBACK_SOURCE_STATUSES.include?(batch.status)
      raise InvalidBatch unless reason.is_a?(String) && reason.strip.present? && reason.length <= 500

      spec = TypedAdapters.spec(batch.operation)
      raise Conflict if spec[:reversibility] == 'irreversible_external'

      BulkGovernance.verify_mfa!(risk_tier: 'R3', password: password, otp: otp, actor: actor)
      model = Adapters::Catalog::MODEL_MAP.fetch(spec[:model_name]).call
      outcome = Hash.new(0)
      items = batch.mission_control_bulk_items.where(status: 'succeeded').order(row_number: :desc).to_a
      items.each { |item| outcome[rollback_item!(item, model)] += 1 }

      final = outcome.keys.all?('compensated') ? 'rolled_back' : batch.status
      batch.update!(status: final, report: batch.report.merge(
        rollback: outcome.merge('reason' => reason.strip, 'at' => Time.current.iso8601),
        receipts_digest: receipts_for(batch)[:digest]
      ))
      AuditLogger.log!(action: 'bulk.rollback', actor: actor, resource: batch, risk_tier: 'R3',
                       details: { outcome: outcome, batch_digest: expected_digest, reason: reason.strip })
      batch
    end

    def self.rollback_item!(item, model)
      snapshot = MissionControlSnapshot.find_by(mission_control_bulk_item: item)
      return 'no_snapshot' unless snapshot

      ActiveRecord::Base.transaction do
        record = model.lock.find_by(id: snapshot.record_id)
        next 'missing' unless record
        next 'stale' if stale?(record, snapshot)

        if snapshot.before_state.blank?
          next 'has_dependents' if dependents?(record)

          record.destroy!
        else
          restore = snapshot.before_state.reject do |key, value|
            IMMUTABLE_COLUMNS.include?(key) || value == '[REDACTED]' || !record.has_attribute?(key) ||
              snapshot.after_state[key] == value
          end
          changed_redacted = snapshot.before_state.any? do |key, value|
            value == '[REDACTED]' && snapshot.after_state[key] != value
          end
          next 'redacted_field' if changed_redacted

          record.update!(restore)
        end
        item.update!(status: 'compensated')
        'compensated'
      end
    end

    def self.stale?(record, snapshot)
      return false unless snapshot.recorded_updated_at

      record.updated_at.utc.iso8601(6) != snapshot.recorded_updated_at.utc.iso8601(6)
    end

    def self.dependents?(record)
      record.class.reflect_on_all_associations.any? do |assoc|
        next false unless %i[has_many has_one].include?(assoc.macro) && !assoc.through_reflection?

        relation = record.public_send(assoc.name)
        assoc.macro == :has_one ? relation.present? : relation.exists?
      end
    end

    def self.parse_rows(format, raw, operation)
      spec = TypedAdapters.spec(operation)
      id_key = spec[:id_key]

      if format.to_s == 'json'
        parsed = JSON.parse(raw)
        raise InvalidBatch unless parsed.is_a?(Array) && parsed.all? { |r| r.is_a?(Hash) }

        return parsed.map { |r| coerce_row_types(r, spec, id_key) }
      end

      csv_rows = CSV.parse(raw, headers: true)
      csv_rows.map { |row| coerce_row_types(row.to_h.compact, spec, id_key) }
    rescue JSON::ParserError, CSV::MalformedCSVError
      raise InvalidBatch
    end

    def self.coerce_row_types(row, spec, id_key)
      coerced = {}
      row.each do |k, v|
        key = k.to_s.strip
        next if v.nil? || (v.is_a?(String) && v.strip.empty?)

        if key == id_key
          coerced[key] = v.is_a?(Integer) ? v : Integer(v.to_s.strip, 10)
        elsif (rules = spec[:schema][key.to_sym])
          coerced[key] = coerce_value(v, rules[:type])
        else
          coerced[key] = v
        end
      end
      coerced
    rescue ArgumentError, TypeError
      raise InvalidBatch
    end

    def self.coerce_value(v, type)
      case type
      when :integer then v.is_a?(Integer) ? v : Integer(v.to_s.strip, 10)
      when :number then v.is_a?(Numeric) ? v : Float(v.to_s.strip)
      when :boolean then v.is_a?(TrueClass) || v.is_a?(FalseClass) ? v : v.to_s.strip.downcase == 'true'
      when :int_array then v.is_a?(Array) ? v.map { |x| Integer(x, 10) } : v.to_s.split(',').map { |x| Integer(x.strip, 10) }
      when :string_array then v.is_a?(Array) ? v.map(&:to_s) : v.to_s.split(',').map(&:strip)
      else v.is_a?(String) ? v.strip : v.to_s.strip
      end
    end
  end
end

