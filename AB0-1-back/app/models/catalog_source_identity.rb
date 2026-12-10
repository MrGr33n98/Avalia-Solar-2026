# Vínculo estável fonte → produto (ADR-03). Não é editável pelo importador após criado.
class CatalogSourceIdentity < ApplicationRecord
  belongs_to :product
  belongs_to :created_by_run, class_name: 'CatalogIngestionRun'

  validates :source_system, :source_id, presence: true
  validates :fingerprint_sha256, format: { with: /\A[0-9a-f]{64}\z/ }

  def readonly?
    persisted? && !destroyed?
  end
end
