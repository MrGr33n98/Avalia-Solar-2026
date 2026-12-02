# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Mission Control tasks', type: :request do
  let(:path) { '/api/v1/admin/mission_control_tasks' }
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }
  let(:payload) do
    { task: { request_id: SecureRandom.uuid, title: 'Auditar catálogo', department: 'products',
              priority: 'p1', status: 'done', created_by_id: consumer.id } }
  end

  def headers_for(user)
    token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i,
                         jti: SecureRandom.uuid }, Rails.application.secret_key_base, 'HS256')
    { 'Authorization' => "Bearer #{token}" }
  end

  around do |example|
    previous = ENV['MISSION_CONTROL_TASKS_ENABLED']
    ENV['MISSION_CONTROL_TASKS_ENABLED'] = 'true'
    example.run
  ensure
    ENV['MISSION_CONTROL_TASKS_ENABLED'] = previous
  end

  it 'fica desabilitado sem flag explícita' do
    ENV.delete('MISSION_CONTROL_TASKS_ENABLED')
    get path, headers: headers_for(admin)
    expect(response).to have_http_status(:not_found)
  end

  it 'nega anônimo e usuário comum' do
    get path
    expect(response).to have_http_status(:unauthorized)
    post path, params: payload, headers: headers_for(consumer), as: :json
    expect(response).to have_http_status(:forbidden)
  end

  it 'registra apenas backlog e ignora identidade e estado enviados' do
    post path, params: payload, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    task = MissionControlTask.find_by!(request_id: payload[:task][:request_id])
    expect(task.created_by).to eq(admin)
    expect(task.status).to eq('backlog')
    expect(JSON.parse(response.body)['execution_enabled']).to be(false)
  end

  it 'não duplica a mesma solicitação e bloqueia mudança de payload' do
    2.times do
      post path, params: payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
    end
    expect(MissionControlTask.where(request_id: payload[:task][:request_id]).count).to eq(1)
    payload[:task][:title] = 'Outro plano'
    post path, params: payload, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:conflict)
  end
end
