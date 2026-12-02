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

    def self.approve!(batch:, actor:, expected_digest:, reason:, password: nil, otp: nil)
      raise Denied unless actor&.admin?
      raise Conflict unless batch.batch_digest == expected_digest && batch.status == 'previewed'
      raise InvalidBatch unless reason.is_a?(String) && reason.strip.present? && reason.length <= 500

      if ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] == 'true'
        admin = AdminUser.find_by(id: ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'])
        raise Denied unless admin && LocalOperatorMfa.consume!(admin: admin, password: password.to_s, otp: otp.to_s)
      end

      batch.update!(status: 'approved', approved_by: actor, approval_reason: reason.strip, approved_at: Time.current)
      AuditLogger.log!(action: 'bulk.approve', actor: actor, resource: batch, risk_tier: 'R3',
                       details: { batch_digest: expected_digest, reason: reason.strip })
      batch
    end

    def self.execute!(batch:, actor:, async: false)
      raise Denied unless actor&.admin?
      raise Conflict unless %w[approved paused queued].include?(batch.status)

      if async
        batch.update!(status: 'queued')
        MissionControl::BulkBatchWorker.perform_later(batch.id, actor.id)
        return batch
      end

      process_batch!(batch: batch, actor: actor)
    end

    def self.process_batch!(batch:, actor:)
      admin = AdminUser.find_by(id: ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID']) || AdminUser.first
      batch.update!(status: 'running', started_at: batch.started_at || Time.current)

      loop do
        batch.reload
        break if %w[paused cancelled].include?(batch.status)

        chunk = batch.mission_control_bulk_items.where(status: 'pending').order(:row_number).limit(batch.chunk_size).to_a
        break if chunk.empty?

        chunk.each do |item|
          process_item!(batch: batch, item: item, admin: admin)
        end
      end

      reconcile!(batch)
    end

    def self.process_item!(batch:, item:, admin:)
      return if item.status == 'succeeded'

      operation = batch.operation
      spec = TypedAdapters.spec(operation)
      id_key = spec[:id_key]
      input = item.payload

      ActiveRecord::Base.transaction do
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
          reconciled_at: Time.current.iso8601
        )
      )
      batch
    end

    def self.pause!(batch:, actor:)
      raise Denied unless actor&.admin?
      raise Conflict unless %w[running queued approved].include?(batch.status)

      batch.update!(status: 'paused')
      batch
    end

    def self.resume!(batch:, actor:)
      raise Denied unless actor&.admin?
      raise Conflict unless batch.status == 'paused'

      batch.update!(status: 'approved')
      execute!(batch: batch, actor: actor, async: false)
    end

    def self.cancel!(batch:, actor:)
      raise Denied unless actor&.admin?
      raise Conflict if %w[completed rolled_back cancelled].include?(batch.status)

      batch.update!(status: 'cancelled', finished_at: Time.current)
      batch
    end

    def self.retry_failed!(batch:, actor:)
      raise Denied unless actor&.admin?

      batch.mission_control_bulk_items.where(status: 'failed').update_all(status: 'pending', error_code: nil, error_message: nil)
      batch.update!(status: 'approved')
      execute!(batch: batch, actor: actor, async: false)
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

