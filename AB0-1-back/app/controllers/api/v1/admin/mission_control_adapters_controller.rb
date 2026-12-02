# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlAdaptersController < BaseController
        before_action :require_enabled!

        def index
          catalog = ::MissionControl::Adapters::Catalog.capability_catalog
          if params[:department].present?
            catalog = catalog.select { |c| c[:department] == params[:department].to_s }
          end
          render json: {
            schema_version: 1,
            count: catalog.length,
            risk_tiers: ::MissionControl::RiskPolicy::CONTROLS,
            adapters: catalog,
            local_apply_enabled: ::MissionControl::ApplyChangePlan.enabled?,
            execution_enabled: false
          }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

