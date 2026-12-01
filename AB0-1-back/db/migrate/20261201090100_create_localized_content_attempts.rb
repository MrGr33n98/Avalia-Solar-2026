class CreateLocalizedContentAttempts < ActiveRecord::Migration[7.0]
  def change
    create_table :localized_content_attempts do |t|
      t.date :attempted_on, null: false
      t.string :entity_type, null: false
      t.bigint :entity_id, null: false
      t.string :field, null: false
      t.string :locale, null: false
      t.string :source_digest, null: false
      t.timestamps
    end
    add_index :localized_content_attempts,
              %i[attempted_on entity_type entity_id field locale source_digest],
              unique: true, name: 'idx_localized_content_attempt_per_day'
  end
end
