# frozen_string_literal: true

module MissionControl
  module SecretRedactor
    SENSITIVE_KEYS = %w[
      password password_confirmation encrypted_password reset_password_token
      otp_secret two_factor_secret consumed_timestep confirmation_token unlock_token
      jti access_token refresh_token access_token_encrypted refresh_token_encrypted secret_key secret api_key authorization
      token token_digest mission_control_otp_consumed_at otp
      stripe_customer_id stripe_subscription_id private_key ssh_key
    ].freeze

    TOKEN_PATTERNS = [
      /mc_agent_[0-9a-f]{64}/i,
      /Bearer\s+[A-Za-z0-9\-._~+\/]+=*/i,
      /sk_(?:live|test)_[0-9a-zA-Z]{16,}/,
      /rk_(?:live|test)_[0-9a-zA-Z]{16,}/,
      /ghp_[0-9a-zA-Z]{20,}/,
      /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/
    ].freeze

    module_function

    def redact_string(value)
      return value unless value.is_a?(String)

      TOKEN_PATTERNS.reduce(value.dup) { |acc, regex| acc.gsub(regex, '[REDACTED]') }
    end

    def redact_hash(obj)
      case obj
      when Hash
        obj.each_with_object({}) do |(k, v), acc|
          key_str = k.to_s.downcase
          acc[k] = if SENSITIVE_KEYS.any? { |s| key_str == s || key_str.end_with?("_#{s}") }
                     '[REDACTED]'
                   else
                     redact_hash(v)
                   end
        end
      when Array
        obj.map { |item| redact_hash(item) }
      when String
        redact_string(obj)
      else
        obj
      end
    end
  end
end

