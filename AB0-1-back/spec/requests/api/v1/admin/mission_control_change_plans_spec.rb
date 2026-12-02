# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'Mission Control typed change plans', type: :request do
  include ActiveSupport::Testing::TimeHelpers
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }
  let(:company) { FactoryBot.create(:company, seo_title: 'Título atual da empresa solar brasileira') }
  let(:task) do
    record = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid,
                                        title: 'Revisar título SEO', department: 'companies')
    record.update!(status: 'ready')
    record
  end
  let(:proposal) do
    { operation: 'company.update_seo_title', company_id: company.id, seo_title: 'Título proposto' }.to_json
  end
  let(:proposal_digest) { Digest::SHA256.hexdigest(proposal) }
  let(:path) { "/api/v1/admin/mission_control_tasks/#{task.id}/change_plan" }

  def headers_for(user)
    token = JWT.encode({ user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i,
                         jti: SecureRandom.uuid }, Rails.application.secret_key_base, 'HS256')
    { 'Authorization' => "Bearer #{token}" }
  end

  def request_body
    { plan: { expected_version: task.lock_version, expected_proposal_digest: proposal_digest } }
  end

  let!(:assignment) do
    MissionControlAssignment.create!(
      mission_control_task: task, assigned_by: admin, executor: 'claude-code',
      agent_name: 'Company Agent', task_version: task.lock_version,
      token_digest: MissionControlAssignment.digest("mc_agent_#{'a' * 64}"),
      status: 'submitted', expires_at: 1.hour.from_now, submitted_at: Time.current,
      proposal: proposal, proposal_digest: proposal_digest
    )
  end

  def accept
    MissionControl::ReviewProposal.call(assignment: assignment, actor: admin, decision: 'accepted',
                                       expected_version: task.lock_version,
                                       expected_digest: proposal_digest, reason: 'Conferido')
  end

  around do |example|
    keys = %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
              MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED]
    previous = keys.to_h { |key| [key, ENV[key]] }
    keys.each { |key| ENV[key] = 'true' }
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  it 'constrói diff do registro real e repete idempotentemente sem mutar negócio' do
    accept
    2.times do
      post path, params: request_body, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      body = JSON.parse(response.body)
      expect(body['fresh']).to be(true)
      expect(body['execution_enabled']).to be(false)
      expect(body['data']).to include('execution_authorized' => false, 'preview_only' => true)
      expect(body.dig('data', 'payload', 'changes')).to eq([
        { 'field' => 'seo_title', 'before' => 'Título atual da empresa solar brasileira', 'after' => 'Título proposto | Avalia Solar' }
      ])
    end
    expect(MissionControlChangePlan.count).to eq(1)
    expect(company.reload.seo_title).to eq('Título atual da empresa solar brasileira')
    company.update_columns(seo_title: 'Alterado por terceiro', updated_at: 1.second.from_now)
    get path, headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body)['fresh']).to be(false)
    post path, params: request_body, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:conflict)
  end

  it 'exige proposta aceita e recusa agente ou usuário comum' do
    post path, params: request_body, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:conflict)
    accept
    post path, params: request_body, headers: headers_for(consumer), as: :json
    expect(response).to have_http_status(:forbidden)
    post path, params: request_body, headers: { 'Authorization' => "Bearer mc_agent_#{'a' * 64}" }, as: :json
    expect(response).to have_http_status(:unauthorized)
    expect(MissionControlChangePlan.count).to eq(0)
  end

  it 'recusa plano fora do contrato, duplicidade de chave e operação arbitrária' do
    service = MissionControl::BuildChangePlan
    invalid = [
      '{"operation":"company.update_seo_title","company_id":1,"seo_title":"A","seo_title":"B"}',
      '{"operation":"company.delete","company_id":1,"seo_title":"A"}',
      '{"operation":"company.update_seo_title","company_id":1,"seo_title":"A","admin":true}',
      '{"operation":"company.update_seo_title","company_id":"1","seo_title":"A"}'
    ]
    invalid.each do |value|
      expect { service.parse(value) }.to raise_error(service::Invalid), "Unexpectedly accepted: #{value}"
    end
    expect(service.parse(proposal).fetch('seo_title')).to eq('Título proposto')
    expect { service.parse('{"operation":"company.update_seo_title","company_id":1,"seo_title":"A","seo_\\u0074itle":"B"}') }.to raise_error(service::Invalid)
  end

  it 'invalida preview por mudança de tarefa, expiração ou revogação' do
    accept
    post path, params: request_body, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    plan = MissionControlChangePlan.first!
    travel_to(plan.expires_at + 1.second) do
      get path, headers: headers_for(admin)
      expect(JSON.parse(response.body)['fresh']).to be(false)
    end
    task.update!(status: 'planning')
    get path, headers: headers_for(admin)
    expect(JSON.parse(response.body)['fresh']).to be(false)
  end

  it 'keeps apply disabled without its independent flag' do
    post "#{path}/apply", params: { execution: {} }, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:not_found)
  end

  it 'rejects an agent and an unbound operator even with apply flag' do
    keys = %w[MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID]
    previous = keys.to_h { |key| [key, ENV[key]] }
    ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] = 'true'
    ENV.delete('MISSION_CONTROL_OPERATOR_USER_ID')
    accept
    post path, params: request_body, headers: headers_for(admin), as: :json
    digest = MissionControlChangePlan.first!.digest
    body = { execution: { digest: digest, reason: 'Checked', password: 'not-a-real-password', otp: '000000' } }
    post "#{path}/apply", params: body, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:forbidden)
    post "#{path}/apply", params: body, headers: { 'Authorization' => "Bearer mc_agent_#{'a' * 64}" }, as: :json
    expect(response).to have_http_status(:unauthorized)
    expect(MissionControlExecution.count).to eq(0)
    expect(task.reload.status).to eq('ready')
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  describe 'local apply with real TOTP' do
    let(:operator_password) { 'LocalTestPassword123!' }
    let(:otp_secret) { ROTP::Base32.random(32) }
    let(:mfa_admin) do
      FactoryBot.create(:admin_user, password: operator_password, password_confirmation: operator_password)
    end

    around do |example|
      keys = %w[MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
                MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET]
      previous = keys.to_h { |key| [key, ENV[key]] }
      ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] = 'true'
      ENV['MISSION_CONTROL_OPERATOR_USER_ID'] = admin.id.to_s
      ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = mfa_admin.id.to_s
      ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'] = otp_secret
      example.run
    ensure
      previous.each { |key, value| ENV[key] = value }
    end

    def apply_body(plan, code, password = operator_password)
      { execution: { digest: plan.digest, reason: 'Reviewed exact plan', password: password, otp: code } }
    end

    def build_preview
      accept
      post path, params: request_body, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      MissionControlChangePlan.find_by!(mission_control_assignment: assignment)
    end

    it 'applies the reviewed change with MFA, persists receipt and rejects replay' do
      plan = build_preview
      code = ROTP::TOTP.new(otp_secret).now
      post "#{path}/apply", params: apply_body(plan, code, 'wrong-password'), headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:forbidden)
      post "#{path}/apply", params: apply_body(plan, code), headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok), response.body
      receipt = JSON.parse(response.body).fetch('data')
      expect(receipt).to include('digest' => plan.digest, 'status' => 'done')
      expect(company.reload.seo_title).to eq(plan.payload.fetch('changes').first.fetch('after'))
      expect(task.reload.status).to eq('done')
      expect(task.mission_control_task_events.last.to_status).to eq('done')
      get "#{path}/receipt", headers: headers_for(admin)
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data')).to eq(receipt)
      post "#{path}/apply", params: apply_body(plan, code), headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:forbidden)
      expect(MissionControlExecution.where(mission_control_change_plan: plan).count).to eq(1)
      expect(mfa_admin.reload.mission_control_otp_consumed_at).to be_present
    end

    it 'rejects stale snapshots without mutation or completion' do
      plan = build_preview
      company.update_columns(seo_title: 'Concurrent change', updated_at: Time.current + 1.second)
      post "#{path}/apply", params: apply_body(plan, ROTP::TOTP.new(otp_secret).now), headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
      expect(company.reload.seo_title).to eq('Concurrent change')
      expect(task.reload.status).to eq('ready')
      expect(MissionControlExecution.where(mission_control_change_plan: plan)).not_to exist
      expect(mfa_admin.reload.mission_control_otp_consumed_at).to be_present
    end
  end

  it 'permanece desabilitado sem flag' do
    ENV.delete('MISSION_CONTROL_PLANS_ENABLED')
    get path, headers: headers_for(admin)
    expect(response).to have_http_status(:not_found)
  end
end
