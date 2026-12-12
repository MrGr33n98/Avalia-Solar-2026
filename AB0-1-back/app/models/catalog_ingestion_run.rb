# Execução de ingestão vinculada a um plano aprovado (digest + ambiente). Ver ADR-01/ADR-04.
class CatalogIngestionRun < ApplicationRecord
  STATUSES = %w[approved applying partial completed failed rollback_pending rolled_back rollback_partial].freeze
  APPLICABLE = %w[approved applying partial failed].freeze
  ROLLBACKABLE = %w[partial completed failed rollback_pending rollback_partial].freeze

  belongs_to :approved_by, class_name: 'AdminUser'
  has_many :batches, -> { order(:sequence) }, class_name: 'CatalogIngestionBatch', foreign_key: :run_id,
                                              inverse_of: :run, dependent: :restrict_with_exception
  has_many :items, -> { order(:position) }, class_name: 'CatalogIngestionItem', foreign_key: :run_id,
                                            inverse_of: :run, dependent: :restrict_with_exception
  has_many :events, -> { order(:created_at, :id) }, class_name: 'CatalogIngestionEvent', foreign_key: :run_id,
                                                    inverse_of: :run, dependent: :restrict_with_exception
  has_many :wave_authorizations, class_name: 'CatalogIngestionWaveAuthorization', foreign_key: :run_id,
                                inverse_of: :run, dependent: :restrict_with_exception

  validates :status, inclusion: { in: STATUSES }
  validates :plan_sha256, :dataset_sha256, :template_schema_digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :environment_key, :source_system, :schema_version, :approval_reason, presence: true

  def item_counts
    items.unscope(:order).group(:status).count
  end

  def refresh_counters!
    update!(counters: item_counts)
  end
end
