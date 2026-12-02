# frozen_string_literal: true

class CreateMissionControlBulkBatches < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_bulk_batches do |t|
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.references :approved_by, null: true, foreign_key: { to_table: :users }
      t.string :operation, null: false, limit: 120
      t.string :source_format, null: false, limit: 10
      t.string :status, null: false, default: 'validated', limit: 30
      t.string :batch_digest, null: false, limit: 64
      t.integer :total_items, null: false, default: 0
      t.integer :processed_items, null: false, default: 0
      t.integer :succeeded_items, null: false, default: 0
      t.integer :failed_items, null: false, default: 0
      t.integer :duplicate_items, null: false, default: 0
      t.integer :chunk_size, null: false, default: 50
      t.integer :max_concurrency, null: false, default: 2
      t.string :approval_reason, limit: 500
      t.datetime :approved_at
      t.datetime :started_at
      t.datetime :finished_at
      t.jsonb :report, null: false, default: {}
      t.timestamps
    end

    add_index :mission_control_bulk_batches, :batch_digest, unique: true
    add_index :mission_control_bulk_batches, :status
    add_check_constraint :mission_control_bulk_batches,
                         "source_format IN ('csv', 'json')",
                         name: 'chk_mc_bulk_format'
    add_check_constraint :mission_control_bulk_batches,
                         "status IN ('validated', 'previewed', 'approved', 'queued', 'running', 'paused', 'completed', 'completed_with_errors', 'cancelled', 'failed', 'rolled_back')",
                         name: 'chk_mc_bulk_status'

    create_table :mission_control_bulk_items do |t|
      t.references :mission_control_bulk_batch, null: false, foreign_key: true, index: { name: 'idx_mc_bulk_items_batch' }
      t.integer :row_number, null: false
      t.string :idempotency_key, null: false, limit: 128
      t.bigint :target_id
      t.jsonb :payload, null: false, default: {}
      t.jsonb :diff_preview, null: false, default: []
      t.string :status, null: false, default: 'pending', limit: 20
      t.string :error_code, limit: 60
      t.text :error_message
      t.jsonb :before_state, null: false, default: {}
      t.jsonb :after_state, null: false, default: {}
      t.datetime :processed_at
      t.timestamps
    end

    add_index :mission_control_bulk_items, %i[mission_control_bulk_batch_id idempotency_key],
              unique: true, name: 'idx_mc_bulk_items_idempotency'
    add_index :mission_control_bulk_items, %i[mission_control_bulk_batch_id status],
              name: 'idx_mc_bulk_items_status'
    add_check_constraint :mission_control_bulk_items,
                         "status IN ('pending', 'duplicate', 'invalid', 'succeeded', 'failed', 'skipped', 'compensated')",
                         name: 'chk_mc_bulk_items_status'
  end
end
