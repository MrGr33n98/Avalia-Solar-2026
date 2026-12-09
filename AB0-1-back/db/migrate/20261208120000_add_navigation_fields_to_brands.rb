class AddNavigationFieldsToBrands < ActiveRecord::Migration[7.0]
  def change
    add_column :brands, :featured, :boolean, default: false, null: false
    add_column :brands, :featured_position, :integer
    add_column :brands, :partner_tier, :string
    add_index :brands, %i[featured featured_position], name: 'index_brands_on_featured_and_position'
  end
end
