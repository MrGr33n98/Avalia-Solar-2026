# Lote de aplicação: cursor pelo manifesto ordenado do plano (nunca offset de CSV).
class CatalogIngestionBatch < ApplicationRecord
  STATUSES = %w[running completed partial interrupted].freeze

  belongs_to :run, class_name: 'CatalogIngestionRun', inverse_of: :batches
  belongs_to :actor, class_name: 'AdminUser'
  has_many :items, class_name: 'CatalogIngestionItem', foreign_key: :batch_id, inverse_of: :batch,
                   dependent: :restrict_with_exception

  validates :status, inclusion: { in: STATUSES }
  validates :requested_limit, numericality: { only_integer: true, in: 1..100 }
  validates :reason, presence: true
end
