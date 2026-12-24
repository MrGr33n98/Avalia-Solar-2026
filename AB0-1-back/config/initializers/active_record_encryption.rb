# ADR-12: chaves do Active Record Encryption (seed TOTP dos admins). Lidas somente do ambiente/credenciais.
# Sem as três chaves em produção, `encrypts` não tem chave e o MFA do Mission Control falha fechado
# (MissionControl::OperatorMfa responde MFA_UNAVAILABLE); nenhuma chave padrão é usada fora de dev/test.
module ActiveRecordEncryptionKeys
  NAMES = %i[primary_key deterministic_key key_derivation_salt].freeze
  TEST_ONLY = {
    primary_key: 'test-only-primary-key-avalia-solar-0000',
    deterministic_key: 'test-only-deterministic-key-avalia-0000',
    key_derivation_salt: 'test-only-key-derivation-salt-avalia-00'
  }.freeze

  def self.from_environment
    NAMES.to_h do |name|
      [name, ENV["ACTIVE_RECORD_ENCRYPTION_#{name.upcase}"].presence ||
        Rails.application.credentials.dig(:active_record_encryption, name)]
    end
  end

  def self.resolve
    keys = from_environment
    return keys if keys.values.all?(&:present?)
    return TEST_ONLY if Rails.env.test? || Rails.env.development?

    nil
  end
end

if (keys = ActiveRecordEncryptionKeys.resolve)
  ActiveRecord::Encryption.configure(**keys)
end
