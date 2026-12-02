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
    keys = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED MISSION_CONTROL_REVIEWS_ENABLED]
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

  it 'returns only the assigned brief and denies it after revocation' do
    token = issue
    task.update_columns(description: 'Check official catalog data')
    get "#{agent_path}/brief", headers: agent_headers(token)
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).fetch('task')).to include('id' => task.id, 'description' => 'Check official catalog data')
    expect(response.body).not_to include(token)
    get "#{agent_path}/brief", headers: headers_for(admin)
    expect(response).to have_http_status(:unauthorized)
    post "#{path}/revoke", headers: headers_for(admin), as: :json
    get "#{agent_path}/brief", headers: agent_headers(token)
    expect(response).to have_http_status(:unauthorized)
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
  describe 'proposal review' do
    let(:queue_path) { '/api/v1/admin/mission_control_proposal_reviews' }
    let(:proposal) { 'Analisar documentos oficiais e apresentar evidências.' }
    let(:digest) { Digest::SHA256.hexdigest(proposal) }

    before do
      @agent_token = issue
      post "#{agent_path}/claim", headers: agent_headers(@agent_token), as: :json
      expect(response).to have_http_status(:ok)
      post "#{agent_path}/submit", params: { proposal: proposal },
                                   headers: agent_headers(@agent_token), as: :json
      expect(response).to have_http_status(:ok)
    end

    def review_payload(decision = 'accepted', version = task.lock_version, hash = digest)
      { review: { decision: decision, expected_version: version, expected_digest: hash,
                  reason: 'Revisado pelo operador' } }
    end

    it 'lista propostas, registra revisão exata e impede duplicidade sem executar' do
      get queue_path, headers: headers_for(admin)
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data').map { |row| row['task_id'] }).to include(task.id)
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      body = JSON.parse(response.body)
      expect(body.fetch('review')).to include('decision' => 'accepted', 'reviewed_by_id' => admin.id,
                                             'proposal_digest' => digest, 'execution_authorized' => false)
      expect(body.fetch('execution_enabled')).to be(false)
      expect(task.reload.status).to eq('ready')
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
      expect(MissionControlProposalReview.count).to eq(1)
      get queue_path, headers: headers_for(admin)
      expect(JSON.parse(response.body).fetch('data').map { |row| row['task_id'] }).not_to include(task.id)
      get path, headers: headers_for(admin)
      expect(JSON.parse(response.body).fetch('review').fetch('decision')).to eq('accepted')
    end

    it 'rejeita a proposta sem autorizar execução' do
      post "#{path}/review", params: review_payload('rejected'), headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      expect(JSON.parse(response.body).fetch('review')).to include('decision' => 'rejected', 'execution_authorized' => false)
    end

    it 'nega token de agente, usuário comum, digest incorreto e versão obsoleta' do
      post "#{path}/review", params: review_payload, headers: agent_headers(@agent_token), as: :json
      expect(response).to have_http_status(:unauthorized)
      post "#{path}/review", params: review_payload, headers: headers_for(consumer), as: :json
      expect(response).to have_http_status(:forbidden)
      post "#{path}/review", params: review_payload('accepted', task.lock_version, '0' * 64),
                             headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
      task.update!(status: 'planning')
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
      expect(MissionControlProposalReview.count).to eq(0)
    end

    it 'recusa revisão de proposta expirada ou revogada' do
      assignment = MissionControlAssignment.find_by!(mission_control_task: task)
      assignment.update!(submitted_at: 25.hours.ago)
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
      assignment.update!(submitted_at: Time.current)
      post "#{path}/revoke", headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
    end

    it 'mantém revisão desligada sem flag explícita' do
      ENV.delete('MISSION_CONTROL_REVIEWS_ENABLED')
      post "#{path}/review", params: review_payload, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:not_found)
      get queue_path, headers: headers_for(admin)
      expect(response).to have_http_status(:not_found)
    end
  end

end
