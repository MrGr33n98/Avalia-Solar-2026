# frozen_string_literal: true

module MissionControl
  # Read-only preflight. Never authorizes execution or exposes credential material.
  class ReleaseReadiness
    OTP_COLUMNS = %w[otp_secret consumed_timestep otp_required_for_login].freeze
    TASK_TABLES = %w[mission_control_tasks mission_control_task_events mission_control_assignments
                     mission_control_proposal_reviews mission_control_change_plans].freeze
    FLAGS = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
               MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED].freeze

    def self.call(actor:)
      raise ArgumentError unless actor&.admin?

      connection = ActiveRecord::Base.connection
      missing_tables = TASK_TABLES.reject { |table| connection.data_source_exists?(table) }
      columns = connection.data_source_exists?('admin_users') ? connection.columns('admin_users').map(&:name) : []
      missing_otp_columns = OTP_COLUMNS - columns
      user_id = positive_id(ENV['MISSION_CONTROL_APPROVER_USER_ID'])
      admin_id = positive_id(ENV['MISSION_CONTROL_APPROVER_ADMIN_USER_ID'])
      deployment_id = ENV['MISSION_CONTROL_DEPLOYMENT_ID'].to_s
      binding_configured = user_id.present? && admin_id.present?
      binding_matches_actor = binding_configured && user_id == actor.id
      admin_exists = binding_matches_actor && AdminUser.exists?(id: admin_id)
      otp_required = missing_otp_columns.empty? && admin_exists &&
                     AdminUser.where(id: admin_id).pick(:otp_required_for_login) == true
      flags = FLAGS.to_h { |flag| [flag, ENV[flag] == 'true'] }
      blockers = []
      blockers << 'missing_mission_tables' if missing_tables.any?
      blockers << 'missing_devise_otp_columns' if missing_otp_columns.any?
      blockers << 'approver_binding_not_configured' unless binding_configured
      blockers << 'approver_binding_not_verified_for_actor' unless admin_exists
      blockers << 'approver_otp_not_enabled_or_unverified' unless otp_required
      blockers << 'deployment_identity_not_configured' unless deployment_id.match?(/\A[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\z/)
      blockers << 'mission_flags_disabled' unless flags.values.all?
      # A configured OTP flag is not proof of working MFA or human presence.
      blockers.concat(%w[step_up_authentication_not_implemented execution_adapter_not_implemented
                         executor_isolation_not_homologated])
      {
        schema_version: 1, rails_environment: Rails.env.to_s, flags: flags,
        missing_tables: missing_tables, missing_otp_columns: missing_otp_columns,
        approver_binding_configured: binding_configured,
        approver_binding_matches_actor: binding_matches_actor,
        approver_account_exists: admin_exists, approver_otp_required: otp_required,
        blockers: blockers, execution_enabled: false, production_ready: false
      }
    end

    def self.positive_id(value)
      return unless value.is_a?(String) && /\A[1-9][0-9]{0,18}\z/.match?(value)

      id = value.to_i
      id if id <= 9_223_372_036_854_775_807
    end
    private_class_method :positive_id
  end
end
