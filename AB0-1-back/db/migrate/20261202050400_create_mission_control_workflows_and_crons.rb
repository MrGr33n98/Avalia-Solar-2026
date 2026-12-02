# frozen_string_literal: true

class CreateMissionControlWorkflowsAndCrons < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_workflows do |t|
      t.string :name, null: false, limit: 120
      t.integer :version, null: false, default: 1
      t.boolean :enabled, null: false, default: false
      t.string :trigger_type, null: false, default: 'manual', limit: 30
      t.jsonb :trigger_config, null: false, default: {}
      t.jsonb :steps_schema, null: false, default: []
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end

    add_index :mission_control_workflows, %i[name version], unique: true
    add_check_constraint :mission_control_workflows,
                         "trigger_type IN ('manual', 'schedule', 'event')",
                         name: 'chk_mc_workflows_trigger'

    create_table :mission_control_workflow_runs do |t|
      t.references :mission_control_workflow, null: false, foreign_key: true, index: { name: 'idx_mc_wf_runs_wf' }
      t.references :triggered_by, null: true, foreign_key: { to_table: :users }, index: { name: 'idx_mc_wf_runs_user' }
      t.string :status, null: false, default: 'pending', limit: 20
      t.string :trigger_source, null: false, default: 'manual', limit: 40
      t.jsonb :step_states, null: false, default: {}
      t.datetime :started_at
      t.datetime :finished_at
      t.text :error_message
      t.timestamps
    end

    add_index :mission_control_workflow_runs, %i[mission_control_workflow_id status],
              name: 'idx_mc_workflow_runs_status'
    add_check_constraint :mission_control_workflow_runs,
                         "status IN ('pending', 'running', 'paused', 'completed', 'failed', 'cancelled')",
                         name: 'chk_mc_workflow_runs_status'

    create_table :mission_control_cron_jobs do |t|
      t.string :name, null: false, limit: 120
      t.string :cron_expression, null: false, limit: 80
      t.string :timezone, null: false, default: 'America/Sao_Paulo', limit: 60
      t.references :mission_control_workflow, null: true, foreign_key: true, index: { name: 'idx_mc_cron_jobs_wf' }
      t.string :operation, limit: 120
      t.boolean :enabled, null: false, default: false
      t.boolean :kill_switch, null: false, default: false
      t.string :misfire_policy, null: false, default: 'skip', limit: 20
      t.integer :max_concurrency, null: false, default: 1
      t.string :lock_key, null: false, limit: 120
      t.datetime :last_run_at
      t.datetime :next_run_at
      t.integer :budget_limit_cents, null: false, default: 5000
      t.integer :spent_cents, null: false, default: 0
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.timestamps
    end

    add_index :mission_control_cron_jobs, :name, unique: true
    add_index :mission_control_cron_jobs, :lock_key, unique: true
    add_check_constraint :mission_control_cron_jobs,
                         "misfire_policy IN ('skip', 'run_once')",
                         name: 'chk_mc_cron_misfire'

    create_table :mission_control_cron_runs do |t|
      t.references :mission_control_cron_job, null: false, foreign_key: true, index: { name: 'idx_mc_cron_runs_job' }
      t.references :mission_control_workflow_run, null: true, foreign_key: true, index: { name: 'idx_mc_cron_runs_wf_run' }
      t.string :status, null: false, default: 'queued', limit: 30
      t.datetime :scheduled_for, null: false
      t.datetime :started_at
      t.datetime :finished_at
      t.text :error_message
      t.timestamps
    end

    add_index :mission_control_cron_runs, %i[mission_control_cron_job_id scheduled_for],
              name: 'idx_mc_cron_runs_schedule'
    add_check_constraint :mission_control_cron_runs,
                         "status IN ('queued', 'running', 'succeeded', 'failed', 'skipped_misfire', 'killed')",
                         name: 'chk_mc_cron_runs_status'
  end
end
