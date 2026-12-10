module SolarPanelIngestion
  # Registro append-only de eventos do ledger.
  module LedgerEvent
    module_function

    ATTRIBUTES = %i[actor batch item reason from_status to_status metadata].freeze

    # attributes: actor, batch, item, reason, from_status, to_status, metadata
    def record!(run:, action:, correlation_id:, **attributes)
      unknown = attributes.keys - ATTRIBUTES
      raise ArgumentError, "Atributos de evento desconhecidos: #{unknown.join(', ')}" if unknown.any?

      CatalogIngestionEvent.create!(run: run, action: action, correlation_id: correlation_id, metadata: {},
                                    created_at: Time.current, **attributes)
    end
  end
end
