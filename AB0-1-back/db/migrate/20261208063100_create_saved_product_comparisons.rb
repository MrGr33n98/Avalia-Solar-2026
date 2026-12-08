class CreateSavedProductComparisons < ActiveRecord::Migration[7.0]
  def change
    create_table :saved_product_comparisons do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.json :product_ids, null: false, default: []
      t.string :fingerprint, null: false, limit: 64
      t.timestamps
    end
    add_index :saved_product_comparisons, [:user_id, :fingerprint], unique: true, name: 'idx_saved_product_comparisons_owner_fingerprint'
  end
end
