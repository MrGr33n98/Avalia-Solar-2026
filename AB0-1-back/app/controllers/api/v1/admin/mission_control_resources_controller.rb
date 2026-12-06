# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlResourcesController < BaseController
        before_action :require_enabled!

        def index
          result = ::MissionControl::ResourceReader.list(
            resource: params[:resource],
            query: params[:q],
            page: params[:page] || 1,
            per_page: params[:per_page] || 20,
            filters: params.permit(:status, :moderation_status, :sales_status, :kind).to_h
          )
          render json: result.merge(execution_enabled: false)
        rescue ::MissionControl::ResourceReader::InvalidResource
          render json: { error: { code: 'INVALID_RESOURCE' } }, status: :bad_request
        end

        def show
          result = ::MissionControl::ResourceReader.show(resource: params[:resource], id: params[:id])
          render json: result.merge(execution_enabled: false)
        rescue ::MissionControl::ResourceReader::InvalidResource
          render json: { error: { code: 'INVALID_RESOURCE' } }, status: :bad_request
        end

        def hub
          render json: ::MissionControl::ResourceReader.hub_summary(hub: params[:hub]).merge(execution_enabled: false)
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

