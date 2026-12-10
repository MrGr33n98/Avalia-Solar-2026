require 'rails_helper'

RSpec.describe Ops::StagingDoctor do
  let(:staging_env) do
    {
      'DEPLOY_ENVIRONMENT' => 'staging', 'REDIS_URL' => 'redis://redis:6379/1',
      'ACTIVE_STORAGE_SERVICE' => 'local', 'SAFE_EMAIL_DOMAINS' => 'avaliasolar.test',
      'STRIPE_SECRET_KEY' => 'sk_test_abc', 'MERCADOPAGO_ACCESS_TOKEN' => 'TEST-123',
      'APP_HOST' => 'https://api.staging.avaliasolar.com.br', 'FRONTEND_URL' => 'https://staging.avaliasolar.com.br',
      'N8N_WEBHOOK_URL' => 'https://n8n-staging.example.org/hook'
    }
  end

  def run(env, database_name: 'avalia_staging', database_host: 'db', interceptors: ['EmailInterceptor'])
    described_class.call(env: env, database_name: database_name, database_host: database_host,
                         mailer_interceptors: interceptors)
  end

  def failures(report)
    report[:checks].select { |c| c[:status] == 'fail' }.map { |c| c[:name] }
  end

  it 'aprova staging com dados, filas, storage, e-mail, pagamentos e hosts isolados' do
    report = run(staging_env)
    expect(failures(report)).to eq([])
    expect(report[:ok]).to be(true)
  end

  it 'falha fechado em cada vazamento para produção' do
    env = staging_env.merge(
      'DEPLOY_ENVIRONMENT' => nil, 'REDIS_URL' => 'redis://ab0-redis:6379/0', 'ACTIVE_STORAGE_SERVICE' => 'spaces',
      'SPACES_BUCKET' => 'avalia-solar-assets', 'STRIPE_SECRET_KEY' => 'sk_live_x',
      'MERCADOPAGO_ACCESS_TOKEN' => 'APP_USR-1', 'APP_HOST' => 'https://api.avaliasolar.com.br',
      'N8N_WEBHOOK_URL' => 'https://api.avaliasolar.com.br/hooks'
    )
    report = run(env, database_name: 'avalia_solar_production', database_host: 'ab0-postgres', interceptors: [])
    expect(report[:ok]).to be(false)
    expect(failures(report)).to include('deployment_marker', 'database_name', 'database_host', 'redis_isolated',
                                        'storage_isolated', 'email_interceptor', 'stripe_test_mode',
                                        'mercadopago_test_mode', 'host_app_host', 'outbound_urls')
  end

  it 'não expõe valores de configuração no relatório' do
    report = run(staging_env.merge('STRIPE_SECRET_KEY' => 'sk_live_segredo', 'N8N_WEBHOOK_URL' => 'https://api.avaliasolar.com.br/x'))
    expect(report.to_json).not_to include('sk_live_segredo')
    expect(report.to_json).not_to include('api.avaliasolar.com.br/x')
  end
end
