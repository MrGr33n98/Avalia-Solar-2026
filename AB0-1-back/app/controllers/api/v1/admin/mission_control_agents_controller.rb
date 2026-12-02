# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlAgentsController < BaseController
        before_action :require_enabled!

        def index
          ::MissionControl::AgentOrchestrator.seed_defaults! if params[:seed] == 'true' && MissionControlAgent.none?
          agents = MissionControlAgent.order(:slug)
          agents = agents.where(department: params[:department]) if params[:department].present?
          agents = agents.where(status: params[:status]) if params[:status].present?
          render json: { data: agents.map(&:safe_summary), execution_enabled: false }
        end

        def show
          agent = MissionControlAgent.find(params[:id])
          runs = agent.mission_control_agent_runs.order(created_at: :desc).limit(50)
          render json: { data: agent.safe_summary, runs: runs.map(&:safe_summary), execution_enabled: false }
        end

        def create
          attrs = params.require(:agent).permit(:slug, :name, :executor, :department, :version,
                                                :max_concurrency, :budget_cents, :daily_quota, capabilities: [])
          agent = ::MissionControl::AgentOrchestrator.register!(attrs: attrs, actor: current_user)
          render json: { data: agent.safe_summary, execution_enabled: false }, status: :created
        rescue ActiveRecord::RecordInvalid => e
          render json: { error: { code: 'INVALID_AGENT', message: e.message } }, status: :unprocessable_entity
        end

        def pause
          agent = MissionControlAgent.find(params[:id])
          ::MissionControl::AgentOrchestrator.set_status!(agent: agent, status: 'paused', actor: current_user, reason: params[:reason])
          render json: { data: agent.safe_summary, execution_enabled: false }
        end

        def resume
          agent = MissionControlAgent.find(params[:id])
          ::MissionControl::AgentOrchestrator.set_status!(agent: agent, status: 'active', actor: current_user, reason: params[:reason])
          render json: { data: agent.safe_summary, execution_enabled: false }
        end

        def revoke
          agent = MissionControlAgent.find(params[:id])
          ::MissionControl::AgentOrchestrator.set_status!(agent: agent, status: 'revoked', actor: current_user, reason: params[:reason])
          render json: { data: agent.safe_summary, execution_enabled: false }
        end

        def recover_leases
          ids = ::MissionControl::AgentOrchestrator.recover_expired_leases!(actor: current_user)
          render json: { recovered_assignment_ids: ids, count: ids.length, execution_enabled: false }
        end

        def seed
          agents = ::MissionControl::AgentOrchestrator.seed_defaults!
          render json: { data: agents.map(&:safe_summary), execution_enabled: false }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true' && ENV['MISSION_CONTROL_AGENTS_ENABLED'] == 'true'
        end
      end
    end
  end
end

