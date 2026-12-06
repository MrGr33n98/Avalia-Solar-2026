# frozen_string_literal: true

# Chaves de API do CRM passam a ter validade e escopos conferidos.
# Chaves existentes ganham 90 dias de validade (sem corte no dia do deploy) e
# escopos derivados do papel do dono quando estavam vazias.
class AddExpiresAtAndScopesToSalesApiKeys < ActiveRecord::Migration[7.0]
  def up
    add_column :sales_api_keys, :expires_at, :datetime unless column_exists?(:sales_api_keys, :expires_at)

    execute <<~SQL.squish
      UPDATE sales_api_keys SET expires_at = NOW() + INTERVAL '90 days'
      WHERE expires_at IS NULL AND revoked_at IS NULL
    SQL
    execute <<~SQL.squish
      UPDATE sales_api_keys k SET scopes = '["mcp:read","mcp:company","mcp:admin"]'::jsonb
      FROM users u WHERE u.id = k.user_id AND u.role = 'admin' AND k.scopes = '[]'::jsonb
    SQL
    execute <<~SQL.squish
      UPDATE sales_api_keys SET scopes = '["mcp:read","mcp:company"]'::jsonb WHERE scopes = '[]'::jsonb
    SQL
  end

  def down
    remove_column :sales_api_keys, :expires_at if column_exists?(:sales_api_keys, :expires_at)
  end
end
