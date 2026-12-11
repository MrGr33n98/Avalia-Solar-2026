# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlRecoveryController < BaseController
        before_action :require_enabled!

        def executions
          rows = MissionControlExecution.order(created_at: :desc).limit(50)
          render json: { data: rows.map(&:safe_summary), execution_enabled: false }
        end

        def dead_letters
          scope = MissionControlDeadLetter.order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          render json: { data: scope.limit(100).map(&:safe_summary), execution_enabled: false }
        end

        def retry_dead_letter
          dlq = MissionControlDeadLetter.find(params[:id])
          ::MissionControl::RecoveryEngine.retry_dead_letter!(dead_letter: dlq, actor: current_user)
          render json: { data: dlq.safe_summary, execution_enabled: false }
        rescue ::MissionControl::RecoveryEngine::Conflict
          render json: { error: { code: 'RETRY_NOT_ELIGIBLE' } }, status: :conflict
        end

        def rollback_preview
          execution = MissionControlExecution.find(params[:execution_id])
          plan = ::MissionControl::RecoveryEngine.preview_rollback!(execution: execution, actor: current_user)
          render json: { data: plan.safe_summary, execution_enabled: false }
        rescue ::MissionControl::RecoveryEngine::Invalid
          render json: { error: { code: 'ROLLBACK_INVALID' } }, status: :unprocessable_entity
        end

        def rollback_approve
          plan = MissionControlCompensationPlan.find(params[:id])
          ::MissionControl::RecoveryEngine.approve_rollback!(
            plan: plan, actor: current_user,
            expected_digest: params.require(:digest), reason: params.require(:reason)
          )
          render json: { data: plan.safe_summary, execution_enabled: false }
        rescue ::MissionControl::RecoveryEngine::Conflict
          render json: { error: { code: 'ROLLBACK_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::BulkGovernance::Blocked => e
          render json: { error: { code: e.code } }, status: :forbidden
        end

        def rollback_apply
          plan = MissionControlCompensationPlan.find(params[:id])
          ::MissionControl::RecoveryEngine.apply_rollback!(
            plan: plan, actor: current_user,
            expected_digest: params.require(:digest),
            password: params.require(:password), otp: params.require(:otp),
            acknowledge_stale: params[:acknowledge_stale] == true
          )
          render json: { data: plan.safe_summary, execution_enabled: false }
        rescue ::MissionControl::RecoveryEngine::Denied
          head :forbidden
        rescue ::MissionControl::BulkGovernance::Blocked => e
          render json: { error: { code: e.code } }, status: :forbidden
        rescue ::MissionControl::RecoveryEngine::Conflict
          render json: { error: { code: 'ROLLBACK_CONFLICT' } }, status: :conflict
        end

        def rollback_history
          plans = MissionControlCompensationPlan.order(created_at: :desc).limit(50)
          render json: { data: plans.map(&:safe_summary), execution_enabled: false }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

