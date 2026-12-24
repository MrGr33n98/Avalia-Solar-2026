require 'rails_helper'

# ADR-0013: o gateway da CLI exige MFA TOTP do próprio AdminUser nas ações que escrevem (approve, apply,
# rollback --apply) em produção/staging, e o kill switch da ingestão bloqueia aprovação e aplicação.
RSpec.describe SolarPanelIngestion::Gateway, 'governança' do
  include ActiveSupport::Testing::TimeHelpers

  let(:password) { 'Password123!' }
  let(:approver) { create(:admin_user, otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true) }
  let(:operator) { create(:admin_user, otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true) }
  let(:brand) { create(:brand) }
  let(:category) { create(:category) }
  let(:env_keys) do
    %w[CATALOG_INGESTION_KILL_SWITCH CATALOG_INGESTION_MFA_REQUIRED CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN]
  end

  around do |example|
    previous = env_keys.to_h { |key| [key, ENV.fetch(key, nil)] }
    env_keys.each { |key| ENV.delete(key) }
    example.run
  ensure
    previous.each { |key, value| ENV[key] = value }
  end

  before do
    SpecTemplate.find_or_create_by!(product_type: 'solar.painel', key: 'potencia_wp') do |t|
      t.assign_attributes(label: 'Potência Nominal', value_type: 'integer', unit: 'Wp', required: true)
    end
    SpecTemplate.find_or_create_by!(product_type: 'solar.painel', key: 'eficiencia_pct') do |t|
      t.assign_attributes(label: 'Eficiência', value_type: 'decimal', unit: '%', required: true)
    end
  end

  def payload(source_id)
    JSON.generate({
                    'schema_version' => '1.1',
                    'source' => { 'system' => 'catalog_dataset', 'source_id' => source_id },
                    'identity' => { 'sku' => "AS-PV-G#{source_id}", 'reported_entity' => 'Marca',
                                    'model' => "G#{source_id}" },
                    'brand_id' => brand.id, 'category_id' => category.id, 'product_type' => 'solar.painel',
                    'name' => "Painel #{source_id}",
                    'specifications' => { 'potencia_wp' => '450', 'eficiencia_pct' => '22.5' },
                    'seo_title' => "Painel #{source_id}", 'fingerprint_sha256' => Digest::SHA256.hexdigest(source_id),
                    'policy' => { 'status' => 'draft' }
                  })
  end

  let(:plan) do
    payloads = %w[g1 g2].to_h { |sid| [sid, payload(sid)] }
    items = payloads.map do |sid, text|
      { 'source_id' => sid, 'sku' => "AS-PV-G#{sid}", 'state' => 'eligible', 'reasons' => [],
        'item_sha256' => Digest::SHA256.hexdigest(text) }
    end
    header = { 'schema_version' => '1.1', 'product_type' => 'solar.painel', 'source_system' => 'catalog_dataset',
               'dataset_sha256' => 'b' * 64, 'template_schema_digest' => SolarPanelIngestion::TemplateDigest.current,
               'decisions_sha256' => nil, 'import_authorized' => false, 'items' => items }
    text = JSON.generate(header)
    { text: text, sha: Digest::SHA256.hexdigest(text), payloads: payloads }
  end

  def mfa_for(admin, code: nil)
    { 'password' => password, 'otp' => code || admin.reload.current_otp }
  end

  def call(action, actor: nil, mfa: nil, **extra)
    request = { 'action' => action, 'reason' => 'governança de teste', **extra.transform_keys(&:to_s) }
    request['actor_email'] = actor.email if actor
    request['mfa'] = mfa if mfa
    described_class.call(request)
  end

  def approve(mfa: mfa_for(approver), wave_authorization: nil)
    call('approve', actor: approver, mfa: mfa, plan_text: plan[:text], plan_sha256: plan[:sha],
                    wave_authorization: wave_authorization)
  end

  def apply(run_id, mfa: mfa_for(operator), token: nil, payloads: plan[:payloads], actor: operator)
    request = { run_id: run_id, payloads: payloads, limit: 10 }
    request[:wave_authorization_token] = token if token
    call('apply', actor: actor, mfa: mfa, **request)
  end

  def claim_wave(authorization, mfa: mfa_for(operator))
    SolarPanelIngestion::ClaimWave.call(actor: operator, authorization: authorization,
                                        reason: 'aceite da onda', mfa: mfa)
  end

  def code_of(result)
    result[:ok] ? nil : result[:errors].first[:code]
  end

  describe 'MFA obrigatório em produção' do
    before do
      allow(Rails.env).to receive(:production?).and_return(true)
      ENV['CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN'] = plan[:sha]
    end

    it 'aprova e aplica com o TOTP de cada pessoa, em draft' do
      run_id = approve[:run_id]
      expect(run_id).to be_present
      result = apply(run_id)
      expect(result[:ok]).to be(true)
      expect(Product.where(sku: %w[AS-PV-Gg1 AS-PV-Gg2]).pluck(:status).uniq).to eq(['draft'])
    end

    it 'recusa aprovação sem MFA, com código errado e com o código de outra pessoa' do
      expect(code_of(approve(mfa: nil))).to eq('MFA_REQUIRED')
      expect(code_of(approve(mfa: mfa_for(approver, code: '000000')))).to eq('MFA_FAILED')
      expect(code_of(approve(mfa: mfa_for(operator)))).to eq('MFA_FAILED')
      expect(CatalogIngestionRun.count).to eq(0)
    end

    it 'recusa o replay do mesmo código' do
      code = approver.reload.current_otp
      approve(mfa: mfa_for(approver, code: code))
      expect(code_of(approve(mfa: mfa_for(approver, code: code)))).to eq('MFA_FAILED')
    end

    it 'aplicação sem MFA não escreve' do
      run_id = approve[:run_id]
      expect(code_of(apply(run_id, mfa: nil))).to eq('MFA_REQUIRED')
      expect(Product.where(sku: %w[AS-PV-Gg1 AS-PV-Gg2])).to be_empty
    end

    it 'emite token somente após MFA do aprovador e persiste apenas seu digest' do
      result = SolarPanelIngestion::IssueWave.call(
        actor: approver, plan_text: plan[:text], plan_sha256: plan[:sha], operator_email: operator.email,
        source_ids: ['g1'], reason: 'autorizar onda', mfa: mfa_for(approver)
      )
      authorization = result.fetch(:authorization)

      expect(result.fetch(:token)).to match(CatalogIngestionWaveAuthorization::TOKEN_PATTERN)
      expect(authorization.token_digest).to eq(CatalogIngestionWaveAuthorization.digest(result.fetch(:token)))
      expect(CatalogIngestionEvent.where(action: 'authorize_wave').last.metadata).not_to include('token')
      expect do
        SolarPanelIngestion::IssueWave.call(
          actor: approver, plan_text: plan[:text], plan_sha256: plan[:sha], operator_email: operator.email,
          source_ids: ['g1'], reason: 'autorizar onda', mfa: nil
        )
      end.to raise_error(SolarPanelIngestion::Error) { |error| expect(error.code).to eq('MFA_REQUIRED') }
    end

    it 'exige aceite MFA no Admin antes de permitir CLI/cron sem senha ou TOTP' do
      token = "cgw_#{SecureRandom.hex(32)}"
      approval = approve(wave_authorization: { token: token, operator_email: operator.email,
                                               source_ids: ['g1'] })
      run_id = approval[:run_id]
      authorization = CatalogIngestionWaveAuthorization.find(approval.dig(:wave_authorization, :id))

      expect(approval.to_json).not_to include(token)
      expect(authorization.token_digest).to eq(CatalogIngestionWaveAuthorization.digest(token))
      expect(authorization.source_ids).to eq(['g1'])
      expect(authorization.expires_at).to be_within(1.second).of(30.minutes.from_now)
      claim_wave(authorization)

      first_batch = apply(run_id, token: token, payloads: { 'g1' => plan[:payloads]['g1'] })
      expect(first_batch[:ok]).to be(true)
      expect(first_batch.dig(:wave_authorization, :claimed)).to be(true)
      wave_status = call('status', actor: operator, run_id: run_id, wave_authorization_token: token)
      expect(wave_status.dig(:wave_authorization, :claimed)).to be(true)
      expect(CatalogIngestionItem.where(run_id: run_id).order(:position).pluck(:status)).to eq(%w[created pending])
      expect(authorization.reload.use_count).to eq(1)

      expect(code_of(apply(run_id, mfa: nil, token: token,
                                   payloads: { 'g1' => plan[:payloads]['g1'] }))).to eq('WAVE_SCOPE_EXHAUSTED')
      expect(Product.where(sku: 'AS-PV-Gg1').count).to eq(1)
      expect(CatalogIngestionEvent.where(run_id: run_id).pluck(:action))
        .to include('authorize_wave', 'wave_authorization_claimed', 'wave_authorization_used')
    end

    it 'não permite que MFA enviada pela CLI substitua o aceite autenticado no Admin' do
      token = "cgw_#{SecureRandom.hex(32)}"
      approval = approve(wave_authorization: { token: token, operator_email: operator.email,
                                               source_ids: ['g1'] })
      expect(code_of(apply(approval[:run_id], mfa: mfa_for(operator), token: token,
                                              payloads: { 'g1' => plan[:payloads]['g1'] })))
        .to eq('WAVE_OPERATOR_PREAUTH_REQUIRED')
      authorization = CatalogIngestionWaveAuthorization.find(approval.dig(:wave_authorization, :id))
      expect(authorization.reload.claimed_at).to be_nil
      expect(Product.where(sku: 'AS-PV-Gg1')).to be_empty

      expect do
        claim_wave(authorization, mfa: nil)
      end.to raise_error(SolarPanelIngestion::Error) { |error| expect(error.code).to eq('MFA_REQUIRED') }
      expect(claim_wave(authorization).claimed_at).to be_present
    end

    it 'rejeita operador divergente, escopo alterado, expiração e revogação' do
      token = "cgw_#{SecureRandom.hex(32)}"
      approval = approve(wave_authorization: { token: token, operator_email: operator.email,
                                               source_ids: ['g1'] })
      run_id = approval[:run_id]
      authorization = CatalogIngestionWaveAuthorization.find(approval.dig(:wave_authorization, :id))
      claim_wave(authorization)
      stranger = create(:admin_user, otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true)
      expect(code_of(apply(run_id, actor: stranger, mfa: nil, token: token,
                                   payloads: { 'g1' => plan[:payloads]['g1'] }))).to eq('WAVE_AUTHORIZATION_REJECTED')
      expect(code_of(apply(run_id, mfa: nil, token: token, payloads: plan[:payloads])))
        .to eq('WAVE_AUTHORIZATION_REJECTED')

      authorization.update!(expires_at: 1.second.ago)
      expect(code_of(apply(run_id, mfa: nil, token: token,
                                   payloads: { 'g1' => plan[:payloads]['g1'] }))).to eq('WAVE_AUTHORIZATION_REJECTED')

      authorization.update!(expires_at: 30.minutes.from_now, revoked_at: nil, revoked_by: nil)
      revoked = nil
      travel 35.seconds do
        revoked = call('revoke_wave', actor: approver, mfa: mfa_for(approver),
                                      authorization_id: authorization.id, reason: 'revogar onda')
      end
      expect(revoked[:ok]).to be(true)
      expect(code_of(apply(run_id, mfa: nil, token: token,
                                   payloads: { 'g1' => plan[:payloads]['g1'] }))).to eq('WAVE_AUTHORIZATION_REJECTED')
      expect(authorization.reload.revoked_by_id).to eq(approver.id)
    end

    it 'falha fechado para AdminUser sem 2FA cadastrado' do
      approver.update!(otp_required_for_login: false)
      expect(code_of(approve)).to eq('MFA_NOT_ENROLLED')
    end

    it 'rollback --apply exige MFA; plano de rollback, status e auditoria não' do
      run_id = approve[:run_id]
      apply(run_id)
      expect(call('rollback', actor: operator, run_id: run_id)[:ok]).to be(true)
      expect(call('status', run_id: run_id)[:ok]).to be(true)
      expect(call('audit', run_id: run_id)[:ok]).to be(true)
      expect(code_of(call('rollback', actor: operator, run_id: run_id, apply: true))).to eq('MFA_REQUIRED')
      travel(35.seconds) do
        result = call('rollback', actor: operator, run_id: run_id, apply: true, mfa: mfa_for(operator))
        expect(result[:ok]).to be(true)
      end
    end

    it 'nunca devolve a senha nem o código na resposta' do
      mfa = mfa_for(approver)
      result = approve(mfa: mfa)
      expect(result.to_json).not_to include(mfa['password'])
      expect(result.to_json).not_to include(mfa['otp'])
    end
  end

  it 'fora de produção o MFA só vale com CATALOG_INGESTION_MFA_REQUIRED' do
    expect(approve(mfa: nil)[:ok]).to be(true)
    ENV['CATALOG_INGESTION_MFA_REQUIRED'] = 'true'
    expect(code_of(call('apply', actor: operator, run_id: CatalogIngestionRun.last.id,
                                 payloads: plan[:payloads], limit: 10))).to eq('MFA_REQUIRED')
  end

  describe 'kill switch da ingestão' do
    it 'bloqueia aprovação e aplicação, mas permite status, auditoria e rollback' do
      run_id = approve(mfa: nil)[:run_id]
      apply(run_id, mfa: nil)
      ENV['CATALOG_INGESTION_KILL_SWITCH'] = 'true'
      expect(code_of(call('approve', actor: approver, plan_text: plan[:text], plan_sha256: plan[:sha])))
        .to eq('KILL_SWITCH_ACTIVE')
      expect(code_of(apply(run_id, mfa: nil))).to eq('KILL_SWITCH_ACTIVE')
      expect(call('status', run_id: run_id)[:ok]).to be(true)
      expect(call('rollback', actor: operator, run_id: run_id, apply: true)[:ok]).to be(true)
    end

    it 'vale também para chamadas diretas ao serviço' do
      run = CatalogIngestionRun.find(approve(mfa: nil)[:run_id])
      ENV['CATALOG_INGESTION_KILL_SWITCH'] = 'true'
      expect do
        SolarPanelIngestion::ApplyBatch.call(actor: operator, run: run, payloads: plan[:payloads], limit: 10,
                                             reason: 'direto', correlation_id: SecureRandom.uuid)
      end.to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('KILL_SWITCH_ACTIVE') }
    end
  end
end
