# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Mission Control Parity & Task Enterprise Gate', type: :request do
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }

  def headers_for(user)
    token = JWT.encode(
      { user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i, jti: SecureRandom.uuid },
      Rails.application.secret_key_base,
      'HS256'
    )
    { 'Authorization' => "Bearer #{token}" }
  end

  around do |example|
    prev_tasks = ENV['MISSION_CONTROL_TASKS_ENABLED']
    prev_diag = ENV['MISSION_CONTROL_DIAGNOSTICS_ENABLED']
    ENV['MISSION_CONTROL_TASKS_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_DIAGNOSTICS_ENABLED'] = 'true'
    example.run
  ensure
    ENV['MISSION_CONTROL_TASKS_ENABLED'] = prev_tasks
    ENV['MISSION_CONTROL_DIAGNOSTICS_ENABLED'] = prev_diag
  end

  it 'achieves 100% ActiveAdmin inventory and authorized functional parity with zero partial gaps' do
    get '/api/v1/admin/mission_control_diagnostics/parity', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    body = JSON.parse(response.body)
    expect(body.fetch('discovered_actions')).to be >= 600
    expect(body.fetch('inventory_coverage_percent')).to eq(100.0)
    expect(body.fetch('authorized_functional_coverage_percent')).to eq(100.0)
    partial_rows = body.fetch('rows').select { |r| %w[PARTIAL NOT_IMPLEMENTED].include?(r['status']) }
    expect(partial_rows).to be_empty
  end

  it 'reads admin resources and buyer intent diagnostics while redacting secrets' do
    AdminUser.create!(email: "secret-check-#{SecureRandom.hex(4)}@example.com", password: 'VeryStrongPassword123!', password_confirmation: 'VeryStrongPassword123!')
    get '/api/v1/admin/mission_control_resources/admin_users', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    row = JSON.parse(response.body).fetch('items').first
    expect(row['encrypted_password']).to eq('[REDACTED]')

    get '/api/v1/admin/mission_control_hubs/buyer_intent', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    intent = JSON.parse(response.body)
    expect(intent['taxonomy']).to include('profile', 'pricing', 'alternatives', 'category', 'compare', 'product')
    expect(intent['fabricating_signals_prohibited']).to be(true)

    get '/api/v1/admin/mission_control_resources/companies', headers: headers_for(consumer)
    expect(response).to have_http_status(:forbidden)
  end

  it 'enforces task DAG dependency cycles and blocks readiness until dependency completes' do
    t1 = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid, title: 'Dep 1', department: 'companies', priority: 'p1')
    t2 = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid, title: 'Dep 2', department: 'companies', priority: 'p1')

    post "/api/v1/admin/mission_control_tasks/#{t2.id}/add_dependency",
         params: { depends_on_task_id: t1.id }, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:created)

    # Reverse dependency creates cycle -> must fail
    post "/api/v1/admin/mission_control_tasks/#{t1.id}/add_dependency",
         params: { depends_on_task_id: t2.id }, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    # t2 cannot move to ready while t1 is backlog
    post "/api/v1/admin/mission_control_tasks/#{t2.id}/transition",
         params: { transition: { target: 'ready', expected_version: 0, reason: 'Try early ready' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    get '/api/v1/admin/mission_control_tasks/metrics', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).fetch('total')).to be >= 2
  end
end

