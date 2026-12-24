require 'rails_helper'
require 'rotp'

# ADR-0012 (adendo): o rollback por compensação usa o mesmo contrato do Bulk Engine — kill switch,
# segregação (criador ≠ aprovador ≠ executor), aprovação com validade, revogação e MFA (OperatorMfa em produção).
RSpec.describe MissionControl::RecoveryEngine, 'governança do rollback' do
  include ActiveSupport::Testing::TimeHelpers

  let(:password) { 'Correct-Horse-Battery-99!' }
  let(:local_seed) { 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }
  let(:creator) { FactoryBot.create(:user, role: 'admin', email: "rc-criador-#{SecureRandom.hex(3)}@example.com") }
  let(:approver) { FactoryBot.create(:user, role: 'admin', email: "rc-aprovador-#{SecureRandom.hex(3)}@example.com") }
  let(:operator) { FactoryBot.create(:user, role: 'admin', email: "rc-operador-#{SecureRandom.hex(3)}@example.com") }
  let!(:operator_admin) { enrolled_admin_for(operator) }
  let!(:approver_admin) { enrolled_admin_for(approver) }
  let(:company) do
    FactoryBot.create(:company, name: 'Rollback Gov Solar', seo_title: 'Before Title Energia Solar Brasileira',
                                status: 'active')
  end
  let(:keys) do
    %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED MISSION_CONTROL_REVIEWS_ENABLED
       MISSION_CONTROL_PLANS_ENABLED MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
       MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET MISSION_CONTROL_KILL_SWITCH
       MISSION_CONTROL_APPROVAL_TTL_MINUTES MISSION_CONTROL_APPROVER_USER_IDS MISSION_CONTROL_SEGREGATION_REQUIRED]
  end

  around do |example|
    previous = keys.to_h { |key| [key, ENV.fetch(key, nil)] }
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  before do
    %w[TASKS AGENTS REVIEWS PLANS LOCAL_APPLY].each { |flag| ENV["MISSION_CONTROL_#{flag}_ENABLED"] = 'true' }
    ENV['MISSION_CONTROL_OPERATOR_USER_ID'] = operator.id.to_s
    ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = operator_admin.id.to_s
    ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'] = local_seed
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = approver.id.to_s
    ENV['MISSION_CONTROL_SEGREGATION_REQUIRED'] = 'true'
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    ENV['MISSION_CONTROL_APPROVAL_TTL_MINUTES'] = '30'
  end

  def enrolled_admin_for(user)
    AdminUser.create!(email: user.email, password: password, password_confirmation: password,
                      otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true)
  end

  def local_code
    operator_admin.update_column(:mission_control_otp_consumed_at, nil)
    ROTP::TOTP.new(local_seed).now
  end

  # Execução real (ApplyChangePlan, só dev/test) que troca o seo_title; devolve o plano de compensação pendente.
  def pending_compensation
    task = MissionControlTask.create!(created_by: creator, request_id: SecureRandom.uuid, title: 'SEO change',
                                      department: 'companies', priority: 'p2')
    task.update!(status: 'ready')
    assignment, = MissionControl::AgentAssignment.issue!(task: task, actor: creator, executor: 'internal',
                                                          agent_name: 'jev', expected_version: task.lock_version)
    proposal = { operation: 'company.update_seo_title', company_id: company.id,
                 seo_title: 'After Title Energia Solar Brasileira' }.to_json
    assignment.update!(status: 'submitted', proposal: proposal, proposal_digest: Digest::SHA256.hexdigest(proposal),
                       submitted_at: Time.current)
    MissionControl::ReviewProposal.call(assignment: assignment, actor: creator, decision: 'accepted',
                                        expected_version: task.lock_version,
                                        expected_digest: assignment.proposal_digest, reason: 'OK')
    plan = MissionControl::BuildChangePlan.call(assignment: assignment, actor: creator,
                                                expected_version: task.lock_version,
                                                expected_proposal_digest: assignment.proposal_digest)
    receipt = MissionControl::ApplyChangePlan.call(plan: plan, actor: operator, digest: plan.digest, reason: 'Apply',
                                                   password: password, otp: local_code)
    described_class.preview_rollback!(execution: receipt, actor: creator)
  end

  def approve(plan, actor: approver)
    described_class.approve_rollback!(plan: plan, actor: actor, expected_digest: plan.digest, reason: 'Reverter')
  end

  def apply(plan, actor: operator, otp: nil)
    described_class.apply_rollback!(plan: plan, actor: actor, expected_digest: plan.digest, password: password,
                                    otp: otp || local_code)
  end

  def blocked_code
    yield
    nil
  rescue MissionControl::BulkGovernance::Blocked => e
    e.code
  end

  it 'aplica o rollback aprovado por outra pessoa e registra aprovação e executor' do
    plan = pending_compensation
    approve(plan)
    expect(plan.reload.approved_by_id).to eq(approver.id)
    expect(plan.approved_at).to be_present
    travel(35.seconds) { apply(plan) }
    expect(plan.reload.status).to eq('applied')
    expect(company.reload.seo_title).to eq('Before Title Energia Solar Brasileira')
  end

  it 'quem criou o plano não aprova; o operador não aprova' do
    plan = pending_compensation
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = "#{approver.id},#{creator.id}"
    expect(blocked_code { approve(plan, actor: creator) }).to eq('SEGREGATION_CREATOR_CANNOT_APPROVE')
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = "#{approver.id},#{operator.id}"
    expect(blocked_code { approve(plan, actor: operator) }).to eq('SEGREGATION_ROLES_OVERLAP')
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = approver.id.to_s
    expect(blocked_code { approve(plan, actor: operator) }).to eq('APPROVER_NOT_AUTHORIZED')
    expect(plan.reload.status).to eq('pending')
  end

  it 'aprovador não aplica e plano aprovado pelo executor é recusado' do
    plan = pending_compensation
    approve(plan)
    expect(blocked_code { apply(plan, actor: approver) }).to eq('OPERATOR_MISMATCH')
    plan.update_column(:approved_by_id, operator.id)
    expect(blocked_code { apply(plan) }).to eq('SEGREGATION_APPROVER_CANNOT_EXECUTE')
    expect(company.reload.seo_title).to eq('After Title Energia Solar Brasileira')
  end

  it 'aprovação expirada não aplica e pode ser renovada' do
    plan = pending_compensation
    approve(plan)
    travel(31.minutes) do
      expect(blocked_code { apply(plan) }).to eq('APPROVAL_EXPIRED')
      expect(plan.reload.status).to eq('approved')
    end
  end

  it 'aprovador revogado depois da aprovação invalida a aplicação' do
    plan = pending_compensation
    approve(plan)
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = FactoryBot.create(:user, role: 'admin').id.to_s
    expect(blocked_code { apply(plan) }).to eq('APPROVAL_REVOKED')
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = approver.id.to_s
    approver.update!(role: 'user')
    expect(blocked_code { apply(plan) }).to eq('APPROVAL_REVOKED')
    expect(plan.reload.status).to eq('approved')
  end

  it 'kill switch bloqueia aprovação e aplicação' do
    plan = pending_compensation
    ENV['MISSION_CONTROL_KILL_SWITCH'] = 'true'
    expect(blocked_code { approve(plan) }).to eq('KILL_SWITCH_ACTIVE')
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    approve(plan)
    ENV['MISSION_CONTROL_KILL_SWITCH'] = 'true'
    expect(blocked_code { apply(plan) }).to eq('KILL_SWITCH_ACTIVE')
  end

  it 'replay: aplicar de novo o mesmo plano é conflito e não altera o registro' do
    plan = pending_compensation
    approve(plan)
    travel(35.seconds) { apply(plan) }
    company.update!(seo_title: 'Editado depois do rollback Energia Solar')
    travel(70.seconds) { expect { apply(plan) }.to raise_error(described_class::Conflict) }
    expect(company.reload.seo_title).to eq('Editado depois do rollback Energia Solar')
  end

  it 'concorrência: plano já aplicado por outra transação é recusado dentro do lock' do
    plan = pending_compensation
    approve(plan)
    stale_copy = MissionControlCompensationPlan.find(plan.id)
    travel(35.seconds) { apply(plan) }
    travel(70.seconds) { expect { apply(stale_copy) }.to raise_error(described_class::Conflict) }
    expect(MissionControlAuditLog.where(action: 'recovery.rollback_apply').count).to eq(1)
  end

  describe 'MFA em produção (OperatorMfa)' do
    before { allow(Rails.env).to receive(:production?).and_return(true) }

    it 'aplica com o TOTP do próprio operador e grava o AdminUser que confirmou' do
      plan = pending_compensation
      approve(plan)
      apply(plan, otp: operator_admin.reload.current_otp)
      expect(plan.reload.status).to eq('applied')
      expect(plan.admin_user_id).to eq(operator_admin.id)
    end

    it 'recusa a seed local, o código de outro admin e o replay do mesmo código' do
      plan = pending_compensation
      approve(plan)
      expect(blocked_code { apply(plan, otp: ROTP::TOTP.new(local_seed).now) }).to eq('MFA_FAILED')
      expect(blocked_code { apply(plan, otp: approver_admin.reload.current_otp) }).to eq('MFA_FAILED')
      code = operator_admin.reload.current_otp
      apply(plan, otp: code)
      second = pending_compensation
      approve(second)
      expect(blocked_code { apply(second, otp: code) }).to eq('MFA_FAILED')
    end

    it 'falha fechado sem 2FA cadastrado' do
      plan = pending_compensation
      approve(plan)
      operator_admin.update!(otp_required_for_login: false)
      expect(blocked_code { apply(plan, otp: '123456') }).to eq('MFA_NOT_ENROLLED')
      expect(plan.reload.status).to eq('approved')
    end
  end
end
