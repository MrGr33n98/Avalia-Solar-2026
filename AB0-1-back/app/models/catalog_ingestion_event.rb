# Trilha append-only de ações do ledger; metadados sem PII nem credenciais.
class CatalogIngestionEvent < ApplicationRecord
  belongs_to :run, class_name: 'CatalogIngestionRun', inverse_of: :events
  belongs_to :batch, class_name: 'CatalogIngestionBatch', optional: true
  belongs_to :item, class_name: 'CatalogIngestionItem', optional: true
  belongs_to :actor, class_name: 'AdminUser', optional: true

  validates :action, :correlation_id, presence: true

  def readonly?
    persisted?
  end
end
