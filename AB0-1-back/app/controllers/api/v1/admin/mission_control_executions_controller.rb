# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlExecutionsController < BaseController
        before_action :require_enabled!
        before_action :no_store!

        def create
          return head :payload_too_large if request.content_length.to_i > 8192

          attrs = params.require(:execution).permit(:digest, :reason, :password, :otp)
          receipt = ::MissionControl::ApplyChangePlan.call(
            plan: find_plan, actor: current_user, digest: attrs[:digest], reason: attrs[:reason],
            password: attrs[:password], otp: attrs[:otp]
          )
          render_receipt(receipt)
        rescue ::MissionControl::ApplyChangePlan::Denied
          head :forbidden
        rescue ::MissionControl::ApplyChangePlan::Invalid
          render json: { error: { code: 'INVALID_EXECUTION' } }, status: :unprocessable_entity
        rescue ::MissionControl::ApplyChangePlan::Conflict
          render json: { error: { code: 'EXECUTION_CONFLICT' } }, status: :conflict
        end

        def show
          receipt = MissionControlExecution.find_by!(mission_control_change_plan: find_plan, actor: current_user)
          render_receipt(receipt)
        end

        private

        def find_plan
          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          MissionControlChangePlan.find_by!(mission_control_assignment: assignment)
        end

        def render_receipt(receipt)
          render json: { data: receipt.safe_summary, execution_enabled: false }
        end

        def require_enabled!
          head :not_found unless ::MissionControl::ApplyChangePlan.enabled?
        end

        def no_store!
          response.headers['Cache-Control'] = 'no-store'
        end
      end
    end
  end
end
