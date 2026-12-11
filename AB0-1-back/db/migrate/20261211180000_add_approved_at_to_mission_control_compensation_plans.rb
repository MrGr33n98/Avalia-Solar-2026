# ADR-0012 (adendo): a aprovação do rollback por compensação passa a ter validade (TTL), como a do Bulk Engine.
class AddApprovedAtToMissionControlCompensationPlans < ActiveRecord::Migration[7.0]
  def change
    add_column :mission_control_compensation_plans, :approved_at, :datetime
  end
end
