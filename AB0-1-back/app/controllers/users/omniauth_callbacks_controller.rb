# frozen_string_literal: true

class Users::OmniauthCallbacksController < Devise::OmniauthCallbacksController
  include JwtAuthenticatable

  skip_before_action :verify_authenticity_token, only: %i[google_oauth2 linkedin facebook]

  # Skip token revocation check — user is not authenticated yet during OAuth
  def skip_token_check?
    true
  end

  def google_oauth2
    handle_oauth('Google')
  end

  def linkedin
    handle_oauth('LinkedIn')
  end

  def facebook
    handle_oauth('Facebook')
  end

  def failure
    error_code = resolve_failure_code
    Rails.logger.warn(
      "[OmniAuth] failure host=#{request.host} " \
      "strategy=#{request.env['omniauth.error.strategy']&.name || params[:strategy]} " \
      "type=#{error_code} raw_type=#{request.env['omniauth.error.type']} " \
      "detail=#{request.env['omniauth.error']&.message}"
    )
    message = CGI.escape(error_code)
    redirect_to "#{frontend_url}/auth/callback?status=error&message=#{message}",
                allow_other_host: true
  end

  ALLOWED_OAUTH_ORIGINS = %w[
    https://www.avaliasolar.com.br
    https://avaliasolar.com.br
    https://app.avaliasolar.com.br
    https://crm.avaliasolar.com.br
  ].freeze
  private_constant :ALLOWED_OAUTH_ORIGINS

  private

  def default_frontend_url
    ENV.fetch('FRONTEND_ORIGIN', ENV.fetch('FRONTEND_URL', Rails.env.production? ? 'https://www.avaliasolar.com.br' : 'http://localhost:3000'))
  end

  def frontend_url
    candidate = request.env['omniauth.params']&.dig('origin').presence || request.env['omniauth.origin'].presence
    allowed_origin(candidate) || default_frontend_url
  end

  def allowed_origin(raw_url)
    normalized = normalize_origin(raw_url)
    return nil unless normalized

    allowed_oauth_origins.include?(normalized) ? normalized : nil
  end

  def allowed_oauth_origins
    allowed = ALLOWED_OAUTH_ORIGINS + [normalize_origin(default_frontend_url)]
    allowed.push('http://localhost:3000', 'http://127.0.0.1:3000') unless Rails.env.production?
    allowed.compact
  end

  def normalize_origin(raw_url)
    return nil if raw_url.blank?

    uri = URI.parse(raw_url.to_s.strip)
    return nil unless %w[http https].include?(uri.scheme) && uri.host.present?

    base = "#{uri.scheme}://#{uri.host.downcase}"
    uri.port && ![80, 443].include?(uri.port) ? "#{base}:#{uri.port}" : base
  rescue URI::InvalidURIError
    nil
  end

  def handle_oauth(provider_name)
    @user = User.from_omniauth(request.env['omniauth.auth'])
    blocked_url = blocked_oauth_redirect_url(@user, provider_name)
    return redirect_to(blocked_url, allow_other_host: true) if blocked_url

    issue_oauth_tokens(@user, provider_name)
    return_to = stored_location_for(:user)
    if oauth_authorize_return_to?(return_to)
      sign_in(:user, @user)
      redirect_target = mcp_authorize_return_url(return_to)
      return redirect_to(redirect_target, allow_other_host: redirect_target != return_to)
    end

    redirect_to "#{frontend_url}/auth/callback?status=success", allow_other_host: true
  end

  def resolve_failure_code
    raw_type = request.env['omniauth.error.type'].to_s.presence || params[:message].to_s.presence
    error = request.env['omniauth.error']

    return 'csrf_detected' if error.is_a?(NoMethodError) && raw_type&.include?('bytesize')
    return raw_type if raw_type&.match?(/\A[a-z0-9_]{1,64}\z/i)

    'oauth_failed'
  end

  def mcp_authorize_return_url(return_to)
    uri = parsed_mcp_issuer_uri
    return return_to unless uri

    issuer_host = uri.host.downcase
    return return_to if issuer_host == request.host.downcase || !trusted_mcp_issuer_host?(issuer_host)

    base = "#{uri.scheme}://#{issuer_host}"
    base = "#{base}:#{uri.port}" if uri.port && uri.port != 443
    "#{base}#{return_to}"
  end

  def parsed_mcp_issuer_uri
    raw_issuer = ENV['MCP_OAUTH_ISSUER'].to_s.strip
    return nil if raw_issuer.blank?

    uri = URI.parse(raw_issuer)
    uri.is_a?(URI::HTTPS) && uri.host.present? ? uri : nil
  rescue URI::InvalidURIError
    nil
  end

  def trusted_mcp_issuer_host?(host)
    host == 'avaliasolar.com.br' || host.end_with?('.avaliasolar.com.br') ||
      allowed_origin("https://#{host}").present?
  end

  def blocked_oauth_redirect_url(user, provider_name)
    unless user.persisted?
      message = CGI.escape("Falha ao autenticar com #{provider_name}.")
      return "#{frontend_url}/auth/callback?status=error&message=#{message}"
    end
    return "#{frontend_url}/auth/callback?status=pending_approval" if user.company_user? && !user.approved_by_admin?
    return nil if user.active? && user.active_for_authentication?

    reason = CGI.escape(user.status.to_s)
    "#{frontend_url}/auth/callback?status=inactive&reason=#{reason}"
  end

  def oauth_authorize_return_to?(location)
    return false unless location.is_a?(String) && location.start_with?('/oauth/authorize')

    uri = URI.parse(location)
    uri.scheme.nil? && uri.host.nil? && uri.path == '/oauth/authorize'
  rescue URI::InvalidURIError
    false
  end

  def issue_oauth_tokens(user, provider_name)
    access_exp  = 1.hour.from_now
    refresh_exp = 60.days.from_now

    access_token  = jwt_encode({ user_id: user.id, typ: 'access' },  access_exp)
    refresh_token = jwt_encode({ user_id: user.id, typ: 'refresh' }, refresh_exp)

    set_jwt_cookie(access_token, expires: access_exp)
    set_refresh_cookie(refresh_token, expires: refresh_exp)

    Analytics::PostHogService.identify(distinct_id: user.posthog_distinct_id, properties: user.posthog_properties)
    Analytics::PostHogService.capture(
      'social_login_completed',
      { provider: provider_name.downcase, role: user.role },
      distinct_id: user.posthog_distinct_id
    )
    WelcomeEmailJob.perform_later(user.id) if user.previously_new_record?
  rescue StandardError => e
    Rails.logger.error("[OmniAuth] Token issue failed for #{provider_name}: #{e.message}")
    raise
  end
end
