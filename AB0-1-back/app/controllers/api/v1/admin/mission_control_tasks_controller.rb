# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlTasksController < BaseController
        before_action :require_mission_control_enabled!

        def index
          page = params.fetch(:page, 1).to_i.clamp(1, 10_000)
          per_page = params.fetch(:per_page, 20).to_i.clamp(1, 100)
          scope = MissionControlTask.order(created_at: :desc, id: :desc)
          if params[:status].present?
            return render json: { error: { code: 'INVALID_STATUS' } }, status: :bad_request unless MissionControlTask::STATUSES.include?(params[:status])

            scope = scope.where(status: params[:status])
          end
          if params[:department].present?
            return render json: { error: { code: 'INVALID_DEPARTMENT' } }, status: :bad_request unless MissionControlTask::DEPARTMENTS.include?(params[:department])

            scope = scope.where(department: params[:department])
          end
          if params[:priority].present?
            return render json: { error: { code: 'INVALID_PRIORITY' } }, status: :bad_request unless MissionControlTask::PRIORITIES.include?(params[:priority])

            scope = scope.where(priority: params[:priority])
          end
          if params[:q].present?
            safe_q = "%#{ActiveRecord::Base.sanitize_sql_like(params[:q].to_s.strip)}%"
            scope = scope.where('title ILIKE :q OR description ILIKE :q', q: safe_q)
          end
          render json: {
            data: scope.offset((page - 1) * per_page).limit(per_page).map(&:safe_summary),
            meta: { page: page, per_page: per_page, total: scope.count },
            execution_enabled: false
          }
        end

        def create
          attributes = params.require(:task).permit(:request_id, :title, :description, :department, :priority,
                                                    :parent_task_id, :sla_minutes, :due_at)
          values = {
            title: attributes[:title], description: attributes[:description] || '',
            department: attributes[:department], priority: attributes[:priority] || 'p2',
            parent_task_id: attributes[:parent_task_id], sla_minutes: attributes[:sla_minutes],
            due_at: attributes[:due_at]
          }
          request_id = attributes[:request_id].to_s.downcase
          task = MissionControlTask.create_or_find_by!(created_by: current_user, request_id: request_id) do |record|
            record.assign_attributes(values)
          end
          unless values.all? { |key, value| task.public_send(key) == value }
            return render json: { error: { code: 'IDEMPOTENCY_CONFLICT' } }, status: :conflict
          end

          render json: { data: task.safe_summary, execution_enabled: false }, status: :ok
        end

        def show
          task = MissionControlTask.find(params[:id])
          events = task.mission_control_task_events.order(task_version: :desc).limit(100)
          render json: {
            data: task.safe_summary,
            events: events.map(&:safe_summary),
            dependency_ids: task.dependency_ids,
            subtask_ids: task.subtasks.pluck(:id),
            execution_enabled: false
          }
        end

        def transition
          task = MissionControlTask.find(params[:id])
          attributes = params.require(:transition).permit(:target, :expected_version, :reason)
          ::MissionControl::TransitionTask.call(task: task, actor: current_user, target: attributes[:target],
                                               expected_version: attributes[:expected_version],
                                               reason: attributes[:reason])
          render json: { data: task.safe_summary, execution_enabled: false }
        rescue ::MissionControl::TransitionTask::Conflict
          render json: { error: { code: 'STALE_TASK_VERSION' } }, status: :conflict
        rescue ::MissionControl::TransitionTask::InvalidTransition
          render json: { error: { code: 'INVALID_TRANSITION' } }, status: :unprocessable_entity
        rescue ::MissionControl::TransitionTask::Forbidden
          render json: { error: { code: 'FORBIDDEN' } }, status: :forbidden
        end

        def add_dependency
          task = MissionControlTask.find(params[:id])
          dep = MissionControlTaskDependency.create!(task: task, depends_on_task_id: params.require(:depends_on_task_id))
          render json: { task_id: task.id, depends_on_task_id: dep.depends_on_task_id, execution_enabled: false }, status: :created
        rescue ActiveRecord::RecordInvalid => e
          render json: { error: { code: 'INVALID_DEPENDENCY', message: e.message } }, status: :unprocessable_entity
        end

        def metrics
          render json: {
            total: MissionControlTask.count,
            by_status: MissionControlTask.group(:status).count,
            by_department: MissionControlTask.group(:department).count,
            by_priority: MissionControlTask.group(:priority).count,
            sla_breached: MissionControlTask.where('due_at < ? AND status NOT IN (?)', Time.current, %w[done cancelled compensated]).count,
            execution_enabled: false
          }
        end

        private

        def require_mission_control_enabled!
          return if ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'

          render json: { error: { code: 'MISSION_CONTROL_DISABLED' } }, status: :not_found
        end
      end
    end
  end
end
