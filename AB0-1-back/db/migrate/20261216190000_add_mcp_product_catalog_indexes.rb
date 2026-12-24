# frozen_string_literal: true

class AddMcpProductCatalogIndexes < ActiveRecord::Migration[7.0]
  disable_ddl_transaction!

  def change
    algo = connection.adapter_name == 'PostgreSQL' ? :concurrently : nil

    add_index :products,
              %i[featured created_at id],
              order: { featured: :desc, created_at: :desc, id: :desc },
              where: "status = 'active'",
              name: 'idx_products_active_default_sort',
              algorithm: algo,
              if_not_exists: true

    add_index :products,
              :brand_id,
              where: "status = 'active' AND brand_id IS NOT NULL",
              name: 'idx_products_active_brand',
              algorithm: algo,
              if_not_exists: true

    add_index :product_specifications,
              %i[spec_template_id value_number],
              where: 'value_number IS NOT NULL',
              name: 'idx_product_specs_template_number',
              algorithm: algo,
              if_not_exists: true

    add_index :product_specifications,
              %i[spec_template_id value_string],
              where: "value_string IS NOT NULL AND value_string <> ''",
              name: 'idx_product_specs_template_string',
              algorithm: algo,
              if_not_exists: true

    add_index :product_specifications,
              %i[spec_template_id value_boolean],
              where: 'value_boolean IS NOT NULL',
              name: 'idx_product_specs_template_boolean',
              algorithm: algo,
              if_not_exists: true

    add_index :company_products,
              %i[product_id status authorized],
              name: 'idx_company_products_product_visibility',
              algorithm: algo,
              if_not_exists: true
  end
end
