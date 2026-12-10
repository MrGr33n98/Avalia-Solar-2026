module SolarPanelIngestion
  # Registro append-only de eventos do ledger.
  module LedgerEvent
    module_function

    def record!(run:, action:, correlation_id:, actor: nil, batch: nil, item: nil, reason: nil,
                from_status: nil, to_status: nil, metadata: {})
      CatalogIngestionEvent.create!(run: run, action: action, correlation_id: correlation_id, actor: actor,
                                    batch: batch, item: item, reason: reason, from_status: from_status,
                                    to_status: to_status, metadata: metadata, created_at: Time.current)
    end
  end
end
