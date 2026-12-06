# frozen_string_literal: true

require 'rails_helper'
require 'rotp'

RSpec.describe 'Mission Control Governed CRM Email', type: :request do
  include ActiveJob::TestHelper

  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:admin_user) do
    AdminUser.create!(
      email: "mc-email-#{SecureRandom.hex(4)}@example.com",
      password: 'Correct-Horse-Battery-99!',
      password_confirmation: 'Correct-Horse-Battery-99!'
    )
  end
  let(:otp_secret) { 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }
  let!(:company) { FactoryBot.create(:company, status: 'active') }

  def headers_for(user)
    token = JWT.encode(
      { user_id: user.id, typ: 'access', exp: 1.hour.from_now.to_i, jti: SecureRandom.uuid },
      Rails.application.secret_key_base,
      'HS256'
    )
    { 'Authorization' => "Bearer #{token}" }
  end

  def submit_and_review(title:, proposal_hash:)
    post '/api/v1/admin/mission_control_tasks',
         params: { task: { request_id: SecureRandom.uuid, title: title, department: 'crm', priority: 'p1' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    task_id = JSON.parse(response.body).dig('data', 'id')

    post "/api/v1/admin/mission_control_tasks/#{task_id}/transition",
         params: { transition: { target: 'ready', expected_version: 0, reason: 'Ready for email proposal' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)

    post "/api/v1/admin/mission_control_tasks/#{task_id}/assignment",
         params: { assignment: { executor: 'internal', agent_name: 'crm-email-dispatcher', expected_version: 1 } },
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
         params: { review: { decision: 'accepted', expected_version: 1, expected_digest: proposal_digest, reason: 'Email reviewed' } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:created)

    [task_id, proposal_digest]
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
    prev_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    example.run
  ensure
    ActiveJob::Base.queue_adapter = prev_adapter if defined?(prev_adapter) && prev_adapter
    prev.each { |k, v| v.nil? ? ENV.delete(k) : ENV[k] = v }
  end

  it 'queues governed crm_email.send via AWS SES / SendEmailJob with MFA and snapshot' do
    proposal = {
      'operation' => 'crm_email.send',
      'company_id' => company.id,
      'to_email' => 'cliente@solar-example.com',
      'from_email' => 'comercial@avaliasolar.com.br',
      'cc' => ['copia@solar-example.com'],
      'subject' => 'Proposta Comercial Avalia Solar',
      'body_text' => "Olá!\nSegue nossa proposta comercial.",
      'reason' => 'Follow-up de proposta comercial'
    }

    task_id, proposal_digest = submit_and_review(title: 'Enviar e-mail comercial', proposal_hash: proposal)

    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: proposal_digest } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    plan_body = JSON.parse(response.body)
    plan_digest = plan_body.dig('data', 'digest')
    changes = plan_body.dig('data', 'payload', 'changes')
    expect(changes).to include(a_hash_including('field' => 'provider_route', 'after' => 'aws_ses_api'))

    otp = ROTP::TOTP.new(otp_secret).now
    expect do
      post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan/apply",
           params: { execution: { digest: plan_digest, reason: 'Aprovado com MFA', password: 'Correct-Horse-Battery-99!', otp: otp } },
           headers: headers_for(admin), as: :json
    end.to have_enqueued_job(::Sales::SendEmailJob)

    expect(response).to have_http_status(:ok)
    email = ::Sales::EmailMessage.last
    expect(email).to be_present
    expect(email.from_email).to eq('comercial@avaliasolar.com.br')
    expect(email.to_email).to eq('cliente@solar-example.com')
    expect(email.status).to eq('queued')
    expect(email.metadata['source']).to eq('mission_control_cli')

    snapshot = MissionControlSnapshot.last
    expect(snapshot.record_type).to eq('Sales::EmailMessage')
    expect(snapshot.reversibility).to eq('irreversible_external')
  end

  it 'routes through connected Zoho mailbox when available and redacts tokens on resource read' do
    zoho = ::Sales::EmailAccount.create!(
      company: company,
      user: admin,
      email: 'vendas@avaliasolar.com.br',
      provider: 'zoho',
      connection_status: 'healthy',
      sync_status: 'healthy',
      access_token_encrypted: 'secret-zoho-access',
      refresh_token_encrypted: 'secret-zoho-refresh'
    )

    proposal = {
      'operation' => 'crm_email.send',
      'company_id' => company.id,
      'to_email' => 'lead@solar-example.com',
      'subject' => 'Contato via Zoho',
      'body_text' => 'Mensagem oficial',
      'sales_email_account_id' => zoho.id,
      'reason' => 'Disparo via Zoho conectado'
    }

    task_id, proposal_digest = submit_and_review(title: 'Disparo via Zoho', proposal_hash: proposal)
    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: proposal_digest } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    changes = JSON.parse(response.body).dig('data', 'payload', 'changes')
    expect(changes).to include(a_hash_including('field' => 'provider_route', 'after' => 'zoho_mail_api'))
    expect(changes).to include(a_hash_including('field' => 'from_email', 'after' => 'vendas@avaliasolar.com.br'))

    get '/api/v1/admin/mission_control_resources/sales_email_accounts', headers: headers_for(admin)
    expect(response).to have_http_status(:ok)
    body = response.body
    expect(body).not_to include('secret-zoho-access')
    expect(body).not_to include('secret-zoho-refresh')
    expect(body).to include('[REDACTED]')
  end

  it 'blocks non-official sender domain, suppressed emails and LGPD revoked contacts' do
    # 1. Non-official domain rejected
    bad_sender = {
      'operation' => 'crm_email.send',
      'company_id' => company.id,
      'to_email' => 'cliente@solar-example.com',
      'from_email' => 'spoof@evil.com',
      'subject' => 'Teste',
      'body_text' => 'Corpo',
      'reason' => 'Teste domínio'
    }
    task_id, digest = submit_and_review(title: 'Bad sender', proposal_hash: bad_sender)
    post "/api/v1/admin/mission_control_tasks/#{task_id}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: digest } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    # 2. Suppressed email rejected
    ::Sales::EmailSuppression.create!(company: company, email: 'bloqueado@solar-example.com', reason: 'unsubscribe')
    suppressed_prop = {
      'operation' => 'crm_email.send',
      'company_id' => company.id,
      'to_email' => 'bloqueado@solar-example.com',
      'subject' => 'Teste',
      'body_text' => 'Corpo',
      'reason' => 'Teste suppression'
    }
    task_id2, digest2 = submit_and_review(title: 'Suppressed recipient', proposal_hash: suppressed_prop)
    post "/api/v1/admin/mission_control_tasks/#{task_id2}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: digest2 } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    # 3. LGPD revoked consent rejected
    account = ::Sales::Account.create!(company: company, owner: admin, name: 'Solar Lead LTDA')
    contact = ::Sales::Contact.create!(account: account, first_name: 'Ana', email: 'optout@solar-example.com')
    ::Sales::Consent.create!(contact: contact, purpose: 'email', lawful_basis: 'consent', granted: false, revoked_at: Time.current)
    revoked_prop = {
      'operation' => 'crm_email.send',
      'company_id' => company.id,
      'to_email' => 'optout@solar-example.com',
      'subject' => 'Teste LGPD',
      'body_text' => 'Corpo',
      'reason' => 'Teste opt-out'
    }
    task_id3, digest3 = submit_and_review(title: 'LGPD opt-out', proposal_hash: revoked_prop)
    post "/api/v1/admin/mission_control_tasks/#{task_id3}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: digest3 } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)
  end

  it 'queues crm_email.send_template for active template and blocks inactive templates' do
    active_tpl = ::Sales::EmailTemplate.create!(
      company: company,
      name: 'Boas-vindas Solar',
      subject_template: 'Bem-vindo à Avalia Solar',
      body_html: '<p>Olá {{contact.first_name}}!</p>',
      status: 'active'
    )
    archived_tpl = ::Sales::EmailTemplate.create!(
      company: company,
      name: 'Template antigo',
      subject_template: 'Antigo',
      body_html: '<p>Antigo</p>',
      status: 'archived'
    )

    bad_prop = {
      'operation' => 'crm_email.send_template',
      'sales_email_template_id' => archived_tpl.id,
      'to_email' => 'cliente@solar-example.com',
      'reason' => 'Tentar template arquivado'
    }
    task_bad, digest_bad = submit_and_review(title: 'Archived template', proposal_hash: bad_prop)
    post "/api/v1/admin/mission_control_tasks/#{task_bad}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: digest_bad } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:unprocessable_entity)

    ok_prop = {
      'operation' => 'crm_email.send_template',
      'sales_email_template_id' => active_tpl.id,
      'to_email' => 'cliente@solar-example.com',
      'reason' => 'Enviar template ativo'
    }
    task_ok, digest_ok = submit_and_review(title: 'Active template', proposal_hash: ok_prop)
    post "/api/v1/admin/mission_control_tasks/#{task_ok}/change_plan",
         params: { plan: { expected_version: 1, expected_proposal_digest: digest_ok } },
         headers: headers_for(admin), as: :json
    expect(response).to have_http_status(:ok)
    plan_digest = JSON.parse(response.body).dig('data', 'digest')

    otp = ROTP::TOTP.new(otp_secret).now
    expect do
      post "/api/v1/admin/mission_control_tasks/#{task_ok}/change_plan/apply",
           params: { execution: { digest: plan_digest, reason: 'Aprovado template', password: 'Correct-Horse-Battery-99!', otp: otp } },
           headers: headers_for(admin), as: :json
    end.to have_enqueued_job(::Sales::SendEmailJob)
    expect(response).to have_http_status(:ok)
  end
end

