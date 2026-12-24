# Ledger persistente da ingestão de catálogo (ADR-01): fonte de verdade de execução,
# lote, item, identidade de origem e eventos. Aditiva e reversível; não altera products.
class CreateCatalogIngestionLedger < ActiveRecord::Migration[7.0]
  RUN_STATUSES = %w[approved applying partial completed failed rollback_pending rolled_back rollback_partial].freeze
  BATCH_STATUSES = %w[running completed partial interrupted].freeze
  ITEM_STATUSES = %w[pending created already_applied conflict failed rolled_back rollback_blocked].freeze

  def change
    create_table :catalog_ingestion_runs, id: :uuid do |t|
      t.string :source_system, null: false
      t.string :schema_version, null: false
      t.string :plan_sha256, null: false, limit: 64
      t.string :dataset_sha256, null: false, limit: 64
      t.string :template_schema_digest, null: false, limit: 64
      t.string :decisions_sha256, limit: 64
      t.string :environment_key, null: false
      t.string :status, null: false
      t.references :approved_by, null: false, foreign_key: { to_table: :admin_users }
      t.text :approval_reason, null: false
      t.datetime :approved_at, null: false
      t.jsonb :counters, null: false, default: {}
      t.timestamps
    end
    add_index :catalog_ingestion_runs, %i[plan_sha256 environment_key], unique: true,
                                                                       name: 'idx_catalog_runs_plan_environment'
    add_check_constraint :catalog_ingestion_runs, status_check(RUN_STATUSES), name: 'catalog_runs_status_allowed'

    create_table :catalog_ingestion_batches do |t|
      t.references :run, null: false, type: :uuid, foreign_key: { to_table: :catalog_ingestion_runs }
      t.integer :sequence, null: false
      t.string :status, null: false
      t.references :actor, null: false, foreign_key: { to_table: :admin_users }
      t.text :reason, null: false
      t.integer :requested_limit, null: false
      t.datetime :started_at, null: false
      t.datetime :finished_at
      t.timestamps
    end
    add_index :catalog_ingestion_batches, %i[run_id sequence], unique: true
    add_check_constraint :catalog_ingestion_batches, status_check(BATCH_STATUSES), name: 'catalog_batches_status_allowed'
    add_check_constraint :catalog_ingestion_batches, 'requested_limit BETWEEN 1 AND 100',
                         name: 'catalog_batches_limit_range'

    create_table :catalog_ingestion_items do |t|
      t.references :run, null: false, type: :uuid, foreign_key: { to_table: :catalog_ingestion_runs }
      t.references :batch, foreign_key: { to_table: :catalog_ingestion_batches }
      t.integer :position, null: false
      t.string :source_id, null: false
      t.string :sku, null: false
      t.string :payload_sha256, null: false, limit: 64
      t.references :product, foreign_key: true
      t.string :status, null: false, default: 'pending'
      t.boolean :created_by_run, null: false, default: false
      t.datetime :product_updated_at_snapshot, precision: 6
      t.string :error_code
      t.boolean :retryable, null: false, default: false
      t.integer :attempts, null: false, default: 0
      t.timestamps
    end
    add_index :catalog_ingestion_items, %i[run_id source_id], unique: true
    add_index :catalog_ingestion_items, %i[run_id position], unique: true
    add_index :catalog_ingestion_items, %i[run_id status]
    add_check_constraint :catalog_ingestion_items, status_check(ITEM_STATUSES), name: 'catalog_items_status_allowed'
    add_check_constraint :catalog_ingestion_items, "status <> 'created' OR product_id IS NOT NULL",
                         name: 'catalog_items_created_requires_product'

    create_table :catalog_source_identities do |t|
      t.string :source_system, null: false
      t.string :source_id, null: false
      t.references :product, null: false, foreign_key: true, index: { unique: true }
      t.string :fingerprint_sha256, null: false, limit: 64
      t.references :created_by_run, null: false, type: :uuid, foreign_key: { to_table: :catalog_ingestion_runs }
      t.timestamps
    end
    add_index :catalog_source_identities, %i[source_system source_id], unique: true,
                                                                       name: 'idx_catalog_source_identity_unique'

    create_table :catalog_ingestion_events do |t|
      t.references :run, null: false, type: :uuid, foreign_key: { to_table: :catalog_ingestion_runs }
      t.references :batch, foreign_key: { to_table: :catalog_ingestion_batches }
      t.references :item, foreign_key: { to_table: :catalog_ingestion_items }
      t.references :actor, foreign_key: { to_table: :admin_users }
      t.string :action, null: false
      t.string :from_status
      t.string :to_status
      t.text :reason
      t.string :correlation_id, null: false
      t.jsonb :metadata, null: false, default: {}
      t.datetime :created_at, null: false
    end
    add_index :catalog_ingestion_events, %i[run_id created_at]
    add_index :catalog_ingestion_events, :correlation_id
  end

  private

  def status_check(statuses)
    "status IN (#{statuses.map { |s| connection.quote(s) }.join(', ')})"
  end
end
