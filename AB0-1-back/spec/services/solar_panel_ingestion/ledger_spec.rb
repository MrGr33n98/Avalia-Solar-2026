require 'rails_helper'

# Ledger da ingestão V1.1 contra PostgreSQL real: aprovação, lotes, idempotência, conflitos,
# falhas, retomada e rollback (T03–T05, T08–T16 da spec V1.1).
RSpec.describe 'SolarPanelIngestion ledger' do
  let(:approver) { create(:admin_user) }
  let(:operator) { create(:admin_user) }
  let(:brand) { create(:brand) }
  let(:category) { create(:category) }
  let(:correlation_id) { SecureRandom.uuid }

  before do
    SpecTemplate.find_or_create_by!(product_type: 'solar.painel', key: 'potencia_wp') do |t|
      t.assign_attributes(label: 'Potência Nominal', value_type: 'integer', unit: 'Wp', required: true)
    end
    SpecTemplate.find_or_create_by!(product_type: 'solar.painel', key: 'eficiencia_pct') do |t|
      t.assign_attributes(label: 'Eficiência', value_type: 'decimal', unit: '%', required: true)
    end
  end

  def item_payload(source_id, overrides = {})
    {
      'schema_version' => '1.1',
      'source' => { 'system' => 'catalog_dataset', 'source_id' => source_id },
      'identity' => { 'sku' => "AS-PV-T#{source_id}", 'reported_entity' => 'Marca', 'model' => "M#{source_id}" },
      'brand_id' => brand.id, 'category_id' => category.id, 'product_type' => 'solar.painel',
      'name' => "Painel #{source_id}", 'specifications' => { 'potencia_wp' => '450', 'eficiencia_pct' => '22.5' },
      'seo_title' => "Painel #{source_id}", 'fingerprint_sha256' => Digest::SHA256.hexdigest("fp-#{source_id}"),
      'policy' => { 'status' => 'active', 'price' => '999' }
    }.merge(overrides)
  end

  def build_plan(source_ids, overrides: {}, dataset: 'a' * 64)
    payloads = source_ids.to_h { |sid| [sid, JSON.generate(item_payload(sid, overrides.fetch(sid, {})))] }
    items = source_ids.map do |sid|
      { 'source_id' => sid, 'sku' => "AS-PV-T#{sid}", 'state' => 'eligible', 'reasons' => [],
        'item_sha256' => Digest::SHA256.hexdigest(payloads[sid]) }
    end
    header = { 'schema_version' => '1.1', 'product_type' => 'solar.painel', 'source_system' => 'catalog_dataset',
               'dataset_sha256' => dataset, 'template_schema_digest' => SolarPanelIngestion::TemplateDigest.current,
               'decisions_sha256' => nil, 'import_authorized' => false, 'items' => items }
    text = JSON.generate(header)
    { text: text, sha: Digest::SHA256.hexdigest(text), payloads: payloads }
  end

  def approve(plan, actor: approver)
    SolarPanelIngestion::ApproveRun.call(actor: actor, plan_text: plan[:text], plan_sha256: plan[:sha],
                                         reason: 'aprovação de teste', correlation_id: correlation_id)[:run]
  end

  def apply(run, plan, limit: 10, actor: operator)
    SolarPanelIngestion::ApplyBatch.call(actor: actor, run: run, payloads: plan[:payloads], limit: limit,
                                         reason: 'lote de teste', correlation_id: correlation_id)
  end

  def rollback(run, apply:)
    SolarPanelIngestion::RollbackRun.call(actor: operator, run: run, apply: apply, reason: 'rollback de teste',
                                          correlation_id: correlation_id)
  end

  describe 'aprovação' do
    it 'vincula digest e ambiente e é idempotente (T05)' do
      plan = build_plan(%w[1 2])
      run = approve(plan)
      expect(run).to have_attributes(status: 'approved', plan_sha256: plan[:sha],
                                     environment_key: SolarPanelIngestion::Environment.key)
      expect(run.items.pluck(:source_id)).to eq(%w[1 2])
      expect(approve(plan).id).to eq(run.id)
      expect(CatalogIngestionRun.count).to eq(1)
    end

    it 'rejeita plano alterado após o digest (PLAN_STALE) sem escrever' do
      plan = build_plan(%w[1])
      expect do
        SolarPanelIngestion::ApproveRun.call(actor: approver, plan_text: "#{plan[:text]} ", plan_sha256: plan[:sha],
                                             reason: 'aprovação de teste', correlation_id: correlation_id)
      end.to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('PLAN_STALE') }
      expect(CatalogIngestionRun.count).to eq(0)
    end

    it 'rejeita divergência de templates (TEMPLATE_DRIFT)' do
      plan = build_plan(%w[1])
      SpecTemplate.create!(product_type: 'solar.painel', key: 'drift_key', label: 'Drift', value_type: 'string')
      expect { approve(plan) }.to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('TEMPLATE_DRIFT') }
    end

    it 'nega ator que não é AdminUser (T04)' do
      expect { approve(build_plan(%w[1]), actor: create(:user)) }.to raise_error(Pundit::NotAuthorizedError)
    end
  end

  describe 'aplicação' do
    it 'cria draft completo com política comercial imposta e ledger (T08)' do
      plan = build_plan(%w[1])
      run = approve(plan)
      apply(run, plan)
      product = Product.find_by!(sku: 'AS-PV-T1')
      expect(product).to have_attributes(status: 'draft', price: nil, price_mode: 'hidden', featured: false,
                                         brand_id: brand.id)
      expect(product.categories).to contain_exactly(category)
      expect(product.product_specifications.map(&:value)).to contain_exactly(450, BigDecimal('22.5'))
      expect(run.items.first).to have_attributes(status: 'created', product_id: product.id, created_by_run: true)
      expect(CatalogSourceIdentity.find_by!(source_id: '1').product).to eq(product)
      expect(run.reload.status).to eq('completed')
    end

    it 'cria variantes comprovadas com identidade própria e família rastreável (ADR-09)' do
      family = { 'family_source_id' => '10', 'variant_evidence' => { 'pdf_sha256' => 'b' * 64, 'method' => 'v1' } }
      overrides = %w[700 705].to_h do |power|
        source = { 'system' => 'catalog_dataset', 'source_id' => "10:#{power}wp", **family }
        specs = { 'potencia_wp' => power, 'eficiencia_pct' => '22.5' }
        ["10:#{power}wp", { 'source' => source, 'specifications' => specs }]
      end
      plan = build_plan(overrides.keys, overrides: overrides)
      run = approve(plan)
      apply(run, plan)
      products = CatalogSourceIdentity.where(source_id: %w[10:700wp 10:705wp]).map(&:product)
      expect(products.map(&:sku)).to contain_exactly('AS-PV-T10:700wp', 'AS-PV-T10:705wp')
      expect(products.flat_map { |p| p.product_specifications.map(&:value) }).to include(700, 705)
      expect(run.reload.status).to eq('completed')
    end

    it 'exige segregação entre quem aprova e quem aplica' do
      plan = build_plan(%w[1])
      run = approve(plan)
      expect { apply(run, plan, actor: approver) }
        .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('SEGREGATION_REQUIRED') }
      expect(Product.exists?(sku: 'AS-PV-T1')).to be(false)
    end

    it 'rejeita ambiente diferente do aprovado (WRONG_ENVIRONMENT)' do
      plan = build_plan(%w[1])
      run = approve(plan)
      run.update_columns(environment_key: 'staging:outro_banco')
      expect { apply(run, plan) }
        .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('WRONG_ENVIRONMENT') }
    end

    it 'reverte produto e specs quando uma especificação falha e registra a falha (T03/T09)' do
      plan = build_plan(%w[1], overrides: { '1' => { 'specifications' => { 'potencia_wp' => '450', 'eficiencia_pct' => 'x' } } })
      run = approve(plan)
      apply(run, plan)
      expect(Product.exists?(sku: 'AS-PV-T1')).to be(false)
      expect(CatalogSourceIdentity.count).to eq(0)
      expect(run.items.first).to have_attributes(status: 'failed', product_id: nil)
    end

    it 'bloqueia especificação desconhecida e obrigatória ausente' do
      plan = build_plan(%w[1 2], overrides: {
                          '1' => { 'specifications' => { 'potencia_wp' => '450', 'eficiencia_pct' => '2', 'inexistente' => '1' } },
                          '2' => { 'specifications' => { 'potencia_wp' => '450' } }
                        })
      run = approve(plan)
      apply(run, plan)
      expect(run.items.pluck(:status)).to eq(%w[failed pending])
      expect(run.items.first.error_code).to eq('UNKNOWN_SPECIFICATION')
      expect(run.batches.last.status).to eq('partial')
      apply(run, plan)
      expect(run.items.pluck(:error_code)).to eq(%w[UNKNOWN_SPECIFICATION MISSING_REQUIRED_SPECIFICATION])
      expect(Product.where(sku: %w[AS-PV-T1 AS-PV-T2])).to be_empty
    end

    it 'interrompe o lote em conflito de identidade, preservando itens posteriores pendentes' do
      Product.create!(name: 'Preexistente', sku: 'AS-PV-T2', status: 'active', price_mode: 'hidden')
      plan = build_plan(%w[1 2 3])
      run = approve(plan)
      apply(run, plan)
      expect(run.items.pluck(:status)).to eq(%w[created conflict pending])
      expect(run.reload.status).to eq('partial')
      expect(run.batches.last.status).to eq('partial')
      expect(Product.exists?(sku: 'AS-PV-T3')).to be(false)
      expect(CatalogSourceIdentity.where(source_id: '1').count).to eq(1)
    end

    it 'rejeita payload adulterado (digest do item)' do
      plan = build_plan(%w[1])
      run = approve(plan)
      plan[:payloads]['1'] = JSON.generate(item_payload('1', 'name' => 'Outro'))
      apply(run, plan)
      expect(run.items.first).to have_attributes(status: 'failed', error_code: 'PAYLOAD_MISMATCH')
    end

    it 'não sobrescreve SKU preexistente sem identidade (T11)' do
      existing = Product.create!(name: 'Preexistente', sku: 'AS-PV-T1', status: 'active', price_mode: 'hidden')
      plan = build_plan(%w[1])
      run = approve(plan)
      expect { apply(run, plan) }.not_to(change { existing.reload.attributes })
      expect(run.items.first).to have_attributes(status: 'conflict', error_code: 'SKU_EXISTS_WITHOUT_IDENTITY')
    end

    it 'reexecução idêntica em nova execução não duplica (already_applied)' do
      plan = build_plan(%w[1 2])
      apply(approve(plan), plan)
      replay_plan = build_plan(%w[1 2], dataset: 'b' * 64)
      replay_run = approve(replay_plan)
      expect { apply(replay_run, replay_plan) }.not_to change(Product, :count)
      expect(replay_run.items.pluck(:status)).to eq(%w[already_applied already_applied])
    end

    it 'identidade com fingerprint diferente vira conflito sem alteração' do
      plan = build_plan(%w[1])
      apply(approve(plan), plan)
      changed = build_plan(%w[1], overrides: { '1' => { 'fingerprint_sha256' => 'f' * 64, 'name' => 'Mudou' } })
      run = approve(changed)
      apply(run, changed)
      expect(run.items.first.error_code).to eq('IDENTITY_FINGERPRINT_MISMATCH')
      expect(Product.find_by!(sku: 'AS-PV-T1').name).to eq('Painel 1')
    end

    it 'processa em 2+ lotes e retoma após interrupção sem duplicar (T12)' do
      plan = build_plan(%w[1 2 3 4 5])
      run = approve(plan)
      apply(run, plan, limit: 2)
      calls = 0
      allow(SolarPanelIngestion::PersistProduct).to receive(:call).and_wrap_original do |original, **args|
        calls += 1
        raise 'queda simulada após commit anterior' if calls == 2

        original.call(**args)
      end
      expect { apply(run, plan, limit: 3) }.to raise_error(RuntimeError, /queda simulada/)
      expect(run.reload.status).to eq('applying')
      allow(SolarPanelIngestion::PersistProduct).to receive(:call).and_call_original
      apply(run, plan, limit: 10)
      expect(run.reload).to have_attributes(status: 'completed')
      expect(run.items.pluck(:status).uniq).to eq(['created'])
      expect(Product.where(sku: %w[AS-PV-T1 AS-PV-T2 AS-PV-T3 AS-PV-T4 AS-PV-T5]).count).to eq(5)
      expect(run.batches.pluck(:status)).to eq(%w[completed interrupted completed])
    end

    it 'impede aplicação concorrente da mesma execução (RUN_LOCKED)' do
      plan = build_plan(%w[1])
      run = approve(plan)
      key = Digest::SHA256.hexdigest("catalog_ingestion:#{run.id}")[0, 15].to_i(16)
      other = ActiveRecord::Base.connection_pool.checkout
      other.select_value("SELECT pg_advisory_lock(#{key})")
      expect { apply(run, plan) }.to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('RUN_LOCKED') }
    ensure
      other&.select_value("SELECT pg_advisory_unlock(#{key})")
      ActiveRecord::Base.connection_pool.checkin(other) if other
    end

    it 'produção falha fechado sem autorização do digest' do
      plan = build_plan(%w[1])
      run = approve(plan)
      allow(Rails.env).to receive(:production?).and_return(true)
      expect { apply(run, plan) }
        .to raise_error(SolarPanelIngestion::Error) { |e| expect(e.code).to eq('PRODUCTION_NOT_AUTHORIZED') }
    end
  end

  describe 'rollback' do
    it 'arquiva só drafts próprios inalterados e protege os demais (T14/T15)' do
      preexisting = Product.create!(name: 'Preexistente', sku: 'PRE-1', status: 'draft', price_mode: 'hidden')
      plan = build_plan(%w[1 2 3 4])
      run = approve(plan)
      apply(run, plan, limit: 2)
      apply(run, plan, limit: 2)
      Product.find_by!(sku: 'AS-PV-T2').update!(status: 'active')
      Product.find_by!(sku: 'AS-PV-T3').update!(name: 'Editado manualmente')

      dry = rollback(run, apply: false)
      expect(dry[:eligible].map { |e| e[:item].source_id }).to eq(%w[1 4])
      expect(dry[:blocked].map { |b| [b[:source_id], b[:reason]] })
        .to eq([%w[2 NOT_DRAFT], %w[3 MODIFIED_EXTERNALLY]])
      expect(Product.find_by!(sku: 'AS-PV-T1').status).to eq('draft')

      result = rollback(run, apply: true)
      expect(result).to include(rolled_back: 2, blocked: 2)
      expect(Product.where(sku: %w[AS-PV-T1 AS-PV-T4]).pluck(:status).uniq).to eq(['archived'])
      expect(Product.find_by!(sku: 'AS-PV-T2').status).to eq('active')
      expect(preexisting.reload.status).to eq('draft')
      expect(run.reload.status).to eq('rollback_partial')
      expect(run.items.where(status: 'rollback_blocked').pluck(:source_id, :error_code))
        .to eq([%w[2 NOT_DRAFT], %w[3 MODIFIED_EXTERNALLY]])
    end

    it 'repetir rollback é no-op e nunca faz hard delete (T16)' do
      plan = build_plan(%w[1])
      run = approve(plan)
      apply(run, plan)
      rollback(run, apply: true)
      expect { rollback(run, apply: true) }.not_to(change { [Product.count, CatalogIngestionEvent.count] })
      expect(run.reload.status).to eq('rolled_back')
      expect(Product.find_by!(sku: 'AS-PV-T1').status).to eq('archived')
    end
  end

  describe 'gateway' do
    it 'expõe status e erros estáveis sem exceção' do
      plan = build_plan(%w[1])
      approved = SolarPanelIngestion::Gateway.call(action: 'approve', actor_email: approver.email,
                                                   plan_text: plan[:text], plan_sha256: plan[:sha],
                                                   reason: 'aprovação via gateway')
      expect(approved).to include(ok: true, already_approved: false)
      status = SolarPanelIngestion::Gateway.call(action: 'status', run_id: approved[:run_id])
      expect(status).to include(ok: true, status: 'approved', processable_source_ids: ['1'])
      denied = SolarPanelIngestion::Gateway.call(action: 'apply', run_id: approved[:run_id], actor_email: 'x@y.z',
                                                 payloads: plan[:payloads], limit: 1, reason: 'sem ator válido')
      expect(denied[:errors].first[:code]).to eq('NOT_AUTHORIZED')
      expect(SolarPanelIngestion::Gateway.call(action: 'drop')[:errors].first[:code]).to eq('INVALID_ACTION')
    end
  end
end
