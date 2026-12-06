# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlObservabilityController < BaseController
        before_action :require_enabled!

        def health
          db_ok = begin
            ActiveRecord::Base.connection.execute('SELECT 1')
            true
          rescue StandardError
            false
          end

          redis_disabled = defined?(NullRedis) && defined?(REDIS) && REDIS.is_a?(NullRedis)
          redis_ok = begin
            !redis_disabled && defined?(REDIS) && REDIS.respond_to?(:ping) ? REDIS.ping == 'PONG' : false
          rescue StandardError
            false
          end

          render json: {
            status: db_ok && (redis_ok || redis_disabled) ? 'healthy' : 'degraded',
            components: {
              api: true,
              database: db_ok,
              redis: redis_ok,
              redis_mode: redis_disabled ? 'disabled_null_redis' : 'connected',
              workers: defined?(Sidekiq) ? true : false
            },
            counts: {
              tasks_total: MissionControlTask.count,
              tasks_open: MissionControlTask.where.not(status: %w[done cancelled compensated]).count,
              agents_active: MissionControlAgent.active.count,
              executions_total: MissionControlExecution.count,
              dead_letters_pending: MissionControlDeadLetter.where(status: 'pending').count,
              bulk_batches_running: MissionControlBulkBatch.where(status: %w[queued running]).count
            },
            checked_at: Time.current.iso8601,
            execution_enabled: false
          }
        end

        def metrics
          by_status = MissionControlTask.group(:status).count
          by_dept = MissionControlTask.group(:department).count
          render json: {
            tasks_by_status: by_status,
            tasks_by_department: by_dept,
            agents_total: MissionControlAgent.count,
            agents_spent_cents: MissionControlAgent.sum(:spent_cents),
            audit_logs_total: MissionControlAuditLog.count,
            workflow_runs_total: MissionControlWorkflowRun.count,
            cron_jobs_enabled: MissionControlCronJob.where(enabled: true).count,
            execution_enabled: false
          }
        end

        def audit
          scope = MissionControlAuditLog.order(created_at: :desc)
          scope = scope.where(action: params[:action_name]) if params[:action_name].present?
          scope = scope.where(risk_tier: params[:risk_tier]) if params[:risk_tier].present?
          render json: { data: scope.limit(100).map(&:safe_summary), execution_enabled: false }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

