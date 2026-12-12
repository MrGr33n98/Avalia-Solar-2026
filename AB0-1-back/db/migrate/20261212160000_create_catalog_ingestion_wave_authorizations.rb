# Autorização de curta duração emitida após MFA do aprovador, para um operador e conjunto exato de itens.
class CreateCatalogIngestionWaveAuthorizations < ActiveRecord::Migration[7.0]
  def change
    create_table :catalog_ingestion_wave_authorizations do |t|
      t.references :run, null: false, type: :uuid, foreign_key: { to_table: :catalog_ingestion_runs }
      t.references :approver, null: false, foreign_key: { to_table: :admin_users }
      t.references :operator, null: false, foreign_key: { to_table: :admin_users }
      t.references :revoked_by, foreign_key: { to_table: :admin_users }
      t.string :environment_key, null: false
      t.string :plan_sha256, null: false, limit: 64
      t.string :token_digest, null: false, limit: 64
      t.jsonb :source_ids, null: false, default: []
      t.jsonb :allowed_actions, null: false, default: %w[apply resume]
      t.integer :use_count, null: false, default: 0
      t.datetime :expires_at, null: false
      t.datetime :claimed_at
      t.datetime :revoked_at
      t.datetime :last_used_at
      t.timestamps
    end
    add_index :catalog_ingestion_wave_authorizations, :token_digest, unique: true,
              name: 'idx_catalog_wave_authorizations_token'
    add_index :catalog_ingestion_wave_authorizations, %i[run_id expires_at],
              name: 'idx_catalog_wave_authorizations_run_expiry'
    add_check_constraint :catalog_ingestion_wave_authorizations,
                         'jsonb_typeof(source_ids) = \'array\' AND jsonb_array_length(source_ids) BETWEEN 1 AND 100',
                         name: 'catalog_wave_authorizations_source_count'
    add_check_constraint :catalog_ingestion_wave_authorizations, 'use_count >= 0',
                         name: 'catalog_wave_authorizations_use_count'
  end
end
