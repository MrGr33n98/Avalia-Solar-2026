class CreateProductSpecificationEvidences < ActiveRecord::Migration[7.0]
  def change
    create_table :product_specification_evidences do |t|
      t.references :product_specification, null: false, foreign_key: { on_delete: :cascade }, index: { name: 'idx_product_spec_evidence_spec' }
      t.string :source_url, null: false, limit: 2048
      t.string :source_locator, null: false
      t.string :document_revision, null: false
      t.string :rights_reference, null: false
      t.text :raw_value, null: false
      t.string :value_fingerprint, null: false, limit: 64
      t.string :measurement_condition, null: false
      t.string :verification_status, null: false, default: 'source_reported'
      t.datetime :observed_at, null: false
      t.datetime :verified_at
      t.datetime :revoked_at
      t.timestamps
    end
    add_index :product_specification_evidences, [:product_specification_id, :value_fingerprint],
              name: 'idx_product_spec_evidence_fingerprint'
  end
end
