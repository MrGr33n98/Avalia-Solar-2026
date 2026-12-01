# frozen_string_literal: true

class CreateLocalizedContentEvents < ActiveRecord::Migration[7.0]
  def change
    create_table :localized_content_events do |t|
      t.references :localized_content_entry, null: false, foreign_key: true,
                                            index: { name: 'idx_localized_events_entry' }
      t.string :action, null: false
      t.string :actor, null: false
      t.string :reason, limit: 300
      t.string :before_status
      t.string :after_status, null: false
      t.string :before_text_digest
      t.string :after_text_digest, null: false
      t.datetime :created_at, null: false
    end
    add_index :localized_content_events, %i[action created_at]
    add_check_constraint :localized_content_events, "action IN ('stage', 'revise', 'publish', 'revoke')",
                         name: 'localized_content_event_action'
  end
end
