# Item do plano aprovado; `created` só existe após commit do produto (constraint no banco).
class CatalogIngestionItem < ApplicationRecord
  STATUSES = %w[pending created already_applied conflict failed rolled_back rollback_blocked].freeze

  belongs_to :run, class_name: 'CatalogIngestionRun', inverse_of: :items
  belongs_to :batch, class_name: 'CatalogIngestionBatch', optional: true, inverse_of: :items
  belongs_to :product, optional: true

  validates :status, inclusion: { in: STATUSES }
  validates :payload_sha256, format: { with: /\A[0-9a-f]{64}\z/ }

  scope :processable, -> { where(status: 'pending').or(where(status: 'failed', retryable: true)) }
end
