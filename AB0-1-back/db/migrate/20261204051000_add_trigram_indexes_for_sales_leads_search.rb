# frozen_string_literal: true

# Busca da lista de leads usa LOWER(coluna) LIKE '%termo%' em três colunas. Sem índice,
# cada tecla varre as tabelas inteiras. Índices GIN trigram nas mesmas expressões.
class AddTrigramIndexesForSalesLeadsSearch < ActiveRecord::Migration[7.0]
  disable_ddl_transaction!

  INDEXES = [
    [:sales_opportunities, 'index_sales_opportunities_on_lower_name_trgm', 'LOWER(name) gin_trgm_ops'],
    [:sales_accounts, 'index_sales_accounts_on_lower_name_trgm', 'LOWER(name) gin_trgm_ops'],
    [:sales_contacts, 'index_sales_contacts_on_lower_first_name_trgm', 'LOWER(first_name) gin_trgm_ops']
  ].freeze

  def up
    enable_extension 'pg_trgm' unless extension_enabled?('pg_trgm')
    INDEXES.each do |table, name, expression|
      next if index_name_exists?(table, name)

      execute "CREATE INDEX CONCURRENTLY #{name} ON #{table} USING gin (#{expression})"
    end
  end

  def down
    INDEXES.each do |table, name, _expression|
      execute "DROP INDEX CONCURRENTLY IF EXISTS #{name}" if index_name_exists?(table, name)
    end
  end
end
