require 'rails_helper'

RSpec.describe 'Admin::CatalogIngestionAuthorizations', type: :request do
  let(:admin) do
    create(:admin_user, password: 'Senha-forte-123!', password_confirmation: 'Senha-forte-123!',
                        otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true)
  end
  let(:operator) do
    create(:admin_user, password: 'Senha-forte-456!', password_confirmation: 'Senha-forte-456!',
                        otp_secret: AdminUser.generate_otp_secret, otp_required_for_login: true)
  end

  around do |example|
    previous = ENV.fetch('CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN', nil)
    example.run
  ensure
    if previous
      ENV['CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN'] = previous
    else
      ENV.delete('CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN')
    end
  end

  it 'exige sessão administrativa' do
    get '/admin/catalog_ingestion_authorizations'

    expect(response).to have_http_status(:redirect)
  end

  it 'mostra o fluxo web de emissão e aceite para o Admin autenticado' do
    sign_in admin, scope: :admin_user

    get '/admin/catalog_ingestion_authorizations'

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('Autorizações de ingestão do catálogo', 'Código TOTP atual',
                                     'Nenhuma onda ativa aguarda aceite desta identidade.')
    expect(response.body).to include('data-turbo="false"')
    expect(Rails.application.config.filter_parameters).to include(:password, :otp, :token)
  end

  it 'emite arquivo de digest verificado e permite claim MFA do operador distinto' do
    sign_in admin, scope: :admin_user
    allow(Rails.env).to receive(:production?).and_return(true)
    ENV['CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN'] = plan_sha256

    post '/admin/catalog_ingestion_authorizations', params: {
      plan_file: Rack::Test::UploadedFile.new(
        StringIO.new(JSON.generate(plan: plan_header, plan_sha256: plan_sha256)),
        'application/json', original_filename: 'plan.json'
      ),
      operator_email: operator.email, source_ids: 'wave-1', reason: 'onda de teste',
      password: 'Senha-forte-123!', otp: admin.current_otp
    }

    expect(response).to have_http_status(:ok)
    expect(response.headers['Cache-Control']).to include('no-store')
    expect(response.headers['Content-Disposition']).to include('attachment; filename="catalog-wave-')
    expect(response.headers['Content-Type']).to include('application/json')
    authorization_file = JSON.parse(response.body)
    authorization = CatalogIngestionWaveAuthorization.find(authorization_file.fetch('authorization_id'))
    expect(authorization.plan_sha256).to eq(plan_sha256)
    token_digest = CatalogIngestionWaveAuthorization.digest(authorization_file.fetch('token'))
    expect(authorization.token_digest).to eq(token_digest)

    sign_out(:admin_user)
    sign_in operator, scope: :admin_user
    post '/admin/catalog_ingestion_authorizations/claim', params: {
      authorization_id: authorization.id, reason: 'aceite do operador',
      password: 'Senha-forte-456!', otp: operator.current_otp
    }

    expect(response).to have_http_status(:redirect)
    expect(authorization.reload.claimed_at).to be_present
    expect(CatalogIngestionEvent.where(run: authorization.run, action: 'wave_authorization_claimed'))
      .to exist
  end

  it 'mostra o bloqueio de digest no navegador sem emitir concessão' do
    sign_in admin, scope: :admin_user
    allow(Rails.env).to receive(:production?).and_return(true)
    ENV.delete('CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN')

    expect do
      post '/admin/catalog_ingestion_authorizations', params: {
        plan_file: Rack::Test::UploadedFile.new(
          StringIO.new(JSON.generate(plan: plan_header, plan_sha256: plan_sha256)),
          'application/json', original_filename: 'plan.json'
        ),
        operator_email: operator.email, source_ids: 'wave-1', reason: 'onda de teste',
        password: 'Senha-forte-123!', otp: admin.current_otp
      }
    end.not_to change(CatalogIngestionWaveAuthorization, :count)

    expect(response).to redirect_to('/admin/catalog_ingestion_authorizations')
    follow_redirect!
    expect(response.body).to include('Escrita em produção exige autorização explícita do plano')
    expect(response.body).to include('role="alert"')
  end

  def plan_header
    { 'schema_version' => '1.1', 'product_type' => 'solar.painel', 'source_system' => 'catalog_dataset',
      'dataset_sha256' => 'b' * 64, 'template_schema_digest' => SolarPanelIngestion::TemplateDigest.current,
      'decisions_sha256' => nil, 'import_authorized' => false,
      'items' => [{ 'source_id' => 'wave-1', 'sku' => 'AS-PV-wave-1', 'state' => 'eligible', 'reasons' => [],
                    'item_sha256' => 'c' * 64 }] }
  end

  def plan_sha256
    Digest::SHA256.hexdigest(JSON.generate(sort_json(plan_header)))
  end

  def sort_json(value)
    case value
    when Hash then value.keys.sort.to_h { |key| [key, sort_json(value.fetch(key))] }
    when Array then value.map { |item| sort_json(item) }
    else value
    end
  end
end
