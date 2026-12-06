# frozen_string_literal: true

require 'uri'

module Mcp
  module Oauth
    # Registro dinâmico de clientes OAuth (RFC 7591) para o MCP público.
    #
    # Regras de segurança:
    # - o escopo concedido é sempre o público (mcp:public:read), seja qual for o pedido;
    # - redirect URIs precisam ser HTTPS ou loopback HTTP (RFC 8252);
    # - apenas authorization_code (+ refresh_token) e response_type code;
    # - o nome recebe o prefixo [DCR] para auditoria e limpeza.
    class DynamicClientRegistration
      NAME_PREFIX = '[DCR] '
      MAX_REDIRECT_URIS = 10
      MAX_NAME_LENGTH = 100
      LOOPBACK_HOSTS = %w[localhost 127.0.0.1 [::1] ::1].freeze
      AUTH_METHODS = %w[none client_secret_basic client_secret_post].freeze
      ALLOWED_GRANT_TYPES = %w[authorization_code refresh_token].freeze

      class Error < StandardError
        attr_reader :code

        def initialize(code, description)
          @code = code
          super(description)
        end
      end

      def self.call(params)
        new(params).call
      end

      def initialize(params)
        @params = params.respond_to?(:to_unsafe_h) ? params.to_unsafe_h : params.to_h
        @params = @params.deep_stringify_keys
      end

      def call
        uris = redirect_uris
        auth_method = token_endpoint_auth_method
        validate_grant_types!
        validate_response_types!

        application = Doorkeeper::Application.create!(
          name: "#{NAME_PREFIX}#{client_name}",
          redirect_uri: uris.join("\n"),
          scopes: Configuration::REQUIRED_SCOPE,
          confidential: auth_method != 'none'
        )
        response_for(application, uris, auth_method)
      rescue ActiveRecord::RecordInvalid => e
        raise Error.new('invalid_client_metadata', e.record.errors.full_messages.to_sentence)
      end

      private

      attr_reader :params

      def client_name
        name = params['client_name'].to_s.strip.gsub(/[[:cntrl:]]/, '')
        name = 'Cliente MCP' if name.blank?
        name.first(MAX_NAME_LENGTH)
      end

      def redirect_uris
        uris = Array(params['redirect_uris']).map { |uri| uri.to_s.strip }.reject(&:empty?).uniq
        raise Error.new('invalid_redirect_uri', 'Informe ao menos uma redirect_uri.') if uris.empty?

        if uris.size > MAX_REDIRECT_URIS
          raise Error.new('invalid_redirect_uri',
                          "Máximo de #{MAX_REDIRECT_URIS} redirect_uris.")
        end

        uris.each { |uri| validate_redirect_uri!(uri) }
        uris
      end

      def validate_redirect_uri!(raw)
        uri = URI.parse(raw)
        valid = uri.host.present? && uri.fragment.nil? && uri.userinfo.nil? && allowed_scheme?(uri)
        raise Error.new('invalid_redirect_uri', "redirect_uri inválida: #{raw}") unless valid
      rescue URI::InvalidURIError
        raise Error.new('invalid_redirect_uri', "redirect_uri inválida: #{raw}")
      end

      def allowed_scheme?(uri)
        uri.scheme == 'https' || (uri.scheme == 'http' && LOOPBACK_HOSTS.include?(uri.host))
      end

      def token_endpoint_auth_method
        method = params['token_endpoint_auth_method'].presence || 'client_secret_basic'
        return method if AUTH_METHODS.include?(method)

        raise Error.new('invalid_client_metadata', 'token_endpoint_auth_method não suportado.')
      end

      def validate_grant_types!
        grants = Array(params['grant_types'].presence || ['authorization_code']).map(&:to_s)
        return if grants.include?('authorization_code') && (grants - ALLOWED_GRANT_TYPES).empty?

        raise Error.new('invalid_client_metadata', 'Apenas authorization_code e refresh_token são suportados.')
      end

      def validate_response_types!
        types = Array(params['response_types'].presence || ['code']).map(&:to_s)
        return if types == ['code']

        raise Error.new('invalid_client_metadata', 'Apenas response_type code é suportado.')
      end

      def response_for(application, uris, auth_method)
        body = {
          client_id: application.uid,
          client_id_issued_at: application.created_at.to_i,
          client_name: application.name.delete_prefix(NAME_PREFIX),
          redirect_uris: uris,
          grant_types: ALLOWED_GRANT_TYPES,
          response_types: ['code'],
          token_endpoint_auth_method: auth_method,
          scope: Configuration::REQUIRED_SCOPE
        }
        if application.confidential
          body[:client_secret] = application.plaintext_secret
          body[:client_secret_expires_at] = 0
        end
        body
      end
    end
  end
end
