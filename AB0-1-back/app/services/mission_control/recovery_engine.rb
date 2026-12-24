# frozen_string_literal: true

require 'digest'

module MissionControl
  # Snapshot, Compensation Plan (with MFA & stale detection), and Dead Letter Queue Recovery Engine.
  class RecoveryEngine
    class Denied < StandardError; end
    class Conflict < StandardError; end
    class Invalid < StandardError; end

    def self.preview_rollback!(execution:, actor:)
      raise Denied unless actor&.admin?

      snapshot = MissionControlSnapshot.find_by!(mission_control_execution: execution)
      if snapshot.reversibility == 'irreversible_external'
        plan = MissionControlCompensationPlan.create!(
          mission_control_execution: execution,
          mission_control_snapshot: snapshot,
          created_by: actor,
          status: 'blocked_irreversible',
          stale_record_detected: false,
          compensation_changes: [],
          digest: Digest::SHA256.hexdigest("blocked:#{execution.id}:#{snapshot.id}")
        )
        return plan
      end

      model_class = Adapters::Catalog::MODEL_MAP.fetch(snapshot.record_type) { raise Invalid }.call
      record = model_class.find(snapshot.record_id)
      stale = snapshot.recorded_updated_at.present? && record.updated_at.utc.iso8601(6) != snapshot.recorded_updated_at.utc.iso8601(6)

      plan_changes = execution.mission_control_change_plan.payload.fetch('changes', []).filter_map do |change|
        field = change['field']
        next unless record.has_attribute?(field)

        { 'field' => field, 'current' => record.read_attribute(field), 'restore_to' => snapshot.before_state[field] }
      end
      raise Invalid if plan_changes.empty?

      digest = BuildChangePlan.digest(
        'execution_id' => execution.id,
        'snapshot_id' => snapshot.id,
        'changes' => plan_changes
      )

      MissionControlCompensationPlan.create!(
        mission_control_execution: execution,
        mission_control_snapshot: snapshot,
        created_by: actor,
        status: 'pending',
        stale_record_detected: stale,
        compensation_changes: plan_changes,
        digest: digest
      )
    end

    # Aprovação: kill switch e segregação do Bulk Engine (ADR-0012); a aprovação tem validade (approved_at).
    def self.approve_rollback!(plan:, actor:, expected_digest:, reason:)
      raise Denied unless actor&.admin?

      BulkGovernance.kill_switch!
      BulkGovernance.approver_user!(actor, plan)
      raise Conflict unless plan.status == 'pending' && plan.digest == expected_digest
      raise Invalid unless reason.is_a?(String) && reason.strip.present? && reason.length <= 500

      plan.update!(status: 'approved', approved_by: actor, approved_at: Time.current, reason: reason.strip)
      AuditLogger.log!(action: 'recovery.rollback_approve', actor: actor, resource: plan, risk_tier: 'R4',
                       details: { digest: expected_digest, stale: plan.stale_record_detected })
      plan
    end

    # Aplicação: só onde ApplyChangePlan existe (dev/test); contrato do Bulk Engine — kill switch, operador
    # declarado ≠ aprovador, aprovação válida e não revogada, MFA R4 (OperatorMfa em produção) e lock do plano.
    def self.apply_rollback!(plan:, actor:, expected_digest:, password:, otp:, acknowledge_stale: false)
      raise Denied unless actor&.admin? && ApplyChangePlan.enabled?

      BulkGovernance.kill_switch!
      raise Conflict if plan.status == 'blocked_irreversible'
      raise Conflict unless plan.status == 'approved' && plan.digest == expected_digest
      raise Conflict if plan.stale_record_detected && !acknowledge_stale

      BulkGovernance.executor_user!(actor, plan)
      raise BulkGovernance::Blocked, 'APPROVAL_EXPIRED' if BulkGovernance.approval_expired?(plan)

      BulkGovernance.approval_still_valid!(plan)
      admin = BulkGovernance.verify_mfa!(risk_tier: 'R4', password: password, otp: otp, actor: actor)
      raise Denied unless admin

      snapshot = plan.mission_control_snapshot
      model_class = Adapters::Catalog::MODEL_MAP.fetch(snapshot.record_type) { raise Invalid }.call

      ActiveRecord::Base.transaction do
        plan.lock!
        raise Conflict unless plan.status == 'approved' && plan.digest == expected_digest

        record = model_class.lock.find(snapshot.record_id)
        restore_attrs = plan.compensation_changes.to_h { |c| [c.fetch('field'), c.fetch('restore_to')] }
        record.update!(restore_attrs)

        receipt_digest = Digest::SHA256.hexdigest("#{plan.digest}:#{Time.current.utc.iso8601(6)}")
        plan.update!(status: 'applied', admin_user: admin, receipt_digest: receipt_digest, applied_at: Time.current)

        task = plan.mission_control_execution.mission_control_change_plan.mission_control_assignment.mission_control_task
        if task.status == 'done'
          task.update!(status: 'compensated')
          MissionControlTaskEvent.create!(
            mission_control_task: task, actor: actor, task_version: task.lock_version,
            from_status: 'done', to_status: 'compensated', reason: "Compensated via plan #{plan.id}: #{plan.reason}"
          )
        end

        AuditLogger.log!(action: 'recovery.rollback_apply', actor: actor, resource: plan, risk_tier: 'R4',
                         details: { receipt_digest: receipt_digest, record_type: snapshot.record_type, record_id: snapshot.record_id })
        plan
      end
    end

    def self.retry_dead_letter!(dead_letter:, actor:)
      raise Denied unless actor&.admin?
      raise Conflict unless dead_letter.eligible_for_retry?
      if dead_letter.source_type == 'bulk_item'
        BulkEngine.ensure_executable!(batch: MissionControlBulkItem.find(dead_letter.source_id).mission_control_bulk_batch,
                                      actor: actor)
      end

      dead_letter.update!(
        status: 'retrying',
        retry_count: dead_letter.retry_count + 1,
        next_retry_at: (2**dead_letter.retry_count).minutes.from_now
      )

      if dead_letter.source_type == 'bulk_item'
        item = MissionControlBulkItem.find(dead_letter.source_id)
        admin = BulkGovernance.operator_admin!
        item.update!(status: 'pending', error_code: nil, error_message: nil)
        BulkEngine.process_item!(batch: item.mission_control_bulk_batch, item: item, admin: admin)
        BulkEngine.reconcile!(item.mission_control_bulk_batch)
        if item.reload.status == 'succeeded'
          dead_letter.update!(status: 'resolved', resolved_by: actor, resolved_at: Time.current)
        elsif dead_letter.retry_count >= dead_letter.max_retries
          dead_letter.update!(status: 'exhausted')
        end
      end

      AuditLogger.log!(action: 'recovery.retry_dlq', actor: actor, resource: dead_letter, risk_tier: 'R3',
                       details: { status: dead_letter.status, retry_count: dead_letter.retry_count })
      dead_letter
    end
  end
end

