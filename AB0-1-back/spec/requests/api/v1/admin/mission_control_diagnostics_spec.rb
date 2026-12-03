# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Mission Control diagnostics', type: :request do
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }
  let(:path) { '/api/v1/admin/mission_control_diagnostics' }

  def headers_for(user)
    token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i,
                         jti: SecureRandom.uuid }, Rails.application.secret_key_base, 'HS256')
    { 'Authorization' => "Bearer #{token}" }
  end

  around do |example|
    keys = %w[MISSION_CONTROL_DIAGNOSTICS_ENABLED MISSION_CONTROL_APPROVER_USER_ID
              MISSION_CONTROL_APPROVER_ADMIN_USER_ID MISSION_CONTROL_DEPLOYMENT_ID]
    previous = keys.to_h { |key| [key, ENV[key]] }
    keys.each { |key| ENV.delete(key) }
    ENV['MISSION_CONTROL_DIAGNOSTICS_ENABLED'] = 'true'
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  it 'reports missing approval prerequisites without claiming readiness' do
    get "#{path}/readiness", headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    body = JSON.parse(response.body)
    expect(body).to include('execution_enabled' => false, 'production_ready' => false,
                            'approver_binding_configured' => false)
    expect(body.fetch('blockers')).to include('approver_binding_not_configured',
                                             'step_up_authentication_not_implemented')
    expect(body.fetch('missing_tables')).to be_empty
    expect(body).not_to have_key('otp_secret')
    expect(response.headers['Cache-Control']).to include('no-store')
  end

  it 'enumerates real admin route candidates without claiming coverage' do
    get "#{path}/inventory", headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    body = JSON.parse(response.body)
    expect(body.fetch('candidate_count')).to be > 0
    expect(body.fetch('routes').size).to eq(body.fetch('candidate_count'))
    expect(body.fetch('routes')).to all(include('parity' => 'unverified'))
    expect(body.fetch('coverage_percent')).to be_nil
    expect(body.fetch('execution_enabled')).to be(false)
  end

  it 'denies non-admins and remains off by default' do
    get "#{path}/readiness"
    expect(response).to have_http_status(:unauthorized)
    get "#{path}/inventory", headers: headers_for(consumer)
    expect(response).to have_http_status(:forbidden)
    ENV.delete('MISSION_CONTROL_DIAGNOSTICS_ENABLED')
    get "#{path}/readiness", headers: headers_for(admin)
    expect(response).to have_http_status(:not_found)
  end
end
