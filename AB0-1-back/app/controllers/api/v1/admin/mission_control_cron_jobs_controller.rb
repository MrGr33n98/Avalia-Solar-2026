# frozen_string_literal: true

module Api
  module V1
    module Admin
      class MissionControlCronJobsController < BaseController
        before_action :require_enabled!

        def index
          jobs = MissionControlCronJob.order(:name)
          render json: { data: jobs.map(&:safe_summary), execution_enabled: false }
        end

        def create
          workflow = params[:workflow_id].present? ? MissionControlWorkflow.find(params[:workflow_id]) : nil
          job = ::MissionControl::CronScheduler.create!(
            actor: current_user,
            name: params.require(:name),
            cron_expression: params.require(:cron_expression),
            timezone: params[:timezone] || 'America/Sao_Paulo',
            workflow: workflow,
            operation: params[:operation],
            misfire_policy: params[:misfire_policy] || 'skip',
            budget_limit_cents: (params[:budget_limit_cents] || 5000).to_i
          )
          render json: { data: job.safe_summary, execution_enabled: false }, status: :created
        rescue ::MissionControl::CronScheduler::InvalidCron => e
          render json: { error: { code: 'INVALID_CRON', message: e.message } }, status: :unprocessable_entity
        end

        def enable
          job = MissionControlCronJob.find(params[:id])
          ::MissionControl::CronScheduler.toggle!(job: job, enabled: true, actor: current_user)
          render json: { data: job.safe_summary, execution_enabled: false }
        rescue ::MissionControl::CronScheduler::Conflict
          render json: { error: { code: 'CRON_KILL_SWITCH_ACTIVE' } }, status: :conflict
        end

        def disable
          job = MissionControlCronJob.find(params[:id])
          ::MissionControl::CronScheduler.toggle!(job: job, enabled: false, actor: current_user)
          render json: { data: job.safe_summary, execution_enabled: false }
        end

        def kill_switch
          job = MissionControlCronJob.find(params[:id])
          ::MissionControl::CronScheduler.activate_kill_switch!(job: job, actor: current_user)
          render json: { data: job.safe_summary, execution_enabled: false }
        end

        def run_now
          job = MissionControlCronJob.find(params[:id])
          run = ::MissionControl::CronScheduler.run_now!(job: job, actor: current_user)
          render json: { data: run.safe_summary, execution_enabled: false }
        rescue ::MissionControl::CronScheduler::Conflict
          render json: { error: { code: 'CRON_CONFLICT' } }, status: :conflict
        end

        def runs
          job = MissionControlCronJob.find(params[:id])
          render json: { data: job.mission_control_cron_runs.order(created_at: :desc).limit(50).map(&:safe_summary), execution_enabled: false }
        end

        private

        def require_enabled!
          head :not_found unless ENV['MISSION_CONTROL_TASKS_ENABLED'] == 'true'
        end
      end
    end
  end
end

