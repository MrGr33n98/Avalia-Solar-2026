module Api
  module V1
    module Sales
      class WebhooksController < BaseController
        sales_access_policy admin_only: %i[index create destroy]
        def index
          endpoints = scoped_endpoints.order(created_at: :desc)
          render json: { webhooks: endpoints.map { |endpoint| serialize(endpoint) } }
        end

        def create
          secret = SecureRandom.hex(32)
          # company_id é obrigatório: o WebhookDispatcher filtra por empresa, então um endpoint
          # sem empresa nunca recebia eventos.
          endpoint = ::Sales::WebhookEndpoint.create_secure!(
            webhook_params.merge(created_by: current_user, company_id: current_user.company_id), secret: secret
          )
          ::Sales::AuditRecorder.call(record: endpoint, action: 'webhook.created', actor: current_user,
                                      request_id: request.request_id, ip: request.remote_ip)
          render json: { webhook: serialize(endpoint).merge(secret: secret) }, status: :created
        end

        def destroy
          endpoint = scoped_endpoints.find(params[:id])
          endpoint.update!(active: false)
          ::Sales::AuditRecorder.call(record: endpoint, action: 'webhook.deactivated', actor: current_user,
                                      request_id: request.request_id, ip: request.remote_ip)
          head :no_content
        end

        private

        # Webhooks ficam no escopo da empresa; antes a listagem e a desativação viam todas.
        def scoped_endpoints
          return ::Sales::WebhookEndpoint.all if current_user.respond_to?(:admin?) && current_user.admin?

          ::Sales::WebhookEndpoint.where(company_id: current_user.company_id)
        end

        def webhook_params
          params.require(:webhook).permit(:company_id, :url, events: [])
        end

        def serialize(endpoint)
          { id: endpoint.id, url: endpoint.url, events: endpoint.events, active: endpoint.active,
            created_at: endpoint.created_at }
        end
      end
    end
  end
end
