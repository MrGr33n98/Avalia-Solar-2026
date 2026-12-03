# frozen_string_literal: true

class CreateMissionControlAgents < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_agents do |t|
      t.string :slug, null: false, limit: 80
      t.string :name, null: false, limit: 120
      t.string :executor, null: false, limit: 40
      t.string :department, null: false, limit: 60
      t.jsonb :capabilities, null: false, default: []
      t.jsonb :access_scope, null: false, default: {}
      t.jsonb :tool_policy, null: false, default: {}
      t.string :status, null: false, default: 'active', limit: 30
      t.string :version, null: false, default: '1.0.0', limit: 40
      t.datetime :last_heartbeat_at
      t.integer :max_concurrency, null: false, default: 1
      t.integer :budget_cents, null: false, default: 10_000
      t.integer :spent_cents, null: false, default: 0
      t.integer :daily_quota, null: false, default: 100
      t.integer :used_quota, null: false, default: 0
      t.jsonb :metadata, null: false, default: {}
      t.timestamps
    end

    add_index :mission_control_agents, :slug, unique: true
    add_index :mission_control_agents, %i[department status]
    add_check_constraint :mission_control_agents,
                         "executor IN ('claude-code', 'antigravity', 'internal')",
                         name: 'chk_mc_agents_executor'
    add_check_constraint :mission_control_agents,
                         "status IN ('active', 'paused', 'revoked')",
                         name: 'chk_mc_agents_status'
    add_check_constraint :mission_control_agents,
                         'max_concurrency > 0 AND budget_cents >= 0 AND spent_cents >= 0 AND daily_quota >= 0 AND used_quota >= 0',
                         name: 'chk_mc_agents_limits'

    create_table :mission_control_agent_runs do |t|
      t.references :mission_control_agent, null: false, foreign_key: true, index: { name: 'idx_mc_agent_runs_agent' }
      t.references :mission_control_task, null: true, foreign_key: true, index: { name: 'idx_mc_agent_runs_task' }
      t.references :mission_control_assignment, null: true, foreign_key: true, index: { name: 'idx_mc_agent_runs_assign' }
      t.string :status, null: false, default: 'queued', limit: 30
      t.integer :cost_cents, null: false, default: 0
      t.integer :tokens_used, null: false, default: 0
      t.integer :duration_ms
      t.text :logs_excerpt
      t.text :error_message
      t.datetime :started_at
      t.datetime :finished_at
      t.timestamps
    end

    add_index :mission_control_agent_runs, %i[mission_control_agent_id status],
              name: 'idx_mc_agent_runs_agent_status'
    add_check_constraint :mission_control_agent_runs,
                         "status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'timed_out')",
                         name: 'chk_mc_agent_runs_status'
  end
end
