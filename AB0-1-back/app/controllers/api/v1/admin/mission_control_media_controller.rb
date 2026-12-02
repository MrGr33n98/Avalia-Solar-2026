# frozen_string_literal: true

require 'base64'

module Api
  module V1
    module Admin
      class MissionControlMediaController < BaseController
        before_action :require_enabled!

        def index
          scope = MissionControlMediaUpload.order(created_at: :desc)
          scope = scope.where(status: params[:status]) if params[:status].present?
          render json: { data: scope.limit(100).map(&:safe_summary), execution_enabled: false }
        end

        def upload
          raw = Base64.strict_decode64(params.require(:content_base64).to_s)
          upload = ::MissionControl::MediaEngine.stage!(
            actor: current_user,
            filename: params.require(:filename),
            bytes: raw,
            declared_content_type: params[:content_type]
          )
          status = upload.status == 'quarantined' ? :unprocessable_entity : :created
          render json: { data: upload.safe_summary, execution_enabled: false }, status: status
        rescue ArgumentError, ::MissionControl::MediaEngine::InvalidMedia
          render json: { error: { code: 'INVALID_MEDIA' } }, status: :unprocessable_entity
        end

        def duplicates
          render json: { duplicates: ::MissionControl::MediaEngine.duplicates, execution_enabled: false }
        end

        def orphans
          render json: { orphans: ::MissionControl::MediaEngine.orphans, execution_enabled: false }
        end

        def cleanup
          dry_run = params[:dry_run].to_s != 'false'
          result = ::MissionControl::MediaEngine.cleanup_orphans!(actor: current_user, dry_run: dry_run)
          render json: result.merge(execution_enabled: false)
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

