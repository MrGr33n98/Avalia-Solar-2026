class Admin::CatalogIngestionAuthorizationsController < ApplicationController
  before_action :authenticate_admin_user!
  protect_from_forgery with: :exception

  def index
    @claimable = CatalogIngestionWaveAuthorization.where(
      operator: current_admin_user, claimed_at: nil, revoked_at: nil
    ).where('expires_at > ?', Time.current).order(created_at: :desc)
  end

  def create
    result = issue_wave
    send_wave_file(result)
  rescue ActionController::ParameterMissing, SolarPanelIngestion::Error, MissionControl::BulkGovernance::Blocked => e
    redirect_to admin_catalog_ingestion_authorizations_path, alert: e.message
  end

  def claim
    authorization = CatalogIngestionWaveAuthorization.find(params.require(:authorization_id))
    SolarPanelIngestion::ClaimWave.call(
      actor: current_admin_user, authorization: authorization, reason: params.require(:reason), mfa: mfa_params
    )
    redirect_to admin_catalog_ingestion_authorizations_path, notice: 'Onda autenticada para execução automatizada.'
  rescue ActionController::ParameterMissing, SolarPanelIngestion::Error, MissionControl::BulkGovernance::Blocked => e
    redirect_to admin_catalog_ingestion_authorizations_path, alert: e.message
  end

  private

  def issue_wave
    ensure_policy!(:approve?)
    upload = params.require(:plan_file)
    raise SolarPanelIngestion::Error.new('PLAN_TOO_LARGE', 'Plano excede 50 MB') if upload.size > 50.megabytes

    plan_text, plan_sha256 = canonical_plan(upload.read)
    SolarPanelIngestion::IssueWave.call(
      actor: current_admin_user, plan_text: plan_text, plan_sha256: plan_sha256,
      operator_email: params.require(:operator_email),
      source_ids: params.require(:source_ids).lines.map(&:strip).reject(&:blank?),
      reason: params.require(:reason), mfa: mfa_params
    )
  end

  def send_wave_file(result)
    authorization = result.fetch(:authorization)
    response.headers['Cache-Control'] = 'no-store, private'
    response.headers['Pragma'] = 'no-cache'
    send_data JSON.pretty_generate(authorization_file(result)), type: 'application/json',
                                                                disposition: 'attachment',
                                                                filename: "catalog-wave-#{authorization.id}.json"
  end

  def ensure_policy!(query)
    policy = SolarPanelIngestionPolicy.new(current_admin_user, CatalogIngestionRun)
    raise Pundit::NotAuthorizedError unless policy.public_send(query)
  end

  def mfa_params
    params.permit(:password, :otp).to_h
  end

  def authorization_file(result)
    authorization = result.fetch(:authorization)
    { token: result.fetch(:token), run_id: result.fetch(:run).id,
      authorization_id: authorization.id, plan_sha256: authorization.plan_sha256,
      operator_email: authorization.operator.email, source_ids: authorization.source_ids,
      allowed_actions: authorization.allowed_actions, expires_at: authorization.expires_at.iso8601,
      claimed_at: nil }
  end

  def canonical_plan(upload_text)
    wrapper = JSON.parse(upload_text)
    plan = wrapper.fetch('plan')
    digest = wrapper.fetch('plan_sha256').to_s
    plan_text = JSON.generate(sort_json(plan))
    raise SolarPanelIngestion::Error.new('PLAN_STALE', 'Digest de plan.json inválido') unless
      Digest::SHA256.hexdigest(plan_text) == digest

    [plan_text, digest]
  rescue JSON::ParserError, KeyError, TypeError
    raise SolarPanelIngestion::Error.new('PLAN_STALE', 'Arquivo plan.json inválido')
  end

  def sort_json(value)
    case value
    when Hash then value.keys.sort.to_h { |key| [key, sort_json(value.fetch(key))] }
    when Array then value.map { |item| sort_json(item) }
    else value
    end
  end
end
