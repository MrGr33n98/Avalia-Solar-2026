# frozen_string_literal: true

class AddMissionControlOtpReplayGuard < ActiveRecord::Migration[7.0]
  def change
    add_column :admin_users, :mission_control_otp_consumed_at, :bigint
  end
end
