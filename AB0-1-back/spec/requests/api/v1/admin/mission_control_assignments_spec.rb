# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Mission Control agent assignments', type: :request do
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }
  let(:task) do
    record = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid,
                                        title: 'Auditar catálogo', department: 'products')
    record.update!(status: 'ready')
    record
  end
  let(:path) { "/api/v1/admin/mission_control_tasks/#{task.id}/assignment" }
  let(:agent_path) { '/api/v1/mission_control/agent' }

  def headers_for(user)
    token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i,
                         jti: SecureRandom.uuid }, Rails.application.secret_key_base, 'HS256')
    { 'Authorization' => "Bearer #{token}" }
  end

  def issue
    post path, params: { assignment: { executor: 'claude-code', agent_name: 'Product Agent',
                                      expected_version: task.lock_version } },
               headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:created)
    JSON.parse(response.body).fetch('agent_token')
  end

  def agent_headers(token)
    { 'Authorization' => "Bearer #{token}" }
  end

  around do |example|
    keys = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED]
    previous = keys.to_h { |key| [key, ENV[key]] }
    keys.each { |key| ENV[key] = 'true' }
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  it 'isola a credencial, bloqueia claim duplicado e guarda proposta sem executar' do
    token = issue
    assignment = MissionControlAssignment.find_by!(mission_control_task: task)
    expect(assignment.token_digest).not_to eq(token)
    expect(assignment.token_digest).to eq(Digest::SHA256.hexdigest(token))
    post "#{agent_path}/claim", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:ok)
    post "#{agent_path}/claim", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:conflict)
    post "#{agent_path}/heartbeat", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:ok)
    post "#{agent_path}/submit", params: { proposal: 'Verificar documentos oficiais.' },
                                 headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body)['execution_enabled']).to be(false)
    expect(assignment.reload.status).to eq('submitted')
    expect(assignment.proposal_digest).to eq(Digest::SHA256.hexdigest('Verificar documentos oficiais.'))
    expect(task.reload.status).to eq('ready')
    get path, headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    expect(response.body).not_to include(token)
    expect(JSON.parse(response.body)['proposal']).to eq('Verificar documentos oficiais.')
  end

  it 'nega JWT humano no endpoint de agente e token de agente no admin' do
    token = issue
    post "#{agent_path}/claim", headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unauthorized)
    get path, headers: agent_headers(token)
    expect(response).to have_http_status(:unauthorized)
    get path, headers: headers_for(consumer)
    expect(response).to have_http_status(:forbidden)
  end

  it 'revoga a credencial e invalida tarefa cuja versão mudou' do
    token = issue
    task.update!(status: 'planning')
    post "#{agent_path}/claim", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:conflict)
    post "#{path}/revoke", headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    post "#{agent_path}/claim", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:unauthorized)
  end

  it 'recusa proposta após lease expirada' do
    token = issue
    post "#{agent_path}/claim", headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:ok)
    MissionControlAssignment.find_by!(mission_control_task: task).update!(lease_until: 1.minute.ago)
    post "#{agent_path}/submit", params: { proposal: 'Plano' }, headers: agent_headers(token), as: :json
    expect(response).to have_http_status(:conflict)
  end

  it 'desliga a superfície de agentes por padrão' do
    ENV.delete('MISSION_CONTROL_AGENTS_ENABLED')
    post path, params: { assignment: {} }, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:not_found)
    post "#{agent_path}/claim", as: :json
    expect(response).to have_http_status(:not_found)
  end
end
