# frozen_string_literal: true

module MissionControl
  # MFA de produção (ADR-12): TOTP do próprio admin que age, cadastrado pelo fluxo de 2FA do admin
  # (devise-two-factor, seed em `otp_secret` criptografada por Active Record Encryption). O vínculo
  # User → AdminUser é o e-mail. Senha + código de 6 dígitos, consumo único por janela (consumed_timestep).
  # Tudo falha fechado: sem AdminUser, sem 2FA obrigatório, sem seed ou sem chave de criptografia.
  class OperatorMfa
    CODE = /\A[0-9]{6}\z/

    def self.verify!(actor:, password:, otp:)
      verify_admin!(admin: linked_admin(actor), password: password, otp: otp)
    end

    # Para quem já age como AdminUser (ledger de ingestão, ADR-0013).
    def self.verify_admin!(admin:, password:, otp:)
      enrolled = admin&.otp_required_for_login? && admin.otp_secret.present?
      raise BulkGovernance::Blocked, 'MFA_NOT_ENROLLED' unless enrolled
      raise BulkGovernance::Blocked, 'MFA_FAILED' unless consume(admin, password.to_s, otp.to_s)

      admin
    rescue ActiveRecord::Encryption::Errors::Configuration, ActiveRecord::Encryption::Errors::Decryption
      raise BulkGovernance::Blocked, 'MFA_UNAVAILABLE'
    end

    def self.linked_admin(actor)
      email = actor&.email.to_s.strip.downcase
      email.present? ? AdminUser.find_by(email: email) : nil
    end

    def self.consume(admin, password, otp)
      return false unless password.bytesize.between?(1, 256) && CODE.match?(otp)

      admin.with_lock { admin.valid_password?(password) && admin.validate_and_consume_otp!(otp) }
    end
    private_class_method :linked_admin, :consume
  end
end
