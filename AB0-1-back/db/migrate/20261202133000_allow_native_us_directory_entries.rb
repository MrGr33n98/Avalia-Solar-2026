# frozen_string_literal: true

class AllowNativeUsDirectoryEntries < ActiveRecord::Migration[7.0]
  def up
    change_column_null :market_company_presences, :company_id, true
    add_column :market_company_presences, :business_name, :string
    add_column :market_company_presences, :business_slug, :string
    add_index :market_company_presences, [:market_code, :business_slug], unique: true,
              where: 'business_slug IS NOT NULL', name: 'idx_market_presence_slug'
    add_check_constraint :market_company_presences,
                         "company_id IS NOT NULL OR (business_name IS NOT NULL AND business_slug IS NOT NULL)",
                         name: 'market_presence_identity'
  end

  def down
    # Never silently delete native company records during rollback.
    if select_value('SELECT COUNT(*) FROM market_company_presences WHERE company_id IS NULL').to_i.positive?
      raise ActiveRecord::IrreversibleMigration, 'Native market entries must be preserved or migrated before rollback'
    end
    remove_check_constraint :market_company_presences, name: 'market_presence_identity'
    remove_index :market_company_presences, name: 'idx_market_presence_slug'
    remove_column :market_company_presences, :business_slug
    remove_column :market_company_presences, :business_name
    change_column_null :market_company_presences, :company_id, false
  end
end
