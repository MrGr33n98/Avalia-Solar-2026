# frozen_string_literal: true

class LocalizedContentEvent < ApplicationRecord
  belongs_to :localized_content_entry
  validates :action, inclusion: { in: %w[stage revise publish revoke] }
  validates :actor, presence: true, length: { maximum: 250 }
  validates :reason, length: { maximum: 300 }, allow_nil: true
  validates :after_status, inclusion: { in: %w[draft published revoked] }

  # Append-only through ActiveRecord; database administrators retain their privileges.
  def readonly?
    persisted? || super
  end
end
