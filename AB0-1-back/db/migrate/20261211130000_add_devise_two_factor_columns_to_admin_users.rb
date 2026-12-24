# ADR-12: colunas exigidas pelo devise-two-factor 5 (`otp_secret` criptografada por Active Record Encryption,
# `consumed_timestep` contra replay, `otp_required_for_login`). O AdminUser já declarava
# :two_factor_authenticatable sem elas, o que deixava o cadastro de 2FA sem onde gravar a seed.
class AddDeviseTwoFactorColumnsToAdminUsers < ActiveRecord::Migration[7.0]
  def change
    add_column :admin_users, :otp_secret, :string
    add_column :admin_users, :consumed_timestep, :integer
    add_column :admin_users, :otp_required_for_login, :boolean, default: false, null: false
  end
end
