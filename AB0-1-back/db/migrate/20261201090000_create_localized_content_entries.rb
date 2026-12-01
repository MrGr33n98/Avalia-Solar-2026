class CreateLocalizedContentEntries < ActiveRecord::Migration[7.0]
  def change
    create_table :localized_content_entries do |t|
      t.string :entity_type, null: false
      t.bigint :entity_id, null: false
      t.string :field, null: false
      t.string :locale, null: false
      t.string :source_digest, null: false
      t.text :translated_text, null: false
      t.string :status, null: false, default: 'draft'
      t.string :provider, null: false, default: 'manual'
      t.string :reviewed_by
      t.datetime :reviewed_at
      t.timestamps
    end
    add_index :localized_content_entries, %i[entity_type entity_id field locale source_digest],
              unique: true, name: 'idx_localized_content_source'
    add_index :localized_content_entries, %i[locale status entity_type], name: 'idx_localized_content_review'
    add_check_constraint :localized_content_entries,
                         "locale IN ('en', 'es', 'pt-PT', 'zh-CN')", name: 'localized_content_locale'
    add_check_constraint :localized_content_entries,
                         "status IN ('draft', 'published', 'revoked')", name: 'localized_content_status'
  end
end
