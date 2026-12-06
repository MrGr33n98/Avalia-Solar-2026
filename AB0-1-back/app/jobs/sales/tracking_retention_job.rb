# frozen_string_literal: true

module Sales
  # Apaga eventos de tracking mais antigos que a janela de retenção, em lotes curtos para
  # não segurar locks longos. As sessões ficam: guardam a atribuição (UTM, primeiro toque).
  class TrackingRetentionJob < ApplicationJob
    queue_as :maintenance

    DEFAULT_RETENTION_MONTHS = 13
    BATCH_SIZE = 5_000

    def perform(retention_months: nil, batch_size: BATCH_SIZE)
      cutoff = retention_months_value(retention_months).months.ago
      deleted = 0

      loop do
        ids = Sales::TrackingEvent.where('occurred_at < ?', cutoff).order(:id).limit(batch_size).pluck(:id)
        break if ids.empty?

        deleted += Sales::TrackingEvent.where(id: ids).delete_all
      end

      Rails.logger.info(
        { event: 'sales.tracking_retention', deleted: deleted, cutoff: cutoff.iso8601 }.to_json
      )
      deleted
    end

    private

    def retention_months_value(explicit)
      months = (explicit || ENV.fetch('SALES_TRACKING_RETENTION_MONTHS', DEFAULT_RETENTION_MONTHS)).to_i
      months.positive? ? months : DEFAULT_RETENTION_MONTHS
    end
  end
end
