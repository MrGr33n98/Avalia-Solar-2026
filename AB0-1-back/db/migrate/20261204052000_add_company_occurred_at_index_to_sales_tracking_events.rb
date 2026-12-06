# frozen_string_literal: true

# Relatórios de atribuição e o job de retenção filtram eventos por empresa e período.
# O índice existente começa por session_id e não atende essas consultas.
class AddCompanyOccurredAtIndexToSalesTrackingEvents < ActiveRecord::Migration[7.0]
  disable_ddl_transaction!

  INDEX_NAME = 'index_sales_tracking_events_on_company_id_and_occurred_at'

  def up
    return if index_name_exists?(:sales_tracking_events, INDEX_NAME)

    add_index :sales_tracking_events, %i[company_id occurred_at], name: INDEX_NAME, algorithm: :concurrently
  end

  def down
    return unless index_name_exists?(:sales_tracking_events, INDEX_NAME)

    remove_index :sales_tracking_events, name: INDEX_NAME, algorithm: :concurrently
  end
end
