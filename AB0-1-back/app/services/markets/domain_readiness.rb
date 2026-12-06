# frozen_string_literal: true

require 'uri'

module Markets
  module DomainReadiness
    module_function

    # This is an operator diagnostic, not a DNS or frontend health probe.
    # Rails receives the expected public origin via deployment configuration.
    def call
      origin = validated_origin(ENV['US_MARKET_PUBLIC_ORIGIN'])
      counts = if MarketCompanyPresence.table_exists?
                 MarketCompanyPresence.where(market_code: 'US').group(:status).count
               else
                 {}
               end
      {
        hub: 'global_markets',
        markets: [
          { code: 'BR', origin: 'https://www.avaliasolar.com.br', locale: 'pt-BR', currency: 'BRL', legacy: true },
          { code: 'US', origin: origin, locale: 'en-US', currency: 'USD', legacy: false,
            directory_enabled: UsDirectory.enabled?, expected_origin_configured: origin.present?,
            presence_counts: counts, paid_ads: false, billing: false, seo_indexing: false,
            frontend_capabilities: { sso: 'requires_identity_integration', analytics: 'requires_consent_and_configuration',
                                     pwa: 'requires_staging_opt_in', branding: 'deployment_configurable',
                                     seo: 'preview_noindex' } }
        ],
        verification: { dns: 'not_checked', tls: 'not_checked', frontend: 'not_checked' },
        configuration_mode: 'deployment_only',
        execution_enabled: false
      }
    end

    def validated_origin(raw)
      uri = URI.parse(raw.to_s)
      return unless uri.is_a?(URI::HTTPS) && uri.host.present? && uri.userinfo.nil? &&
                    uri.port == 443 && ['', '/'].include?(uri.path) && uri.query.nil? && uri.fragment.nil?
      host = uri.host.downcase
      return unless host.match?(/\A(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}\z/)
      return if host == 'avaliasolar.com.br' || host.end_with?('.avaliasolar.com.br') ||
                host.match?(/\A(?:app|crm|api|auth|admin)\./)
      "https://#{host}"
    rescue URI::InvalidURIError
      nil
    end
  end
end
