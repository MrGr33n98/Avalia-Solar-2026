# frozen_string_literal: true

require 'rails_helper'
require 'rotp'

RSpec.describe 'Mission Control Enterprise Adapters', type: :request do
  include ActiveSupport::Testing::TimeHelpers
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:consumer) { FactoryBot.create(:user, role: 'user') }
  let(:admin_user) do
    AdminUser.create!(
      email: "mc-ent-#{SecureRandom.hex(4)}@example.com",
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

  def create_and_apply_plan(department:, title:, proposal_hash:)
    post '/api/v1/admin/mission_control_tasks',
         params: { task: { request_id: SecureRandom.uuid, title: title, department: department, priority: 'p1' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    task_id = JSON.parse(response.body).dig('data', 'id')

    post "/api/v1/admin/mission_control_tasks/#{task_id}/transition",
         params: { transition: { target: 'ready', expected_version: 0, reason: 'Ready for agent' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)

    post "/api/v1/admin/mission_control_tasks/#{task_id}/assignment",
         params: { assignment: { executor: 'claude-code', agent_name: 'enterprise-agent', expected_version: 1 } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:created)
    agent_token = JSON.parse(response.body).fetch('agent_token')

    post '/api/v1/mission_control/agent/claim', headers: { 'Authorization' => "Bearer #{agent_token}" }, as: :json
    expect(response).to have_http_status(:ok)

    proposal_json = proposal_hash.to_json
    post '/api/v1/mission_control/agent/submit',
         params: { proposal: proposal_json },
         headers: { 'Authorization' => "Bearer #{agent_token}" }, as: :json
    expect(response).to have_http_status(:ok)
    proposal_digest = Digest::SHA256.hexdigest(proposal_json)

    post "/api/v1/admin/mission_control_tasks/#{task_id}/assignment/review",
         params: { review: { decision: 'accepted', expected_version: 1, expected_digest: proposal_digest, reason: 'Verified' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:created)

    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: proposal_digest } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    plan_digest = JSON.parse(response.body).dig('data', 'digest')

    otp = ROTP::TOTP.new(otp_secret).now
    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan/apply",
         params: { execution: { digest: plan_digest, reason: 'Approved apply', password: 'Correct-Horse-Battery-99!', otp: otp } },
         headers: headers_for(admin), as: :json
    [task_id, plan_digest, JSON.parse(response.body)]
  end

  around do |example|
    keys = %w[
      MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED
      MISSION_CONTROL_REVIEWS_ENABLED MISSION_CONTROL_PLANS_ENABLED
      MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
      MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET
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
    example.run
  ensure
    prev.each { |k, v| ENV[k] = v }
  end

  it 'exposes capability discovery catalog with server-side risk tiers' do
    get '/api/v1/admin/mission_control_adapters', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    body = JSON.parse(response.body)
    expect(body.fetch('count')).to be >= 80
    ops = body.fetch('adapters').map { |a| a['operation'] }
    expect(ops).to include('company.approve', 'product.create', 'review.approve', 'billing_subscription.mark_enterprise')

    get '/api/v1/admin/mission_control_adapters', headers: headers_for(consumer)
    expect(response).to have_http_status(:forbidden)
  end

  it 'executes multi-field company profile, product creation, and review approval with snapshot' do
    cat = FactoryBot.create(:category)
    company = FactoryBot.create(:company, name: 'Solar Alpha', status: 'pending', moderation_status: 'pending_review', categories: [cat])
    task_id, _digest, receipt_body = create_and_apply_plan(
      department: 'companies',
      title: 'Approve Solar Alpha',
      proposal_hash: { operation: 'company.approve', company_id: company.id, reason: 'Docs verified' }
    )
    expect(response).to have_http_status(:ok)
    expect(receipt_body.dig('data', 'status')).to eq('done')
    expect(company.reload.moderation_status).to eq('approved')
    expect(MissionControlSnapshot.where(record_type: 'Company', record_id: company.id).count).to eq(1)
    expect(MissionControlTask.find(task_id).status).to eq('done')

    travel 35.seconds
    _t2, _d2, prod_receipt = create_and_apply_plan(
      department: 'products',
      title: 'Create inverter SKU',
      proposal_hash: {
        operation: 'product.create',
        name: 'Inversor Hibrido 8kW',
        sku: "INV-8K-#{SecureRandom.hex(3)}",
        company_id: company.id,
        price: 12_500.0,
        stock: 15,
        status: 'active'
      }
    )
    expect(response).to have_http_status(:ok)
    expect(prod_receipt.dig('data', 'status')).to eq('done')
    expect(Product.where(company_id: company.id).count).to eq(1)
  end

  it 'prevents category hierarchy cycles and rejects arbitrary extra fields or duplicate keys' do
    parent = FactoryBot.create(:category, name: 'Solar', status: 'active', kind: 'main')
    child = FactoryBot.create(:category, name: 'Inversores', status: 'active', kind: 'sub', parent: parent)

    expect do
      MissionControl::TypedAdapters.validate_input!('operation' => 'company.approve', 'company_id' => 1, 'evil_field' => 'x')
    end.to raise_error(MissionControl::TypedAdapters::Invalid)

    expect do
      MissionControl::SafeJsonParser.parse_object('{"operation":"company.approve","operation":"product.create"}')
    end.to raise_error(MissionControl::SafeJsonParser::Invalid)

    expect do
      MissionControl::TypedAdapters.changes(parent, 'operation' => 'category.reparent', 'category_id' => parent.id, 'parent_id' => child.id)
    end.to raise_error(MissionControl::TypedAdapters::Invalid)
  end

  it 'blocks R4 execution without explicit R4 confirmation' do
    target_user = FactoryBot.create(:user, role: 'user')
    post '/api/v1/admin/mission_control_tasks',
         params: { task: { request_id: SecureRandom.uuid, title: 'Approve user R4', department: 'security', priority: 'p1' } },
         headers: headers_for(admin), as: :json
    task_id = JSON.parse(response.body).dig('data', 'id')
    post "/api/v1/admin/mission_control_tasks/#{task_id}/transition",
         params: { transition: { target: 'ready', expected_version: 0, reason: 'Ready' } },
         headers: headers_for(admin), as: :json
    post "/api/v1/admin/mission_control_tasks/#{task_id}/assignment",
         params: { assignment: { executor: 'internal', agent_name: 'security-agent', expected_version: 1 } },
         headers: headers_for(admin), as: :json
    agent_token = JSON.parse(response.body).fetch('agent_token')
    post '/api/v1/mission_control/agent/claim', headers: { 'Authorization' => "Bearer #{agent_token}" }, as: :json
    proposal = { operation: 'user.approve', user_id: target_user.id, reason: 'KYC checked' }.to_json
    post '/api/v1/mission_control/agent/submit', params: { proposal: proposal }, headers: { 'Authorization' => "Bearer #{agent_token}" }, as: :json
    p_digest = Digest::SHA256.hexdigest(proposal)
    post "/api/v1/admin/mission_control_tasks/#{task_id}/assignment/review",
         params: { review: { decision: 'accepted', expected_version: 1, expected_digest: p_digest, reason: 'OK' } },
         headers: headers_for(admin), as: :json
    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: p_digest } },
         headers: headers_for(admin), as: :json
    plan_digest = JSON.parse(response.body).dig('data', 'digest')

    otp = ROTP::TOTP.new(otp_secret).now
    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan/apply",
         params: { execution: { digest: plan_digest, reason: 'Attempt without R4 confirm', password: 'Correct-Horse-Battery-99!', otp: otp } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:forbidden)
  end
end
