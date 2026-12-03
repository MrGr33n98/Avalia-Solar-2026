# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlWorkflowsController < BaseController
        before_action :require_enabled!

        def index
          workflows = MissionControlWorkflow.order(name: :asc, version: :desc)
          render json: { data: workflows.map(&:safe_summary), execution_enabled: false }
        end

        def show
          workflow = MissionControlWorkflow.find(params[:id])
          runs = workflow.mission_control_workflow_runs.order(created_at: :desc).limit(30)
          render json: { data: workflow.safe_summary, runs: runs.map(&:safe_summary), execution_enabled: false }
        end

        def create
          workflow = if params[:yaml].present?
                       ::MissionControl::WorkflowEngine.create_from_yaml!(raw_yaml: params[:yaml], actor: current_user)
                     else
                       ::MissionControl::WorkflowEngine.create_from_hash!(spec: params.require(:workflow).permit!.to_h, actor: current_user)
                     end
          render json: { data: workflow.safe_summary, execution_enabled: false }, status: :created
        rescue ::MissionControl::WorkflowEngine::InvalidWorkflow => e
          render json: { error: { code: 'INVALID_WORKFLOW', message: e.message } }, status: :unprocessable_entity
        end

        def preview
          workflow = MissionControlWorkflow.find(params[:id])
          render json: ::MissionControl::WorkflowEngine.preview(workflow: workflow).merge(execution_enabled: false)
        end

        def run
          workflow = MissionControlWorkflow.find(params[:id])
          run = ::MissionControl::WorkflowEngine.run!(
            workflow: workflow,
            actor: current_user,
            trigger_source: params[:force_preview] == true ? 'manual_dry_override' : 'manual'
          )
          render json: { data: run.safe_summary, execution_enabled: false }
        rescue ::MissionControl::WorkflowEngine::Conflict
          render json: { error: { code: 'WORKFLOW_DISABLED' } }, status: :conflict
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

