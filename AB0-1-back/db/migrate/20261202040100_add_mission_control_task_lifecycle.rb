# frozen_string_literal: true

class AddMissionControlTaskLifecycle < ActiveRecord::Migration[7.0]
  def change
    remove_check_constraint :mission_control_tasks, "status = 'backlog'", name: 'mission_task_initial_status'
    add_check_constraint :mission_control_tasks,
                         "status IN ('backlog', 'planning', 'ready', 'blocked', 'cancelled')",
                         name: 'mission_task_status'
    add_column :mission_control_tasks, :lock_version, :integer, null: false, default: 0

    create_table :mission_control_task_events do |t|
      t.references :mission_control_task, null: false, foreign_key: true, index: false
      t.references :actor, null: false, foreign_key: { to_table: :users }
      t.integer :task_version, null: false
      t.string :from_status, null: false
      t.string :to_status, null: false
      t.string :reason, null: false, limit: 500
      t.datetime :created_at, null: false
      t.index [:mission_control_task_id, :task_version], unique: true, name: 'idx_mission_task_event_version'
    end
  end
end
