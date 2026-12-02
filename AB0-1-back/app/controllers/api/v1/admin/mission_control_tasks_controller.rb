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
          render json: {
            data: scope.offset((page - 1) * per_page).limit(per_page).map(&:safe_summary),
            meta: { page: page, per_page: per_page, total: scope.count },
            execution_enabled: false
          }
        end

        def create
          attributes = params.require(:task).permit(:request_id, :title, :description, :department, :priority)
          values = {
            title: attributes[:title], description: attributes[:description] || '',
            department: attributes[:department], priority: attributes[:priority] || 'p2'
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

        private

        def require_mission_control_enabled!
          return if ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'

          render json: { error: { code: 'MISSION_CONTROL_DISABLED' } }, status: :not_found
        end
      end
    end
  end
end
