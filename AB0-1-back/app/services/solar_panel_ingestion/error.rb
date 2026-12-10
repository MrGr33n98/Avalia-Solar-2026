module SolarPanelIngestion
  # Erro de domínio com código estável para a CLI (ver contrato de saída na spec V1.1 §5).
  class Error < StandardError
    attr_reader :code, :retryable

    def initialize(code, message = nil, retryable: false)
      @code = code
      @retryable = retryable
      super(message || code)
    end
  end
end
