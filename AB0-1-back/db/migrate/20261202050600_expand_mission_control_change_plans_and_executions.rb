# frozen_string_literal: true

class ExpandMissionControlChangePlansAndExecutions < ActiveRecord::Migration[7.0]
  def change
    change_table :mission_control_change_plans, bulk: true do |t|
      t.string :risk_tier, null: false, default: 'R2', limit: 10
      t.boolean :mfa_required, null: false, default: true
      t.string :reversibility, null: false, default: 'compensatable', limit: 30
      t.jsonb :side_effects, null: false, default: []
    end

    change_table :mission_control_executions, bulk: true do |t|
      t.string :risk_tier, null: false, default: 'R2', limit: 10
      t.string :correlation_id, limit: 64
      t.string :reversibility, null: false, default: 'compensatable', limit: 30
      t.jsonb :side_effects_summary, null: false, default: {}
    end
  end
end

