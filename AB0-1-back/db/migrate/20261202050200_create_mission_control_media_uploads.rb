# frozen_string_literal: true

class CreateMissionControlMediaUploads < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_media_uploads do |t|
      t.references :uploaded_by, null: false, foreign_key: { to_table: :users }
      t.references :blob, null: true, foreign_key: { to_table: :active_storage_blobs }
      t.string :filename, null: false, limit: 255
      t.string :content_type, null: false, limit: 120
      t.bigint :byte_size, null: false
      t.string :checksum_sha256, null: false, limit: 64
      t.integer :width
      t.integer :height
      t.string :target_type, limit: 80
      t.bigint :target_id
      t.string :attachment_name, limit: 80
      t.string :status, null: false, default: 'staged', limit: 30
      t.string :quarantine_reason, limit: 255
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end

    add_index :mission_control_media_uploads, :checksum_sha256
    add_index :mission_control_media_uploads, %i[target_type target_id], name: 'idx_mc_media_target'
    add_index :mission_control_media_uploads, :status
    add_check_constraint :mission_control_media_uploads,
                         "status IN ('staged', 'validated', 'quarantined', 'attached', 'deleted')",
                         name: 'chk_mc_media_status'
  end
end

