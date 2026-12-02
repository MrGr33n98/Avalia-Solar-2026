# frozen_string_literal: true

class CreateMissionControlProposalReviews < ActiveRecord::Migration[7.0]
  def change
    create_table :mission_control_proposal_reviews do |t|
      t.references :mission_control_assignment, null: false, foreign_key: true,
                   index: { unique: true, name: 'idx_mission_review_assignment' }
      t.references :reviewed_by, null: false, foreign_key: { to_table: :users }
      t.integer :task_version, null: false
      t.string :proposal_digest, null: false, limit: 64
      t.string :decision, null: false
      t.string :reason, null: false, limit: 500
      t.datetime :created_at, null: false
    end
    add_check_constraint :mission_control_proposal_reviews,
                         "decision IN ('accepted', 'rejected')", name: 'mission_review_decision'
  end
end
