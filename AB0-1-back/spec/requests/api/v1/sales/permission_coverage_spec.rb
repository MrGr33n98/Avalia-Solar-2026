# frozen_string_literal: true

require 'rails_helper'

# G2: todo controller do CRM declara sua política de acesso, e as ações sensíveis
# exigem settings.manage. Um controller novo sem declaração faz esta spec falhar.
RSpec.describe 'Cobertura de permissões do CRM', type: :request do
  let(:exempt) do
    %w[Api::V1::Sales::BaseController Api::V1::Sales::Ai::BaseController Api::V1::Sales::SesWebhooksController]
  end

  def sales_controllers
    Dir[Rails.root.join('app/controllers/api/v1/sales/**/*_controller.rb')].map do |path|
      relative = path.delete_prefix("#{Rails.root.join('app/controllers')}/").delete_suffix('.rb')
      relative.camelize.constantize
    end
  end

  it 'exige política declarada em todos os controllers do CRM' do
    missing = sales_controllers.reject do |klass|
      exempt.include?(klass.name) || klass.try(:sales_access_declared)
    end
    expect(missing.map(&:name)).to eq([])
  end

  describe 'ações sensíveis' do
    let(:company) { create(:company) }
    let(:seller) { create(:user, company: company, role: :company) }
    let(:sales_role) { Sales::Role.create!(name: 'Vendedor', slug: "vendedor_#{SecureRandom.hex(4)}", system: true) }

    before { Sales::UserRole.create!(user: seller, role: sales_role) }

    def headers_for(user)
      token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i, jti: SecureRandom.uuid },
                         Rails.application.secret_key_base, 'HS256')
      { 'Authorization' => "Bearer #{token}", 'Accept' => 'application/json' }
    end

    it 'recusa remover supressão sem settings.manage' do
      suppression = Sales::EmailSuppression.create!(company: company, email: 'lead@exemplo.com.br', reason: 'unsubscribe')
      delete "/api/v1/sales/email_suppressions/#{suppression.id}", headers: headers_for(seller)

      expect(response).to have_http_status(:forbidden)
      expect(Sales::EmailSuppression.exists?(suppression.id)).to be(true)
    end

    it 'recusa listar webhooks e exportar contas sem settings.manage' do
      get '/api/v1/sales/webhooks', headers: headers_for(seller)
      expect(response).to have_http_status(:forbidden)

      get '/api/v1/sales/accounts/export', headers: headers_for(seller)
      expect(response).to have_http_status(:forbidden)
    end

    it 'mantém o acesso normal do vendedor às telas do dia a dia' do
      get '/api/v1/sales/email_suppressions', headers: headers_for(seller)
      expect(response).to have_http_status(:ok)
    end

    it 'admin vê só os webhooks da própria empresa quando não é admin da plataforma' do
      manager = create(:user, company: company, role: :company)
      settings = Sales::Permission.find_or_create_by!(resource: 'settings', action: 'manage')
      manager_role = Sales::Role.create!(name: 'Gestor', slug: "gestor_#{SecureRandom.hex(4)}", system: true)
      Sales::RolePermission.create!(role: manager_role, permission: settings)
      Sales::UserRole.create!(user: manager, role: manager_role)
      own = Sales::WebhookEndpoint.create_secure!({ url: 'https://exemplo.com.br/hook', company_id: company.id }, secret: 'a')
      other = Sales::WebhookEndpoint.create_secure!({ url: 'https://outra.com.br/hook', company_id: create(:company).id }, secret: 'b')

      get '/api/v1/sales/webhooks', headers: headers_for(manager)

      ids = response.parsed_body['webhooks'].map { |item| item['id'] }
      expect(ids).to include(own.id)
      expect(ids).not_to include(other.id)
    end
  end
end
