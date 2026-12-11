require 'rails_helper'
require 'rotp'

RSpec.describe MissionControl::BulkEngine, 'governança de produção' do
  include ActiveSupport::Testing::TimeHelpers

  let(:password) { 'Correct-Horse-Battery-99!' }
  let(:otp_secret) { 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }
  let(:admin) { FactoryBot.create(:user, role: 'admin') }
  let(:admin_user) do
    AdminUser.create!(email: "gov-#{SecureRandom.hex(4)}@example.com", password: password,
                      password_confirmation: password)
  end
  let(:keys) do
    %w[MISSION_CONTROL_TASKS_ENABLED MISSION_CONTROL_AGENTS_ENABLED MISSION_CONTROL_REVIEWS_ENABLED
       MISSION_CONTROL_PLANS_ENABLED MISSION_CONTROL_LOCAL_APPLY_ENABLED MISSION_CONTROL_OPERATOR_USER_ID
       MISSION_CONTROL_OPERATOR_ADMIN_ID MISSION_CONTROL_LOCAL_OTP_SECRET MISSION_CONTROL_KILL_SWITCH
       MISSION_CONTROL_APPROVAL_TTL_MINUTES MISSION_CONTROL_APPROVER_USER_IDS] +
      MissionControl::BulkGovernance::STAGE_FLAGS.values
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
    ENV['MISSION_CONTROL_OPERATOR_USER_ID'] = admin.id.to_s
    ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = admin_user.id.to_s
    ENV['MISSION_CONTROL_LOCAL_OTP_SECRET'] = otp_secret
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    ENV['MISSION_CONTROL_APPROVAL_TTL_MINUTES'] = '30'
    MissionControl::BulkGovernance::STAGE_FLAGS.each_value { |key| ENV[key] = 'true' }
  end

  def otp_now
    admin_user.update_column(:mission_control_otp_consumed_at, nil)
    ROTP::TOTP.new(otp_secret).now
  end

  def preview(names = %w[Marca-Gov-A Marca-Gov-B])
    payload = names.map { |name| { 'name' => name } }.to_json
    described_class.create_and_preview!(actor: admin, operation: 'brand.create', source_format: 'json',
                                        raw_payload: payload)
  end

  def approve(batch)
    described_class.approve!(batch: batch, actor: admin, expected_digest: batch.batch_digest, reason: 'Piloto',
                             password: password, otp: otp_now)
  end

  def blocked_code
    yield
    nil
  rescue MissionControl::BulkGovernance::Blocked => e
    e.code
  end

  it 'mantém cada estágio desligado por padrão e bloqueia com o código do estágio' do
    MissionControl::BulkGovernance::STAGE_FLAGS.each_value { |key| ENV[key] = nil }
    expect(blocked_code { preview }).to eq('PREVIEW_DISABLED')
  end

  it 'kill switch bloqueia preview, aprovação e execução, mas permite pausar' do
    batch = preview
    ENV['MISSION_CONTROL_KILL_SWITCH'] = 'true'
    expect(blocked_code { preview(%w[Outra]) }).to eq('KILL_SWITCH_ACTIVE')
    expect(blocked_code { approve(batch) }).to eq('KILL_SWITCH_ACTIVE')
    ENV['MISSION_CONTROL_KILL_SWITCH'] = nil
    approve(batch)
    ENV['MISSION_CONTROL_KILL_SWITCH'] = 'true'
    expect(blocked_code { described_class.execute!(batch: batch, actor: admin) }).to eq('KILL_SWITCH_ACTIVE')
    expect(described_class.pause!(batch: batch, actor: admin).status).to eq('paused')
    expect(Brand.where(name: %w[Marca-Gov-A Marca-Gov-B])).to be_empty
  end

  it 'exige operador explícito e não cai para o primeiro AdminUser' do
    batch = preview
    other_admin = FactoryBot.create(:user, role: 'admin')
    code = blocked_code do
      described_class.approve!(batch: batch, actor: other_admin, expected_digest: batch.batch_digest,
                               reason: 'x', password: password, otp: otp_now)
    end
    expect(code).to eq('OPERATOR_MISMATCH')

    approve(batch)
    ENV['MISSION_CONTROL_OPERATOR_ADMIN_ID'] = nil
    expect(blocked_code { described_class.execute!(batch: batch, actor: admin) }).to eq('OPERATOR_ADMIN_NOT_CONFIGURED')
    expect(batch.reload.status).to eq('approved')
  end

  it 'exige MFA em produção mesmo para R2 e falha fechado para aprovador sem 2FA cadastrado' do
    batch = preview
    allow(Rails.env).to receive(:production?).and_return(true)
    ENV['MISSION_CONTROL_LOCAL_APPLY_ENABLED'] = nil
    approver = FactoryBot.create(:user, role: 'admin')
    ENV['MISSION_CONTROL_APPROVER_USER_IDS'] = approver.id.to_s
    expect(MissionControl::BulkGovernance.mfa_required?('R2')).to be(true)
    code = blocked_code do
      described_class.approve!(batch: batch, actor: approver, expected_digest: batch.batch_digest, reason: 'Piloto',
                               password: password, otp: otp_now)
    end
    expect(code).to eq('MFA_NOT_ENROLLED')
    expect(batch.reload.status).to eq('previewed')
  end

  it 'expira a aprovação, bloqueia a execução e permite reaprovar' do
    batch = preview
    approve(batch)
    travel 31.minutes do
      expect(blocked_code { described_class.execute!(batch: batch, actor: admin) }).to eq('APPROVAL_EXPIRED')
      approve(batch)
      expect(described_class.execute!(batch: batch, actor: admin).status).to eq('completed')
    end
  end

  it 'impede execução concorrente e é idempotente na reexecução' do
    batch = preview
    approve(batch)
    described_class.claim!(batch)
    expect { described_class.process_batch!(batch: batch, actor: admin) }.to raise_error(described_class::Conflict)

    batch.update!(status: 'approved')
    described_class.execute!(batch: batch, actor: admin)
    expect { described_class.execute!(batch: batch, actor: admin) }.to raise_error(described_class::Conflict)
    expect(Brand.where(name: %w[Marca-Gov-A Marca-Gov-B]).count).to eq(2)
  end

  it 'worker reautoriza: recusa aprovação expirada e ator rebaixado sem executar' do
    batch = preview
    approve(batch)
    batch.update!(status: 'queued')
    admin.update!(role: 'user')
    MissionControl::BulkBatchWorker.perform_now(batch.id, admin.id)
    expect(batch.reload.status).to eq('queued')
    expect(MissionControlAuditLog.where(action: 'bulk.worker_refused').count).to eq(1)
    expect(Brand.where(name: 'Marca-Gov-A')).to be_empty
  end

  it 'gera recibo determinístico e reconcilia os alvos' do
    batch = preview
    approve(batch)
    described_class.execute!(batch: batch, actor: admin)
    report = batch.reload.report
    expect(report['receipts_digest']).to match(/\A[0-9a-f]{64}\z/)
    expect(report['reconciliation']).to eq('verified' => 2, 'missing' => 0)
    expect(described_class.receipts_for(batch)[:digest]).to eq(report['receipts_digest'])
    expect(MissionControlAuditLog.where(resource_id: batch.id).pluck(:action))
      .to include('bulk.preview', 'bulk.approve', 'bulk.execute_start', 'bulk.execute_finish')
  end

  it 'rollback desfaz criações, mas preserva registro alterado depois e registro com dependentes' do
    batch = preview(%w[Marca-Gov-A Marca-Gov-B Marca-Gov-C])
    approve(batch)
    described_class.execute!(batch: batch, actor: admin)
    travel 1.second do
      Brand.find_by!(name: 'Marca-Gov-B').update!(name: 'Marca-Gov-B-editada')
    end
    with_product = Brand.find_by!(name: 'Marca-Gov-C')
    allow(described_class).to receive(:dependents?).and_call_original
    allow(described_class).to receive(:dependents?).with(having_attributes(id: with_product.id)).and_return(true)

    described_class.rollback!(batch: batch, actor: admin, expected_digest: batch.batch_digest,
                              reason: 'Rollback do piloto', password: password, otp: otp_now)

    expect(Brand.where(name: 'Marca-Gov-A')).to be_empty
    expect(Brand.where(name: 'Marca-Gov-B-editada')).to exist
    expect(Brand.where(name: 'Marca-Gov-C')).to exist
    rollback = batch.reload.report['rollback']
    expect(rollback).to include('compensated' => 1, 'stale' => 1, 'has_dependents' => 1)
    expect(batch.status).to eq('completed')
  end

  it 'rollback completo marca o lote como rolled_back' do
    batch = preview
    approve(batch)
    described_class.execute!(batch: batch, actor: admin)
    described_class.rollback!(batch: batch, actor: admin, expected_digest: batch.batch_digest,
                              reason: 'Rollback integral', password: password, otp: otp_now)
    expect(batch.reload.status).to eq('rolled_back')
    expect(Brand.where(name: %w[Marca-Gov-A Marca-Gov-B])).to be_empty
    expect(batch.mission_control_bulk_items.pluck(:status).uniq).to eq(['compensated'])
  end
end
