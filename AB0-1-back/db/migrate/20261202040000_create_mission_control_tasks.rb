# frozen_string_literal: true

class CreateMissionControlTasks < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_tasks do |t|
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.string :request_id, null: false, limit: 36
      t.string :title, null: false, limit: 160
      t.text :description, null: false, default: ''
      t.string :department, null: false, limit: 32
      t.string :priority, null: false, default: 'p2'
      t.string :status, null: false, default: 'backlog'
      t.timestamps
      t.index [:created_by_id, :request_id], unique: true, name: 'idx_mission_task_request'
      t.index [:status, :created_at]
    end
    add_check_constraint :mission_control_tasks, "priority IN ('p0', 'p1', 'p2', 'p3')", name: 'mission_task_priority'
    add_check_constraint :mission_control_tasks, "status = 'backlog'", name: 'mission_task_initial_status'
  end
end
