# frozen_string_literal: true

require 'rails_helper'
require 'rotp'

RSpec.describe 'Mission Control Security & Adversarial Controls', type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:admin_user) do
    AdminUser.create!(
      email: "mc-sec-#{SecureRandom.hex(4)}@example.com",
      password: 'Correct-Horse-Battery-99!',
      password_confirmation: 'Correct-Horse-Battery-99!'
    )
  end
  let(:otp_secret) { 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }

  def headers_for(user)
    token = JWT.encode(
      { user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i, jti: SecureRandom.uuid },
      Rails.application.secret_key_base,
      'HS256'
    )
    { 'Authorization' => "Bearer #{token}" }
  end

  around do |example|
    keys = %w[
      MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
      MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED
      MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
      MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET
      MISSION_CONTROL_BULK_READ_ENABLED MISSION_CONTROL_BULK_PREVIEW_ENABLED
      MISSION_CONTROL_BULK_APPROVAL_ENABLED MISSION_CONTROL_BULK_EXECUTION_ENABLED
      MISSION_CONTROL_BULK_ROLLBACK_ENABLED MISSION_CONTROL_KILL_SWITCH
    ]
    prev = keys.to_h { |k| [k, ENV[k]] }
    ENV['MISSION_CONTROL_TASKS_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_AGENTS_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_REVIEWS_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_PLANS_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_OPERATOR_USER_ID'] = admin.id.to_s
    ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = admin_user.id.to_s
    ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'] = otp_secret
    %w[READ PREVIEW APPROVAL EXECUTION ROLLBACK].each { |stage| ENV["MISSION_CONTROL_BULK_#{stage}_ENABLED"] = 'true' }
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    example.run
  ensure
    prev.each { |k, v| ENV[k] = v }
  end

  it 'rejects agent bearer token on administrative orchestration and recovery endpoints' do
    agent_headers = { 'Authorization' => "Bearer mc_agent_#{'f' * 64}" }
    get '/api/v1/admin/mission_control_agents', headers: agent_headers
    expect(response).to have_http_status(:unauthorized)

    get '/api/v1/admin/mission_control_bulk_batches', headers: agent_headers
    expect(response).to have_http_status(:unauthorized)

    get '/api/v1/admin/mission_control_recovery/dead_letters', headers: agent_headers
    expect(response).to have_http_status(:unauthorized)
  end

  it 'blocks irreversible external rollback and requires explicit acknowledgement when record changed post-execution' do
    company = FactoryBot.create(:company, name: 'Stale Guard Solar', seo_title: 'Original Title Energia Solar Brasil', status: 'active')
    task = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid, title: 'SEO change', department: 'companies', priority: 'p2')
    task.update!(status: 'ready')
    assignment, _tok = MissionControl::AgentAssignment.issue!(task: task, actor: admin, executor: 'internal', agent_name: 'jev', expected_version: task.lock_version)
    proposal = { operation: 'company.update_seo_title', company_id: company.id, seo_title: 'Updated Title Energia Solar Brasil' }.to_json
    assignment.update!(status: 'submitted', proposal: proposal, proposal_digest: Digest::SHA256.hexdigest(proposal), submitted_at: Time.current)
    MissionControl::ReviewProposal.call(assignment: assignment, actor: admin, decision: 'accepted', expected_version: task.lock_version, expected_digest: assignment.proposal_digest, reason: 'OK')
    plan = MissionControl::BuildChangePlan.call(assignment: assignment, actor: admin, expected_version: task.lock_version, expected_proposal_digest: assignment.proposal_digest)
    receipt = MissionControl::ApplyChangePlan.call(plan: plan, actor: admin, digest: plan.digest, reason: 'Apply', password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now)

    # Mutate company concurrently after execution
    company.update!(seo_title: 'Concurrent External Edit Solar Brasil')

    post "/api/v1/admin/mission_control_recovery/executions/#{receipt.id}/rollback_preview", headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    comp = JSON.parse(response.body).fetch('data')
    expect(comp['stale_record_detected']).to be(true)

    post "/api/v1/admin/mission_control_recovery/compensation_plans/#{comp['id']}/approve",
         params: { digest: comp['digest'], reason: 'Approve revert' }, headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)

    # Without acknowledge_stale -> must fail with 409 Conflict
    travel(35.seconds) do
      post "/api/v1/admin/mission_control_recovery/compensation_plans/#{comp['id']}/apply",
           params: { digest: comp['digest'], password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)
    end

    # Irreversible external snapshot cannot be rolled back
    snap = MissionControlSnapshot.find(comp['snapshot_id'])
    snap.update!(reversibility: 'irreversible_external')
    post "/api/v1/admin/mission_control_recovery/executions/#{receipt.id}/rollback_preview", headers: headers_for(admin), as: :json
    expect(JSON.parse(response.body).dig('data', 'status')).to eq('blocked_irreversible')
  end

  it 'supports bulk pause and resume without duplicating already succeeded items' do
    c1 = FactoryBot.create(:company, name: 'Pause One', status: 'active')
    c2 = FactoryBot.create(:company, name: 'Pause Two', status: 'active')
    csv = "company_id,seo_title\n#{c1.id},Pause Title One Energia Solar Brasil\n#{c2.id},Pause Title Two Energia Solar Brasil\n"

    batch = MissionControl::BulkEngine.create_and_preview!(actor: admin, operation: 'company.update_seo_title', source_format: 'csv', raw_payload: csv, chunk_size: 1)
    MissionControl::BulkEngine.approve!(batch: batch, actor: admin, expected_digest: batch.batch_digest, reason: 'Approve', password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now)

    # Pause before executing, then resume
    post "/api/v1/admin/mission_control_bulk_batches/#{batch.id}/pause", headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    expect(JSON.parse(response.body).dig('data', 'status')).to eq('paused')

    post "/api/v1/admin/mission_control_bulk_batches/#{batch.id}/resume", headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    resumed = JSON.parse(response.body).fetch('data')
    expect(resumed['status']).to eq('completed')
    expect(resumed['succeeded_items']).to eq(2)
  end

  it 'rejects cross-department proposal and unknown operations' do
    task = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid, title: 'Products task', department: 'products', priority: 'p1')
    task.update!(status: 'ready')
    company = FactoryBot.create(:company)
    assignment, _tok = MissionControl::AgentAssignment.issue!(task: task, actor: admin, executor: 'internal', agent_name: 'prd', expected_version: task.lock_version)
    wrong_dept = { operation: 'company.update_seo_title', company_id: company.id, seo_title: 'Wrong Dept Energia Solar Brasil' }.to_json
    assignment.update!(status: 'submitted', proposal: wrong_dept, proposal_digest: Digest::SHA256.hexdigest(wrong_dept), submitted_at: Time.current)
    MissionControl::ReviewProposal.call(assignment: assignment, actor: admin, decision: 'accepted', expected_version: task.lock_version, expected_digest: assignment.proposal_digest, reason: 'Check')

    expect do
      MissionControl::BuildChangePlan.call(assignment: assignment, actor: admin, expected_version: task.lock_version, expected_proposal_digest: assignment.proposal_digest)
    end.to raise_error(MissionControl::BuildChangePlan::Conflict)

    expect do
      MissionControl::TypedAdapters.validate_input!('operation' => 'sql.exec', 'query' => 'DROP TABLE users')
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
  end
end

