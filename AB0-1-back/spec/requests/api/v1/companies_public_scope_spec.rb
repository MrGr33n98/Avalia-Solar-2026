# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Companies public publication scope (G02)', type: :request do
  let!(:active_company) { create(:company, status: 'active', name: 'Empresa Ativa Scope') }
  let!(:pending_company) { create(:company, status: 'pending', name: 'Empresa Pendente Scope') }
  let!(:inactive_company) { create(:company, status: 'inactive', name: 'Empresa Inativa Scope') }

  it 'bloqueia sub-recursos públicos para empresas pending e inactive e libera para ativas' do
    [
      "/api/v1/companies/#{pending_company.id}/categories",
      "/api/v1/companies/#{pending_company.id}/catalog/showcase",
      "/api/v1/companies/#{inactive_company.id}/social_proof",
      "/api/v1/companies/#{inactive_company.id}/views_count"
    ].each do |path|
      get path
      expect(response).to have_http_status(:not_found), "Expected 404 for #{path}, got #{response.status}"
    end

    get "/api/v1/companies/#{active_company.id}/categories"
    expect(response).to have_http_status(:ok)
  end
end
