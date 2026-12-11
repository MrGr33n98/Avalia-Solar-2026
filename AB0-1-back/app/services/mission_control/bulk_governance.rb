# frozen_string_literal: true

module MissionControl
  # Governança do Bulk Operations Engine. Tudo falha fechado:
  # - cada estágio (leitura, preview, aprovação, execução, rollback) tem flag própria, desligada por padrão;
  # - MISSION_CONTROL_KILL_SWITCH=true bloqueia toda mutação, inclusive workers já enfileirados;
  # - a identidade do operador é explícita (MISSION_CONTROL_OPERATOR_USER_ID/ADMIN_ID), sem fallback;
  # - segregação (ADR-12), obrigatória em produção/staging: aprovadores declarados em
  #   MISSION_CONTROL_APPROVER_USER_IDS, disjuntos do operador; criador ≠ aprovador ≠ executor;
  # - MFA é obrigatório em produção para qualquer tier mutável (TOTP do próprio admin, OperatorMfa) e,
  #   fora dela, para R3/R4 (LocalOperatorMfa, só dev/test);
  # - a aprovação expira (MISSION_CONTROL_APPROVAL_TTL_MINUTES, padrão 60, máximo 1440) e é revogada se o
  #   aprovador deixar de ser admin ou aprovador declarado antes da execução.
  # O RecoveryEngine (rollback por compensação) usa o mesmo contrato.
  module BulkGovernance
    class Blocked < StandardError
      attr_reader :code

      def initialize(code)
        @code = code
        super
      end
    end

    STAGE_FLAGS = {
      read: 'MISSION_CONTROL_BULK_READ_ENABLED',
      preview: 'MISSION_CONTROL_BULK_PREVIEW_ENABLED',
      approve: 'MISSION_CONTROL_BULK_APPROVAL_ENABLED',
      execute: 'MISSION_CONTROL_BULK_EXECUTION_ENABLED',
      rollback: 'MISSION_CONTROL_BULK_ROLLBACK_ENABLED'
    }.freeze
    KILL_SWITCH = 'MISSION_CONTROL_KILL_SWITCH'
    DEFAULT_TTL_MINUTES = 60
    MAX_TTL_MINUTES = 1440

    module_function

    def stage_enabled?(stage)
      ENV[STAGE_FLAGS.fetch(stage)] == 'true'
    end

    def kill_switch?
      ENV[KILL_SWITCH] == 'true'
    end

    def ensure_stage!(stage)
      raise Blocked, 'KILL_SWITCH_ACTIVE' if stage != :read && kill_switch?
      raise Blocked, "#{stage.to_s.upcase}_DISABLED" unless stage_enabled?(stage)
    end

    def flags_snapshot
      STAGE_FLAGS.transform_values { |key| ENV[key] == 'true' }.merge(kill_switch: kill_switch?)
    end

    def approval_ttl
      minutes = Integer(ENV.fetch('MISSION_CONTROL_APPROVAL_TTL_MINUTES', DEFAULT_TTL_MINUTES.to_s), 10)
      minutes.clamp(1, MAX_TTL_MINUTES).minutes
    rescue ArgumentError
      DEFAULT_TTL_MINUTES.minutes
    end

    def approval_expired?(batch, now: Time.current)
      batch.approved_at.nil? || batch.approved_at + approval_ttl < now
    end

    def mfa_required?(risk_tier)
      Rails.env.production? || RiskPolicy.mfa_required?(risk_tier) ||
        ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] == 'true'
    end

    def segregation_required?
      Rails.env.production? || ENV['MISSION_CONTROL_SEGREGATION_REQUIRED'] == 'true'
    end

    def approver_ids
      ENV['MISSION_CONTROL_APPROVER_USER_IDS'].to_s.split(',').map(&:strip).reject(&:empty?)
    end

    # Aprovador: sem segregação, o operador declarado (comportamento local); com segregação, um aprovador
    # declarado, que não é o operador nem quem criou o lote.
    def approver_user!(actor, batch)
      return operator_user!(actor) unless segregation_required?

      ids = configured_approver_ids!
      raise Blocked, 'APPROVER_NOT_AUTHORIZED' unless actor&.admin? && ids.include?(actor.id.to_s)
      raise Blocked, 'SEGREGATION_CREATOR_CANNOT_APPROVE' if batch.created_by_id == actor.id

      actor
    end

    def configured_approver_ids!
      ids = approver_ids
      raise Blocked, 'APPROVERS_NOT_CONFIGURED' if ids.empty? || ids.any? { |id| !id.match?(/\A[1-9][0-9]*\z/) }
      raise Blocked, 'SEGREGATION_ROLES_OVERLAP' if ids.include?(ENV['MISSION_CONTROL_OPERATOR_USER_ID'].to_s)

      ids
    end

    # Executor (execução, worker, rollback): o operador declarado; com segregação, nunca quem aprovou.
    def executor_user!(actor, batch)
      operator_user!(actor)
      return actor unless segregation_required?
      raise Blocked, 'SEGREGATION_ROLES_OVERLAP' if approver_ids.include?(actor.id.to_s)
      raise Blocked, 'SEGREGATION_APPROVER_CANNOT_EXECUTE' if batch.approved_by_id == actor.id

      actor
    end

    # Revogação: com segregação, quem aprovou precisa continuar admin e aprovador declarado até a execução.
    def approval_still_valid!(batch)
      return unless segregation_required?

      approver = User.find_by(id: batch.approved_by_id)
      valid = approver&.admin? && approver_ids.include?(approver.id.to_s)
      raise Blocked, 'APPROVAL_REVOKED' unless valid
    end

    def kill_switch!
      raise Blocked, 'KILL_SWITCH_ACTIVE' if kill_switch?
    end

    # Operador declarado; nunca o primeiro admin do banco.
    def operator_user!(actor)
      expected = ENV['MISSION_CONTROL_OPERATOR_USER_ID'].to_s
      raise Blocked, 'OPERATOR_NOT_CONFIGURED' unless expected.match?(/\A[1-9][0-9]*\z/)
      raise Blocked, 'OPERATOR_MISMATCH' unless actor&.id.to_s == expected && actor.admin?

      actor
    end

    def operator_admin!
      id = ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'].to_s
      raise Blocked, 'OPERATOR_ADMIN_NOT_CONFIGURED' unless id.match?(/\A[1-9][0-9]*\z/)

      AdminUser.find_by(id: id) || raise(Blocked, 'OPERATOR_ADMIN_NOT_FOUND')
    end

    def verify_mfa!(risk_tier:, password:, otp:, actor: nil)
      return unless mfa_required?(risk_tier)
      return OperatorMfa.verify!(actor: actor, password: password, otp: otp) if Rails.env.production?

      admin = operator_admin!
      raise Blocked, 'MFA_FAILED' unless LocalOperatorMfa.consume!(admin: admin, password: password.to_s, otp: otp.to_s)

      admin
    end
  end
end
