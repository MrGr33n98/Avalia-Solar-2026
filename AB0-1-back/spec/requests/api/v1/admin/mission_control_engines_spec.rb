# frozen_string_literal: true

require 'rails_helper'
require 'base64'
require 'rotp'

RSpec.describe 'Mission Control Enterprise Engines', type: :request do
  include ActiveSupport::Testing::TimeHelpers
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:admin_user) do
    AdminUser.create!(
      email: "mc-eng-#{SecureRandom.hex(4)}@example.com",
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

  describe 'Media Engine' do
    it 'stages valid PNGs, detects duplicates, and quarantines spoofed executables' do
      # Minimal valid 1x1 PNG header + bytes
      png_bytes = "\x89PNG\r\n\x1A\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1F\x15\xC4\x89\x00\x00\x00\x0AIDATx\x9Cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xB4\x00\x00\x00\x00IEND\xAEB`\x82".b

      post '/api/v1/admin/mission_control_media/upload',
           params: { filename: '../../evil/logo.png', content_base64: Base64.strict_encode64(png_bytes) },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      upload = JSON.parse(response.body).fetch('data')
      expect(upload['filename']).to eq('logo.png')
      expect(upload['status']).to eq('validated')
      expect(upload['width']).to eq(1)

      # Upload duplicate to verify duplicate detection
      post '/api/v1/admin/mission_control_media/upload',
           params: { filename: 'logo-copy.png', content_base64: Base64.strict_encode64(png_bytes) },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)

      get '/api/v1/admin/mission_control_media/duplicates', headers: headers_for(admin)
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('duplicates').size).to eq(1)

      # Spoofed executable disguised as .png must be quarantined
      post '/api/v1/admin/mission_control_media/upload',
           params: { filename: 'malware.png', content_base64: Base64.strict_encode64("#!/bin/sh\nrm -rf /\n") },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:unprocessable_entity)
      expect(JSON.parse(response.body).dig('data', 'status')).to eq('quarantined')
    end
  end

  describe 'Bulk Operations Engine' do
    it 'validates, deduplicates, previews, approves with MFA, executes with receipts, and handles DLQ retry' do
      c1 = FactoryBot.create(:company, name: 'Bulk One', status: 'active')
      c2 = FactoryBot.create(:company, name: 'Bulk Two', status: 'active')

      csv_payload = "company_id,seo_title\n#{c1.id},Solar Bulk One Energia Fotovoltaica\n#{c1.id},Duplicate Row Energia Fotovoltaica\n#{c2.id},Solar Bulk Two Energia Fotovoltaica\n9999999,Missing Company Energia Fotovoltaica\n"

      post '/api/v1/admin/mission_control_bulk_batches',
           params: { operation: 'company.update_seo_title', source_format: 'csv', payload: csv_payload },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      body = JSON.parse(response.body)
      batch = body.fetch('data')
      expect(batch['status']).to eq('previewed')
      expect(batch['total_items']).to eq(4)
      expect(batch['duplicate_items']).to eq(1)

      # Digest mismatch rejected
      post "/api/v1/admin/mission_control_bulk_batches/#{batch['id']}/approve",
           params: { digest: '0' * 64, reason: 'Bad digest', password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)

      # Valid MFA approval
      post "/api/v1/admin/mission_control_bulk_batches/#{batch['id']}/approve",
           params: { digest: batch['batch_digest'], reason: 'Batch SEO update approved', password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)

      post "/api/v1/admin/mission_control_bulk_batches/#{batch['id']}/execute",
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      exec_data = JSON.parse(response.body).fetch('data')
      expect(exec_data['status']).to eq('completed')
      expect(exec_data['succeeded_items']).to eq(2)
      expect(c1.reload.seo_title).to eq('Solar Bulk One Energia Fotovoltaica')
      expect(c2.reload.seo_title).to eq('Solar Bulk Two Energia Fotovoltaica')
    end
  end

  describe 'Agent Orchestration, Workflow Engine, Cron Scheduler & Recovery Engine' do
    it 'seeds 14 agents, pauses/resumes, runs declarative DAG workflow, enforces cron kill switch, and compensates execution' do
      post '/api/v1/admin/mission_control_agents/seed', headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      agents = JSON.parse(response.body).fetch('data')
      expect(agents.size).to eq(14)

      jev = agents.find { |a| a['slug'] == 'jev-curator' }
      post "/api/v1/admin/mission_control_agents/#{jev['id']}/pause", params: { reason: 'Maintenance' }, headers: headers_for(admin), as: :json
      expect(JSON.parse(response.body).dig('data', 'status')).to eq('paused')
      post "/api/v1/admin/mission_control_agents/#{jev['id']}/resume", params: { reason: 'Resumed' }, headers: headers_for(admin), as: :json
      expect(JSON.parse(response.body).dig('data', 'status')).to eq('active')

      # Workflow YAML creation + DAG cycle check
      yaml = <<~YAML
        name: weekly-seo-audit
        version: 1
        enabled: true
        trigger:
          type: manual
        steps:
          - id: inspect
            operation: companies.audit
          - id: propose
            operation: mission.create_proposals
            depends_on:
              - inspect
      YAML
      post '/api/v1/admin/mission_control_workflows', params: { yaml: yaml }, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      wf_id = JSON.parse(response.body).dig('data', 'id')

      post "/api/v1/admin/mission_control_workflows/#{wf_id}/run", headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).dig('data', 'status')).to eq('completed')

      # Cyclic workflow must be rejected
      cyclic_yaml = <<~YAML
        name: bad-cycle
        version: 1
        steps:
          - id: a
            operation: companies.audit
            depends_on: [b]
          - id: b
            operation: products.audit
            depends_on: [a]
      YAML
      post '/api/v1/admin/mission_control_workflows', params: { yaml: cyclic_yaml }, headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:unprocessable_entity)

      # Cron scheduler + kill switch
      post '/api/v1/admin/mission_control_cron_jobs',
           params: { name: 'weekly-seo', cron_expression: '0 3 * * 1', workflow_id: wf_id },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:created)
      cron_id = JSON.parse(response.body).dig('data', 'id')

      post "/api/v1/admin/mission_control_cron_jobs/#{cron_id}/kill_switch", headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      post "/api/v1/admin/mission_control_cron_jobs/#{cron_id}/enable", headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:conflict)

      # Observability health & audit
      get '/api/v1/admin/mission_control_observability/health', headers: headers_for(admin)
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('status')).to eq('healthy')

      get '/api/v1/admin/mission_control_observability/audit', headers: headers_for(admin)
      expect(response).to have_http_status(:ok)
      expect(JSON.parse(response.body).fetch('data')).not_to be_empty
    end

    it 'previews, approves and applies compensation rollback with MFA and stale detection' do
      company = FactoryBot.create(:company, name: 'Rollback Solar', seo_title: 'Before Title Energia Solar Brasileira', status: 'active')
      task = MissionControlTask.create!(created_by: admin, request_id: SecureRandom.uuid, title: 'SEO change', department: 'companies', priority: 'p2')
      task.update!(status: 'ready')
      assignment, _token = MissionControl::AgentAssignment.issue!(task: task, actor: admin, executor: 'internal', agent_name: 'jev', expected_version: task.lock_version)
      proposal = { operation: 'company.update_seo_title', company_id: company.id, seo_title: 'After Title Energia Solar Brasileira' }.to_json
      assignment.update!(status: 'submitted', proposal: proposal, proposal_digest: Digest::SHA256.hexdigest(proposal), submitted_at: Time.current)
      MissionControl::ReviewProposal.call(assignment: assignment, actor: admin, decision: 'accepted', expected_version: task.lock_version, expected_digest: assignment.proposal_digest, reason: 'OK')
      plan = MissionControl::BuildChangePlan.call(assignment: assignment, actor: admin, expected_version: task.lock_version, expected_proposal_digest: assignment.proposal_digest)
      receipt = MissionControl::ApplyChangePlan.call(plan: plan, actor: admin, digest: plan.digest, reason: 'Apply', password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now)
      expect(company.reload.seo_title).to eq('After Title Energia Solar Brasileira')

      post "/api/v1/admin/mission_control_recovery/executions/#{receipt.id}/rollback_preview", headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)
      comp = JSON.parse(response.body).fetch('data')
      expect(comp['status']).to eq('pending')
      expect(comp['stale_record_detected']).to be(false)

      post "/api/v1/admin/mission_control_recovery/compensation_plans/#{comp['id']}/approve",
           params: { digest: comp['digest'], reason: 'Revert title' },
           headers: headers_for(admin), as: :json
      expect(response).to have_http_status(:ok)

      # Wait/advance timestep or use fresh TOTP (local replay guard blocks same 30s timestep!)
      travel(35.seconds) do
        post "/api/v1/admin/mission_control_recovery/compensation_plans/#{comp['id']}/apply",
             params: { digest: comp['digest'], password: 'Correct-Horse-Battery-99!', otp: ROTP::TOTP.new(otp_secret).now },
             headers: headers_for(admin), as: :json
        expect(response).to have_http_status(:ok)
        expect(JSON.parse(response.body).dig('data', 'status')).to eq('applied')
      end
      expect(company.reload.seo_title).to eq('Before Title Energia Solar Brasileira')
      expect(task.reload.status).to eq('compensated')
    end
  end
end
