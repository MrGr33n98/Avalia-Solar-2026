# frozen_string_literal: true

module MissionControl
  # Centralized, backend-authoritative risk classification & approval policy.
  # Never trust client- or agent-supplied risk classifications.
  class RiskPolicy
    TIERS = %w[R0 R1 R2 R3 R4 BLOCKED].freeze
    REVERSIBILITIES = %w[transactional compensatable irreversible_external].freeze

    CONTROLS = {
      'R0' => { approval_required: false, mfa_required: false, agent_executable: false, description: 'Read-only authorized query' }.freeze,
      'R1' => { approval_required: false, mfa_required: false, agent_executable: false, description: 'Diagnostics and proposal generation' }.freeze,
      'R2' => { approval_required: true, mfa_required: false, agent_executable: false, description: 'Reversible mutation requiring diff + human approval' }.freeze,
      'R3' => { approval_required: true, mfa_required: true, agent_executable: false, description: 'Sensitive mutation requiring human approval + MFA' }.freeze,
      'R4' => { approval_required: true, mfa_required: true, agent_executable: false, description: 'Critical mutation (billing/users/destructive/compensation) requiring step-up MFA + explicit R4 confirmation' }.freeze,
      'BLOCKED' => { approval_required: false, mfa_required: false, agent_executable: false, description: 'Prohibited operation' }.freeze
    }.freeze

    def self.valid_tier?(tier)
      TIERS.include?(tier.to_s)
    end

    def self.controls_for(tier)
      CONTROLS.fetch(tier.to_s) { CONTROLS.fetch('BLOCKED') }
    end

    def self.mfa_required?(tier)
      controls_for(tier)[:mfa_required]
    end

    def self.approval_required?(tier)
      controls_for(tier)[:approval_required]
    end

    def self.blocked?(tier)
      tier.to_s == 'BLOCKED'
    end
  end
end

