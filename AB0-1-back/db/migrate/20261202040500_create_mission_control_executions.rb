# frozen_string_literal: true

class CreateMissionControlExecutions < ActiveRecord::Migration[7.0]
  def up
    remove_check_constraint :mission_control_tasks, name: 'mission_task_status'
    add_check_constraint :mission_control_tasks,
                         "status IN ('backlog', 'planning', 'ready', 'blocked', 'cancelled', 'done')",
                         name: 'mission_task_status'
    create_table :mission_control_executions do |t|
      t.references :mission_control_change_plan, null: false, foreign_key: true,
                   index: { unique: true, name: 'idx_mission_execution_plan' }
      t.references :actor, null: false, foreign_key: { to_table: :users }
      t.references :admin_user, null: false, foreign_key: true
      t.string :digest, null: false, limit: 64
      t.string :reason, null: false, limit: 500
      t.datetime :created_at, null: false
    end
  end

  def down
    raise ActiveRecord::IrreversibleMigration if MissionControlExecution.exists? || MissionControlTask.where(status: 'done').exists?

    drop_table :mission_control_executions
    remove_check_constraint :mission_control_tasks, name: 'mission_task_status'
    add_check_constraint :mission_control_tasks,
                         "status IN ('backlog', 'planning', 'ready', 'blocked', 'cancelled')",
                         name: 'mission_task_status'
  end
end
