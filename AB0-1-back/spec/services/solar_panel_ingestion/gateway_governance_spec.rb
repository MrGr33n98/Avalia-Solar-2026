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

  def approve(mfa: mfa_for(approver))
    call('approve', actor: approver, mfa: mfa, plan_text: plan[:text], plan_sha256: plan[:sha])
  end

  def apply(run_id, mfa: mfa_for(operator))
    call('apply', actor: operator, mfa: mfa, run_id: run_id, payloads: plan[:payloads], limit: 10)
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
