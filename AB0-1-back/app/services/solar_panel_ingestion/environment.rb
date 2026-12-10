module SolarPanelIngestion
  # Identifica o ambiente real pelo Rails.env e pelo banco conectado, não pelo nome informado.
  module Environment
    PRODUCTION_AUTHORIZATION_ENV = 'CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN'.freeze

    module_function

    def key
      "#{Rails.env}:#{ActiveRecord::Base.connection.current_database}"
    end

    # Produção falha fechado: escrita só com autorização explícita vinculada ao digest do plano.
    def ensure_writable!(plan_sha256)
      return unless Rails.env.production?
      return if ENV[PRODUCTION_AUTHORIZATION_ENV].present? && ENV[PRODUCTION_AUTHORIZATION_ENV] == plan_sha256

      raise Error.new('PRODUCTION_NOT_AUTHORIZED', 'Escrita em produção exige autorização explícita do plano')
    end
  end
end
