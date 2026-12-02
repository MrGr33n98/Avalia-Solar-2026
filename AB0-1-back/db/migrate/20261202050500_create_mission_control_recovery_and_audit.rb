# frozen_string_literal: true

class CreateMissionControlRecoveryAndAudit < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_snapshots do |t|
      t.references :mission_control_execution, null: true, foreign_key: true, index: { name: 'idx_mc_snap_exec' }
      t.references :mission_control_bulk_item, null: true, foreign_key: true, index: { name: 'idx_mc_snap_bulk_item' }
      t.string :record_type, null: false, limit: 80
      t.bigint :record_id, null: false
      t.string :reversibility, null: false, default: 'compensatable', limit: 30
      t.jsonb :before_state, null: false, default: {}
      t.jsonb :after_state, null: false, default: {}
      t.datetime :recorded_updated_at
      t.timestamps
    end

    add_index :mission_control_snapshots, %i[record_type record_id], name: 'idx_mc_snapshots_record'
    add_check_constraint :mission_control_snapshots,
                         "reversibility IN ('transactional', 'compensatable', 'irreversible_external')",
                         name: 'chk_mc_snapshots_reversibility'

    create_table :mission_control_compensation_plans do |t|
      t.references :mission_control_execution, null: false, foreign_key: true, index: { name: 'idx_mc_comp_exec' }
      t.references :mission_control_snapshot, null: false, foreign_key: true, index: { name: 'idx_mc_comp_snap' }
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.references :approved_by, null: true, foreign_key: { to_table: :users }
      t.references :admin_user, null: true, foreign_key: true
      t.string :status, null: false, default: 'pending', limit: 30
      t.boolean :stale_record_detected, null: false, default: false
      t.jsonb :compensation_changes, null: false, default: []
      t.string :digest, null: false, limit: 64
      t.string :reason, limit: 500
      t.string :receipt_digest, limit: 64
      t.datetime :applied_at
      t.timestamps
    end

    add_index :mission_control_compensation_plans, :digest
    add_check_constraint :mission_control_compensation_plans,
                         "status IN ('pending', 'approved', 'applied', 'rejected', 'blocked_irreversible')",
                         name: 'chk_mc_comp_plans_status'

    create_table :mission_control_dead_letters do |t|
      t.string :source_type, null: false, limit: 40
      t.bigint :source_id, null: false
      t.string :idempotency_key, null: false, limit: 128
      t.string :operation, null: false, limit: 120
      t.jsonb :payload, null: false, default: {}
      t.string :error_class, limit: 120
      t.text :error_message
      t.integer :retry_count, null: false, default: 0
      t.integer :max_retries, null: false, default: 3
      t.datetime :next_retry_at
      t.string :status, null: false, default: 'pending', limit: 20
      t.references :resolved_by, null: true, foreign_key: { to_table: :users }
      t.datetime :resolved_at
      t.timestamps
    end

    add_index :mission_control_dead_letters, :idempotency_key, unique: true
    add_index :mission_control_dead_letters, :status
    add_check_constraint :mission_control_dead_letters,
                         "status IN ('pending', 'retrying', 'resolved', 'exhausted', 'cancelled')",
                         name: 'chk_mc_dlq_status'

    create_table :mission_control_audit_logs do |t|
      t.string :correlation_id, null: false, limit: 64
      t.string :actor_type, null: false, limit: 40
      t.bigint :actor_id
      t.string :action, null: false, limit: 120
      t.string :resource_type, limit: 80
      t.bigint :resource_id
      t.string :risk_tier, null: false, default: 'R0', limit: 10
      t.string :status, null: false, default: 'ok', limit: 30
      t.jsonb :details, null: false, default: {}
      t.string :ip_address, limit: 45
      t.timestamps
    end

    add_index :mission_control_audit_logs, :correlation_id, name: 'idx_mc_audit_correlation'
    add_index :mission_control_audit_logs, %i[action created_at], name: 'idx_mc_audit_action_at'
    add_index :mission_control_audit_logs, %i[resource_type resource_id], name: 'idx_mc_audit_resource'
  end
end
