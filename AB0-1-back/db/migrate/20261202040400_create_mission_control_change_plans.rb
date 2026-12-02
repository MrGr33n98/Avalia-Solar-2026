# frozen_string_literal: true

class CreateMissionControlChangePlans < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_change_plans do |t|
      t.references :mission_control_assignment, null: false, foreign_key: true,
                   index: { unique: true, name: 'idx_mission_plan_assignment' }
      t.references :mission_control_proposal_review, null: false, foreign_key: true,
                   index: { unique: true, name: 'idx_mission_plan_review' }
      t.references :created_by, null: false, foreign_key: { to_table: :users }
      t.jsonb :payload, null: false
      t.string :digest, null: false, limit: 64
      t.datetime :expires_at, null: false
      t.datetime :created_at, null: false
    end
  end
end
