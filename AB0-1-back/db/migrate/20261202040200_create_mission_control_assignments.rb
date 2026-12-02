# frozen_string_literal: true

class CreateMissionControlAssignments < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_assignments do |t|
      t.references :mission_control_task, null: false, foreign_key: true, index: { unique: true }
      t.references :assigned_by, null: false, foreign_key: { to_table: :users }
      t.string :executor, null: false
      t.string :agent_name, null: false, limit: 80
      t.integer :task_version, null: false
      t.string :token_digest, null: false
      t.string :status, null: false, default: 'assigned'
      t.datetime :expires_at, null: false
      t.datetime :lease_until
      t.datetime :claimed_at
      t.datetime :submitted_at
      t.datetime :revoked_at
      t.text :proposal
      t.string :proposal_digest
      t.timestamps
      t.index :token_digest, unique: true
    end
    add_check_constraint :mission_control_assignments,
                         "status IN ('assigned', 'claimed', 'submitted', 'revoked')",
                         name: 'mission_assignment_status'
    add_check_constraint :mission_control_assignments,
                         "executor IN ('claude-code', 'antigravity', 'internal')",
                         name: 'mission_assignment_executor'
  end
end
