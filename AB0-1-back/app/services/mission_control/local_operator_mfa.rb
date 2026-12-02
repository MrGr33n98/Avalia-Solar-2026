# frozen_string_literal: true

require 'rotp'

module MissionControl
  # Deliberately independent from global Devise sign-in. Local/test only.
  # Seed is provided by the server's secret store and enrolled out of band.
  class LocalOperatorMfa
    def self.consume!(admin:, password:, otp:)
      return false unless ApplyChangePlan.enabled?
      return false unless admin.id.to_s == ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID']

      seed = ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'].to_s
      return false unless /\A[A-Z2-7]{32,128}\z/.match?(seed)
      return false unless password.is_a?(String) && password.bytesize.between?(1, 256)
      return false unless otp.is_a?(String) && /\A[0-9]{6}\z/.match?(otp)

      admin.with_lock do
        return false unless admin.valid_password?(password)

        # ROTP returns the matched epoch timestamp, or nil. No acceptance of old
        # or future time windows; persist the timestamp before catalog mutation.
        timestamp = ROTP::TOTP.new(seed).verify(otp, after: admin.mission_control_otp_consumed_at)
        return false unless timestamp

        admin.update!(mission_control_otp_consumed_at: timestamp)
        true
      end
    end
  end
end
