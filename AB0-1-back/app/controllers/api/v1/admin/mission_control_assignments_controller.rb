# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlAssignmentsController < BaseController
        before_action :require_enabled!
        before_action :no_store!

        def pending
          return head :not_found unless ENV['MISSION_CONTROL_REVIEWS_ENABLED'] == 'true'

          page = params.fetch(:page, 1).to_i.clamp(1, 10_000)
          per_page = params.fetch(:per_page, 20).to_i.clamp(1, 100)
          scope = MissionControlAssignment.joins(:mission_control_task)
                                        .where(status: 'submitted')
                                        .where('mission_control_assignments.submitted_at > ?', Time.current - ::MissionControl::ReviewProposal::REVIEW_WINDOW)
                                        .where(mission_control_tasks: { status: 'ready' })
                                        .where('mission_control_tasks.lock_version = mission_control_assignments.task_version')
                                        .where.not(id: MissionControlProposalReview.select(:mission_control_assignment_id))
          rows = scope.order(submitted_at: :desc, id: :desc).offset((page - 1) * per_page).limit(per_page)
          render json: { data: rows.map(&:safe_summary),
                         meta: { page: page, per_page: per_page, total: scope.count },
                         execution_enabled: false }
        end

        def create
          task = MissionControlTask.find(params[:task_id])
          attrs = params.require(:assignment).permit(:executor, :agent_name, :expected_version)
          assignment, token = ::MissionControl::AgentAssignment.issue!(
            task: task, actor: current_user, executor: attrs[:executor],
            agent_name: attrs[:agent_name], expected_version: attrs[:expected_version]
          )
          render json: { data: assignment.safe_summary, agent_token: token, execution_enabled: false }, status: :created
        rescue ::MissionControl::AgentAssignment::Invalid
          render json: { error: { code: 'INVALID_ASSIGNMENT' } }, status: :unprocessable_entity
        rescue ::MissionControl::AgentAssignment::Conflict
          render json: { error: { code: 'ASSIGNMENT_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::AgentAssignment::Denied
          head :forbidden
        end

        def show
          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          review = MissionControlProposalReview.find_by(mission_control_assignment: assignment)
          render json: { data: assignment.safe_summary, proposal: assignment.proposal,
                         review: review&.safe_summary, execution_enabled: false }
        end

        def revoke
          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          ::MissionControl::AgentAssignment.revoke!(assignment: assignment, actor: current_user)
          render json: { data: assignment.safe_summary, execution_enabled: false }
        rescue ::MissionControl::AgentAssignment::Denied
          head :forbidden
        end

        def review
          return head :not_found unless ENV['MISSION_CONTROL_REVIEWS_ENABLED'] == 'true'

          assignment = MissionControlAssignment.find_by!(mission_control_task_id: params[:task_id])
          attrs = params.require(:review).permit(:decision, :expected_version, :expected_digest, :reason)
          review = ::MissionControl::ReviewProposal.call(
            assignment: assignment, actor: current_user, decision: attrs[:decision],
            expected_version: attrs[:expected_version], expected_digest: attrs[:expected_digest],
            reason: attrs[:reason]
          )
          render json: { data: assignment.safe_summary, review: review.safe_summary, execution_enabled: false },
                 status: :created
        rescue ::MissionControl::ReviewProposal::Invalid
          render json: { error: { code: 'INVALID_REVIEW' } }, status: :unprocessable_entity
        rescue ::MissionControl::ReviewProposal::Conflict
          render json: { error: { code: 'REVIEW_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::ReviewProposal::Denied
          head :forbidden
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true' && ENV['MISSION_CONTROL_AGENTS_ENABLED'] == 'true'
        end

        def no_store!
          response.headers['Cache-Control'] = 'no-store'
        end
      end
    end
  end
end
