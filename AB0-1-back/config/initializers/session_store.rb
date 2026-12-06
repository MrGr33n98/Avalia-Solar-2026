# frozen_string_literal: true

# Garante que o cookie de sessão Rails (usado pelo OmniAuth para armazenar `omniauth.state`,
# `omniauth.origin`, `omniauth.params` e `user_return_to`) sobreviva tanto ao retorno cross-site
# dos provedores OAuth quanto à transição entre subdomínios (*.avaliasolar.com.br, ex.:
# api.avaliasolar.com.br -> auth.avaliasolar.com.br no fluxo MCP/Doorkeeper).
# Utiliza Array para que apenas hosts sob o domínio configurado recebam `domain=.avaliasolar.com.br`,
# preservando cookies host-only em localhost e em testes com hosts locais.
cookie_domains = [
  ENV['COOKIE_DOMAIN'].presence,
  (Rails.env.production? ? '.avaliasolar.com.br' : nil)
].compact.uniq

session_options = {
  key: '_avalia_solar_session_v2',
  secure: Rails.env.production? || ENV['FORCE_SECURE_COOKIES'] == 'true',
  httponly: true,
  same_site: :lax
}
session_options[:domain] = cookie_domains if cookie_domains.any?

Rails.application.config.session_store :cookie_store, **session_options
