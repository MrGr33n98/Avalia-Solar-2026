# frozen_string_literal: true

class AddCostReservationsToLocalizedContentAttempts < ActiveRecord::Migration[7.0]
  def change
    change_table :localized_content_attempts, bulk: true do |t|
      t.bigint :reserved_usd_micros
      t.bigint :reported_tokens
      t.string :reported_model
      t.string :outcome, null: false, default: 'unknown'
    end
    add_check_constraint :localized_content_attempts,
                         'reserved_usd_micros IS NULL OR reserved_usd_micros > 0',
                         name: 'localized_attempt_cost_positive'
    add_check_constraint :localized_content_attempts,
                         'reported_tokens IS NULL OR reported_tokens >= 0',
                         name: 'localized_attempt_tokens_positive'
    add_check_constraint :localized_content_attempts,
                         "outcome IN ('unknown', 'reserved', 'success', 'failed')",
                         name: 'localized_attempt_outcome'
  end
end
