require 'rails_helper'
require 'rotp'

# ADR-12: segregação real (criador ≠ aprovador ≠ executor, papéis explícitos e disjuntos) e MFA TOTP por
# admin em produção (seed criptografada por Active Record Encryption, consumo único por janela).
RSpec.describe MissionControl::BulkEngine, 'segregação e MFA produtivo' do
  let(:password) { 'Correct-Horse-Battery-99!' }
  let(:local_seed) { 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }
  let(:creator) { FactoryBot.create(:user, role: 'admin', email: "criador-#{SecureRandom.hex(3)}@example.com") }
  let(:approver) { FactoryBot.create(:user, role: 'admin', email: "aprovador-#{SecureRandom.hex(3)}@example.com") }
  let(:operator) { FactoryBot.create(:user, role: 'admin', email: "operador-#{SecureRandom.hex(3)}@example.com") }
  let(:operator_admin) { enrolled_admin_for(operator) }
  let(:approver_admin) { enrolled_admin_for(approver) }
  let(:keys) do
    %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED MISSION_CONTROL_REVIEWS_ENABLED
       MISSION_CONTROL_PLANS_ENABLED MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
       MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET MISSION_CONTROL_KILL_SWITCH
       MISSION_CONTROL_APPROVAL_TTL_MINUTES MISSION_CONTROL_APPROVER_USER_IDS
       MISSION_CONTROL_SEGREGATION_REQUIRED] + MissionControl::BulkGovernance::STAGE_FLAGS.values
  end

  around do |example|
    previous = keys.to_h { |key| [key, ENV.fetch(key, nil)] }
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  before do
    %w[TASKS AGENTS REVIEWS PLANS].each { |flag| ENV["MISSION_CONTROL_#{flag}_ENABLED"] = 'true' }
    ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] = 'true'
    ENV['MISSION_CONTROL_OPERATOR_USER_ID'] = operator.id.to_s
    ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = operator_admin.id.to_s
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = approver.id.to_s
    ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'] = local_seed
    ENV['MISSION_CONTROL_SEGREGATION_REQUIRED'] = 'true'
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    ENV['MISSION_CONTROL_APPROVAL_TTL_MINUTES'] = '30'
    MissionControl::BulkGovernance::STAGE_FLAGS.each_value { |key| ENV[key] = 'true' }
  end

  def enrolled_admin_for(user)
    AdminUser.create!(email: user.email, password: password, password_confirmation: password,
                      otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true)
  end

  def code_for(admin)
    admin.reload.current_otp
  end

  def local_code
    operator_admin.update_column(:mission_control_otp_consumed_at, nil)
    ROTP::TOTP.new(local_seed).now
  end

  def preview(names = %w[Marca-Seg-A Marca-Seg-B])
    described_class.create_and_preview!(actor: creator, operation: 'brand.create', source_format: 'json',
                                        raw_payload: names.map { |name| { 'name' => name } }.to_json)
  end

  def approve(batch, actor: approver, otp: local_code)
    described_class.approve!(batch: batch, actor: actor, expected_digest: batch.batch_digest, reason: 'Piloto',
                             password: password, otp: otp)
  end

  def blocked_code
    yield
    nil
  rescue MissionControl::BulkGovernance::Blocked => e
    e.code
  end

  describe 'segregação' do
    it 'quem cria o lote não aprova' do
      ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = "#{approver.id},#{creator.id}"
      expect(blocked_code { approve(preview, actor: creator) }).to eq('SEGREGATION_CREATOR_CANNOT_APPROVE')
    end

    it 'só aprovador declarado aprova; o operador não aprova' do
      expect(blocked_code { approve(preview, actor: operator) }).to eq('APPROVER_NOT_AUTHORIZED')
    end

    it 'aprovador não executa e o operador executa o lote aprovado por outra pessoa' do
      batch = preview
      approve(batch)
      expect(blocked_code { described_class.execute!(batch: batch, actor: approver) }).to eq('OPERATOR_MISMATCH')
      expect(described_class.execute!(batch: batch, actor: operator).status).to eq('completed')
      expect(Brand.where(name: %w[Marca-Seg-A Marca-Seg-B]).count).to eq(2)
    end

    it 'operador que também aprovou não executa' do
      ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = operator.id.to_s
      expect(blocked_code { approve(preview, actor: operator) }).to eq('SEGREGATION_ROLES_OVERLAP')
    end

    it 'aprovação registrada pelo próprio executor é recusada mesmo com papéis corretos' do
      batch = preview
      approve(batch)
      batch.update_column(:approved_by_id, operator.id)
      expect(blocked_code { described_class.execute!(batch: batch, actor: operator) })
        .to eq('SEGREGATION_APPROVER_CANNOT_EXECUTE')
    end

    it 'revogação do aprovador depois da aprovação bloqueia a execução (APPROVAL_REVOKED)' do
      batch = preview
      approve(batch)
      approver.update!(role: 'user')
      expect(blocked_code { described_class.execute!(batch: batch, actor: operator) }).to eq('APPROVAL_REVOKED')
      expect(batch.reload.status).to eq('approved')
      expect(Brand.where(name: 'Marca-Seg-A')).to be_empty
    end

    it 'falha fechado sem aprovadores declarados' do
      ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = nil
      expect(blocked_code { approve(preview) }).to eq('APPROVERS_NOT_CONFIGURED')
    end

    it 'worker também aplica a segregação' do
      batch = preview
      approve(batch)
      batch.update!(status: 'queued')
      MissionControl::BulkBatchWorker.perform_now(batch.id, approver.id)
      expect(batch.reload.status).to eq('queued')
      expect(MissionControlAuditLog.where(action: 'bulk.worker_refused').count).to eq(1)
      expect(Brand.where(name: 'Marca-Seg-A')).to be_empty
    end

    it 'é obrigatória em produção mesmo sem a flag' do
      ENV['MISSION_CONTROL_SEGREGATION_REQUIRED'] = nil
      allow(Rails.env).to receive(:production?).and_return(true)
      expect(MissionControl::BulkGovernance.segregation_required?).to be(true)
    end
  end

  describe 'MFA produtivo (TOTP por admin)' do
    before do
      approver_admin # aprovador com 2FA cadastrado é a premissa deste bloco
      allow(Rails.env).to receive(:production?).and_return(true)
    end

    it 'aprova com o TOTP do próprio aprovador e registra a aprovação' do
      batch = preview
      approve(batch, otp: code_for(approver_admin))
      expect(batch.reload.status).to eq('approved')
      expect(batch.approved_by_id).to eq(approver.id)
    end

    it 'nega o mesmo código duas vezes (replay)' do
      code = code_for(approver_admin)
      approve(preview, otp: code)
      expect(blocked_code { approve(preview(%w[Outra-Marca]), otp: code) }).to eq('MFA_FAILED')
    end

    it 'não aceita o código do operador para a aprovação' do
      expect(blocked_code { approve(preview, otp: code_for(operator_admin)) }).to eq('MFA_FAILED')
    end

    it 'falha fechado para aprovador sem 2FA cadastrado' do
      approver_admin.update!(otp_required_for_login: false)
      expect(blocked_code { approve(preview, otp: '123456') }).to eq('MFA_NOT_ENROLLED')
    end

    it 'falha fechado para aprovador sem AdminUser vinculado' do
      approver_admin.destroy!
      expect(blocked_code { approve(preview, otp: '123456') }).to eq('MFA_NOT_ENROLLED')
    end

    it 'falha fechado com senha errada' do
      batch = preview
      code = code_for(approver_admin)
      expect(blocked_code do
        described_class.approve!(batch: batch, actor: approver, expected_digest: batch.batch_digest,
                                 reason: 'Piloto', password: 'errada', otp: code)
      end).to eq('MFA_FAILED')
    end

    it 'nunca usa a seed local em produção' do
      expect(blocked_code { approve(preview, otp: ROTP::TOTP.new(local_seed).now) }).to eq('MFA_FAILED')
    end

    it 'guarda a seed criptografada no banco' do
      raw = AdminUser.connection.select_value("SELECT otp_secret FROM admin_users WHERE id = #{approver_admin.id}")
      expect(raw).not_to include(approver_admin.otp_secret)
    end
  end
end
