# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlBulkBatchesController < BaseController
        before_action :require_enabled!

        def index
          batches = MissionControlBulkBatch.order(created_at: :desc).limit(50)
          render json: { data: batches.map(&:safe_summary), execution_enabled: false }
        end

        def create
          batch = ::MissionControl::BulkEngine.create_and_preview!(
            actor: current_user,
            operation: params.require(:operation),
            source_format: params.require(:source_format),
            raw_payload: params.require(:payload),
            chunk_size: params[:chunk_size] || 50,
            max_concurrency: params[:max_concurrency] || 2
          )
          render json: {
            data: batch.safe_summary,
            items: batch.mission_control_bulk_items.order(:row_number).limit(200).map(&:safe_summary),
            execution_enabled: false
          }, status: :created
        rescue ::MissionControl::BulkEngine::InvalidBatch => e
          render json: { error: { code: 'INVALID_BATCH', message: e.message } }, status: :unprocessable_entity
        rescue ::MissionControl::BulkEngine::Denied
          head :forbidden
        end

        def show
          batch = MissionControlBulkBatch.find(params[:id])
          items = batch.mission_control_bulk_items.order(:row_number)
          items = items.where(status: params[:item_status]) if params[:item_status].present?
          render json: { data: batch.safe_summary, items: items.limit(500).map(&:safe_summary), execution_enabled: false }
        end

        def approve
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.approve!(
            batch: batch, actor: current_user,
            expected_digest: params.require(:digest), reason: params.require(:reason),
            password: params[:password], otp: params[:otp]
          )
          render json: { data: batch.safe_summary, execution_enabled: false }
        rescue ::MissionControl::BulkEngine::Conflict
          render json: { error: { code: 'BATCH_CONFLICT' } }, status: :conflict
        rescue ::MissionControl::BulkEngine::InvalidBatch
          render json: { error: { code: 'INVALID_BATCH' } }, status: :unprocessable_entity
        rescue ::MissionControl::BulkEngine::Denied
          head :forbidden
        end

        def execute
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.execute!(batch: batch, actor: current_user, async: params[:async] == true)
          render json: { data: batch.reload.safe_summary, execution_enabled: false }
        rescue ::MissionControl::BulkEngine::Conflict
          render json: { error: { code: 'BATCH_CONFLICT' } }, status: :conflict
        end

        def pause
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.pause!(batch: batch, actor: current_user)
          render json: { data: batch.safe_summary, execution_enabled: false }
        end

        def resume
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.resume!(batch: batch, actor: current_user)
          render json: { data: batch.reload.safe_summary, execution_enabled: false }
        end

        def cancel
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.cancel!(batch: batch, actor: current_user)
          render json: { data: batch.safe_summary, execution_enabled: false }
        end

        def retry_failed
          batch = MissionControlBulkBatch.find(params[:id])
          ::MissionControl::BulkEngine.retry_failed!(batch: batch, actor: current_user)
          render json: { data: batch.reload.safe_summary, execution_enabled: false }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true' && ENV['MISSION_CONTROL_PLANS_ENABLED'] == 'true'
        end
      end
    end
  end
end

