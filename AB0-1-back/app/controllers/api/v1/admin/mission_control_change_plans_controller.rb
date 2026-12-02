# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlChangePlansController < BaseController
        before_action :require_enabled!
        before_action :no_store!

        def create
          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          attrs = params.require(:plan).permit(:expected_version, :expected_proposal_digest)
          plan = ::MissionControl::BuildChangePlan.call(
            assignment: assignment, actor: current_user, expected_version: attrs[:expected_version],
            expected_proposal_digest: attrs[:expected_proposal_digest]
          )
          render_plan(plan)
        rescue ::MissionControl::BuildChangePlan::Invalid
          render json: { error: { code: 'INVALID_PLAN' } }, status: :unprocessable_entity
        rescue ::MissionControl::BuildChangePlan::Conflict
          render json: { error: { code: 'PLAN_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::BuildChangePlan::Denied
          head :forbidden
        end

        def show
          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          render_plan(MissionControlChangePlan.find_by!(mission_control_assignment: assignment))
        end

        private

        def render_plan(plan)
          render json: { data: plan.safe_summary, fresh: ::MissionControl::BuildChangePlan.fresh?(plan),
                         execution_enabled: false }
        end

        def require_enabled!
          keys = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
                    MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED]
          head :not_found unless keys.all? { |key| ENV[key] == 'true' }
        end

        def no_store!
          response.headers['Cache-Control'] = 'no-store'
        end
      end
    end
  end
end
