# frozen_string_literal: true

class AddLocalizedContentMemoryIndex < ActiveRecord::Migration[7.0]
  def change
    add_index :localized_content_entries, %i[entity_type field locale source_digest],
              where: "status = 'published'", name: 'idx_localized_content_memory'
  end
end
