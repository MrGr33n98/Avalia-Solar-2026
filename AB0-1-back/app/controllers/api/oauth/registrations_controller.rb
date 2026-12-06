# frozen_string_literal: true

module Api
  module Oauth
    # POST /oauth/register — registro dinâmico de clientes (RFC 7591) do MCP público.
    class RegistrationsController < ActionController::API
      def create
        return head :not_found unless ::Mcp::Oauth::Configuration.dynamic_registration_enabled?

        body = ::Mcp::Oauth::DynamicClientRegistration.call(params.except(:controller, :action, :registration))
        response.headers['Cache-Control'] = 'no-store'
        render json: body, status: :created
      rescue ::Mcp::Oauth::DynamicClientRegistration::Error => e
        render json: { error: e.code, error_description: e.message }, status: :bad_request
      end
    end
  end
end
