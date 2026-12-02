# frozen_string_literal: true

module MissionControl
  # Persistent Cron Scheduler with distributed lock, misfire handling, budget guard, and kill switch.
  class CronScheduler
    class InvalidCron < StandardError; end
    class Conflict < StandardError; end
    class Denied < StandardError; end

    def self.create!(actor:, name:, cron_expression:, timezone: 'America/Sao_Paulo', workflow: nil, operation: nil, misfire_policy: 'skip', budget_limit_cents: 5000)
      raise Denied unless actor&.admin?
      raise InvalidCron unless CronParser.valid?(cron_expression)
      raise InvalidCron if workflow.nil? && !WorkflowEngine::ALLOWED_OPERATIONS.include?(operation.to_s)

      next_at = CronParser.next_run(cron_expression, timezone: timezone)
      job = MissionControlCronJob.create!(
        name: name,
        cron_expression: cron_expression,
        timezone: timezone,
        mission_control_workflow: workflow,
        operation: operation,
        enabled: false,
        kill_switch: false,
        misfire_policy: misfire_policy,
        lock_key: "mc:cron:#{name}",
        next_run_at: next_at,
        budget_limit_cents: budget_limit_cents,
        created_by: actor
      )
      AuditLogger.log!(action: 'cron.create', actor: actor, resource: job, risk_tier: 'R2',
                       details: { cron_expression: cron_expression, timezone: timezone })
      job
    rescue ActiveRecord::RecordInvalid => e
      raise InvalidCron, e.message
    end

    def self.toggle!(job:, enabled:, actor:)
      raise Denied unless actor&.admin?
      raise Conflict if enabled && job.kill_switch?

      job.update!(
        enabled: enabled,
        next_run_at: enabled ? CronParser.next_run(job.cron_expression, timezone: job.timezone) : nil
      )
      AuditLogger.log!(action: enabled ? 'cron.enable' : 'cron.disable', actor: actor, resource: job, risk_tier: 'R3')
      job
    end

    def self.activate_kill_switch!(job:, actor:)
      raise Denied unless actor&.admin?

      job.update!(kill_switch: true, enabled: false)
      AuditLogger.log!(action: 'cron.kill_switch', actor: actor, resource: job, risk_tier: 'R4')
      job
    end

    def self.run_now!(job:, actor:, scheduled_for: Time.current)
      raise Denied unless actor&.admin?
      raise Conflict if job.kill_switch?
      raise Conflict if job.spent_cents >= job.budget_limit_cents

      acquired = acquire_lock?(job.lock_key)
      raise Conflict unless acquired

      begin
        run = MissionControlCronRun.create!(
          mission_control_cron_job: job,
          status: 'running',
          scheduled_for: scheduled_for,
          started_at: Time.current
        )

        wf_run = if job.mission_control_workflow
                   WorkflowEngine.run!(workflow: job.mission_control_workflow, actor: actor, trigger_source: 'manual_dry_override')
                 else
                   WorkflowEngine.execute_allowlisted_step(job.operation, actor: actor,
                                                           workflow: OpenStruct.new(id: nil, name: job.name, version: 1), context: {})
                   nil
                 end

        run.update!(status: 'succeeded', mission_control_workflow_run: wf_run, finished_at: Time.current)
        job.update!(last_run_at: Time.current,
                    next_run_at: job.enabled? ? CronParser.next_run(job.cron_expression, timezone: job.timezone) : nil)
        run
      rescue StandardError => e
        run&.update!(status: 'failed', error_message: e.message.to_s.slice(0, 500), finished_at: Time.current)
        raise
      ensure
        release_lock(job.lock_key)
      end
    end

    def self.acquire_lock?(key)
      return true unless defined?(REDIS) && REDIS.respond_to?(:set)

      REDIS.set(key, Process.pid.to_s, nx: true, ex: 300)
    rescue StandardError
      true
    end

    def self.release_lock(key)
      return unless defined?(REDIS) && REDIS.respond_to?(:del)

      REDIS.del(key)
    rescue StandardError
      nil
    end
  end
end

