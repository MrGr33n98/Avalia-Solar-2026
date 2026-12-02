# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlDiagnosticsController < BaseController
        before_action :require_enabled!
        before_action :no_store!

        def readiness
          render json: ::MissionControl::ReleaseReadiness.call(actor: current_user)
        end

        def inventory
          render json: ::MissionControl::AdminRouteInventory.call
        end

        def parity
          render json: ::MissionControl::AdminParityMatrix.call.merge(execution_enabled: false)
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_DIAGNOSTICS_ENABLED'] == 'true'
        end

        def no_store!
          response.headers['Cache-Control'] = 'no-store'
        end
      end
    end
  end
end
