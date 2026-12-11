module SolarPanelIngestion
  # ADR-0013: controles operacionais da ingestão.
  # - CATALOG_INGESTION_KILL_SWITCH=true bloqueia aprovação e aplicação (rollback, status e auditoria seguem
  #   permitidos: o rollback só arquiva drafts próprios e é a remediação).
  # - MFA TOTP do próprio AdminUser nas ações que escrevem, obrigatório em produção/staging; fora dela só com
  #   CATALOG_INGESTION_MFA_REQUIRED=true.
  module Governance
    KILL_SWITCH = 'CATALOG_INGESTION_KILL_SWITCH'.freeze
    MFA_FLAG = 'CATALOG_INGESTION_MFA_REQUIRED'.freeze

    module_function

    def ensure_not_killed!
      raise Error.new('KILL_SWITCH_ACTIVE', 'Ingestão suspensa pelo kill switch') if ENV[KILL_SWITCH] == 'true'
    end

    def mfa_required?
      Rails.env.production? || ENV[MFA_FLAG] == 'true'
    end

    def verify_mfa!(admin, mfa)
      return unless mfa_required?
      raise Error.new('MFA_REQUIRED', 'Ação exige senha e código TOTP') unless mfa.is_a?(Hash) && mfa.present?

      MissionControl::OperatorMfa.verify_admin!(admin: admin, password: mfa['password'], otp: mfa['otp'])
    rescue MissionControl::BulkGovernance::Blocked => e
      raise Error.new(e.code, 'Verificação de MFA recusada')
    end
  end
end
