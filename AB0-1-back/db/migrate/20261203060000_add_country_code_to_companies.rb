# frozen_string_literal: true

class AddCountryCodeToCompanies < ActiveRecord::Migration[7.0]
  def change
    add_column :companies, :country_code, :string, limit: 2, default: 'BR', null: false
    add_index :companies, :country_code
  end
end
