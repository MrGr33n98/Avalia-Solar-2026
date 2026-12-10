# frozen_string_literal: true

require 'uri'

module Ops
  # Diagnóstico fail-closed do isolamento de staging em runtime. Nunca devolve valores de
  # configuração: só o nome da verificação, o resultado e um motivo genérico.
  class StagingDoctor
    PRODUCTION_HOSTS = %w[avaliasolar.com.br www.avaliasolar.com.br api.avaliasolar.com.br app.avaliasolar.com.br
                          mcp.avaliasolar.com.br f.avaliasolar.com.br].freeze
    PRODUCTION_SERVICE_HOSTS = %w[ab0-postgres ab0-redis ab0-backend ab0-worker ab0-frontend ab0-waha].freeze
    PRODUCTION_BUCKETS = %w[avalia-solar-assets].freeze
    STAGING_LABEL = /(\A|[.-])(staging|stage|stg)([.-]|\z)/i
    HOST_KEYS = %w[APP_HOST OAUTH_FULL_HOST ACTIVE_STORAGE_HOST MAILER_ASSET_HOST FRONTEND_URL].freeze

    Check = Struct.new(:name, :status, :reason, keyword_init: true)

    def self.call(env: ENV, database_name: nil, database_host: nil, mailer_interceptors: nil)
      new(env, database_name, database_host, mailer_interceptors).call
    end

    def initialize(env, database_name, database_host, mailer_interceptors)
      @env = env
      @database_name = database_name || ActiveRecord::Base.connection.current_database
      @database_host = database_host || ActiveRecord::Base.connection_db_config.configuration_hash[:host].to_s
      @mailer_interceptors = mailer_interceptors || Mail.class_variable_get(:@@delivery_interceptors).map(&:to_s)
      @checks = []
    end

    def call
      check_deployment_marker
      check_database
      check_redis
      check_storage
      check_email
      check_payments
      check_public_hosts
      check_outbound_urls
      { ok: @checks.none? { |c| c.status == 'fail' }, checks: @checks.map(&:to_h) }
    end

    private

    attr_reader :env

    def add(name, passed, reason = nil, warn: false)
      status = if passed then 'pass'
               elsif warn then 'warn'
               else 'fail'
               end
      @checks << Check.new(name: name, status: status, reason: passed ? nil : reason)
    end

    def check_deployment_marker
      add('deployment_marker', env['DEPLOY_ENVIRONMENT'] == 'staging', 'DEPLOY_ENVIRONMENT deve ser staging')
    end

    def check_database
      add('database_name', @database_name.to_s.match?(/staging/i), 'banco sem o marcador staging no nome')
      add('database_host', PRODUCTION_SERVICE_HOSTS.exclude?(@database_host), 'banco aponta para o serviço de produção')
    end

    def check_redis
      redis_urls = env.to_h.select { |key, value| key.match?(/REDIS.*URL/) && value.present? }.values
      add('redis_configured', redis_urls.any?, 'nenhuma URL de Redis configurada')
      production = redis_urls.any? { |url| production_target?(host_of(url)) }
      add('redis_isolated', !production, 'Redis/filas apontam para o serviço de produção')
    end

    def check_storage
      service = env.fetch('ACTIVE_STORAGE_SERVICE', 'spaces')
      return add('storage_isolated', true) if service == 'local'

      bucket = env.fetch('SPACES_BUCKET', 'avalia-solar-assets')
      add('storage_isolated', PRODUCTION_BUCKETS.exclude?(bucket) && bucket.match?(/staging/i),
          'storage usa bucket de produção ou sem marcador staging')
    end

    def check_email
      add('email_interceptor', @mailer_interceptors.include?('EmailInterceptor'), 'interceptor de e-mail inativo')
      domains = env.fetch('SAFE_EMAIL_DOMAINS', '').split(',').map(&:strip).reject(&:empty?)
      add('email_safe_domains', domains.any?, 'SAFE_EMAIL_DOMAINS vazio')
    end

    def check_payments
      stripe = env['STRIPE_SECRET_KEY'].to_s
      add('stripe_test_mode', stripe.empty? || stripe.start_with?('sk_test_', 'rk_test_'),
          'Stripe com chave que não é de teste')
      mercadopago = env['MERCADOPAGO_ACCESS_TOKEN'].to_s
      add('mercadopago_test_mode', mercadopago.empty? || mercadopago.start_with?('TEST-'),
          'MercadoPago com token que não é de teste')
    end

    def check_public_hosts
      HOST_KEYS.each do |key|
        value = env[key].to_s
        next if value.empty?

        host = host_of(value.match?(%r{\A[a-z]+://}i) ? value : "https://#{value}")
        add("host_#{key.downcase}", !production_host?(host) && host.to_s.match?(STAGING_LABEL),
            "#{key} não é um host dedicado de staging")
      end
    end

    def check_outbound_urls
      leaking = env.to_h.select do |_key, value|
        value.to_s.match?(%r{\A[a-z][a-z0-9+.-]*://}i) && production_target?(host_of(value))
      end
      add('outbound_urls', leaking.empty?,
          "#{leaking.size} variável(is) com URL de produção: #{leaking.keys.sort.join(', ')}")
    end

    def host_of(url)
      URI.parse(url.to_s.strip).host.to_s.downcase
    rescue URI::InvalidURIError
      ''
    end

    def production_target?(host)
      production_host?(host) || PRODUCTION_SERVICE_HOSTS.include?(host)
    end

    def production_host?(host)
      PRODUCTION_HOSTS.include?(host.to_s.downcase)
    end
  end
end
