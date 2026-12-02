# frozen_string_literal: true

class EvolveMissionControlTasksEnterprise < ActiveRecord::Migration[7.0]
  ENTERPRISE_STATUSES = %w[
    backlog planning ready assigned in_progress proposal_ready under_review
    approval_required approved queued executing done failed blocked cancelled
    compensation_required compensated
  ].freeze
  LEGACY_STATUSES = %w[backlog planning ready blocked cancelled done].freeze

  def up
    remove_check_constraint :mission_control_tasks, name: 'mission_task_status'
    add_check_constraint :mission_control_tasks,
                         "status IN (#{ENTERPRISE_STATUSES.map { |s| "'#{s}'" }.join(', ')})",
                         name: 'mission_task_status'

    change_table :mission_control_tasks, bulk: true do |t|
      t.references :parent_task, foreign_key: { to_table: :mission_control_tasks }, null: true
      t.references :owner, foreign_key: { to_table: :users }, null: true
      t.datetime :due_at
      t.integer :sla_minutes
      t.integer :retry_count, null: false, default: 0
      t.integer :max_retries, null: false, default: 3
      t.string :locked_by, limit: 120
      t.datetime :locked_at
      t.jsonb :metadata, null: false, default: {}
    end

    create_table :mission_control_task_dependencies do |t|
      t.references :task, null: false, foreign_key: { to_table: :mission_control_tasks }
      t.references :depends_on_task, null: false, foreign_key: { to_table: :mission_control_tasks }
      t.timestamps
    end

    add_index :mission_control_task_dependencies, %i[task_id depends_on_task_id],
              unique: true, name: 'idx_mc_task_dependencies_unique'
    add_check_constraint :mission_control_task_dependencies,
                         'task_id <> depends_on_task_id',
                         name: 'chk_mc_task_dependencies_no_self'
  end

  def down
    drop_table :mission_control_task_dependencies

    change_table :mission_control_tasks, bulk: true do |t|
      t.remove_references :parent_task, foreign_key: { to_table: :mission_control_tasks }
      t.remove_references :owner, foreign_key: { to_table: :users }
      t.remove :due_at, :sla_minutes, :retry_count, :max_retries, :locked_by, :locked_at, :metadata
    end

    remove_check_constraint :mission_control_tasks, name: 'mission_task_status'
    add_check_constraint :mission_control_tasks,
                         "status IN (#{LEGACY_STATUSES.map { |s| "'#{s}'" }.join(', ')})",
                         name: 'mission_task_status'
  end
end

