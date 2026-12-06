# frozen_string_literal: true

class CreateMarketCompanyPresences < ActiveRecord::Migration[7.0]
  def change
    create_table :market_company_presences do |t|
      t.references :company, null: false, foreign_key: true
      t.string :market_code, null: false, default: 'US'
      t.string :state_code, null: false
      t.string :city, null: false
      t.string :evidence_url, null: false
      t.string :status, null: false, default: 'draft'
      t.timestamps
    end
    add_index :market_company_presences, [:company_id, :market_code], unique: true, name: 'idx_market_company_presence'
    add_index :market_company_presences, [:market_code, :status, :state_code], name: 'idx_market_presence_discovery'
    add_check_constraint :market_company_presences, "status IN ('draft', 'published', 'suspended')", name: 'market_presence_status'
  end
end
