# frozen_string_literal: true

module Api
  module V1
    module MissionControl
      # Credentials scoped to a single assignment; never accepts an operator JWT.
      class AgentController < ActionController::API
        before_action :require_enabled!
        before_action :no_store!
        before_action :authenticate_assignment!

        def claim
          perform('claim')
        end

        def heartbeat
          perform('heartbeat')
        end

        def submit
          return head :payload_too_large if request.content_length.to_i > 32_768

          perform('submit', proposal: params[:proposal])
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true' && ENV['MISSION_CONTROL_AGENTS_ENABLED'] == 'true'
        end

        def no_store!
          response.headers['Cache-Control'] = 'no-store'
        end

        def authenticate_assignment!
          scheme, token = request.headers['Authorization'].to_s.split(' ', 2)
          @assignment = MissionControlAssignment.authenticate(token) if scheme == 'Bearer'
          head :unauthorized unless @assignment
        end

        def perform(action, proposal: nil)
          assignment = ::MissionControl::AgentAssignment.perform!(assignment: @assignment, action: action, proposal: proposal)
          render json: { data: assignment.safe_summary,
                         task: assignment.mission_control_task.safe_summary,
                         execution_enabled: false }
        rescue ::MissionControl::AgentAssignment::Denied
          head :unauthorized
        rescue ::MissionControl::AgentAssignment::Conflict
          render json: { error: { code: 'ASSIGNMENT_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::AgentAssignment::Invalid
          render json: { error: { code: 'INVALID_PROPOSAL' } }, status: :unprocessable_entity
        end
      end
    end
  end
end
