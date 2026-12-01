# frozen_string_literal: true

# Garante que o cookie de sessão Rails (usado pelo OmniAuth para armazenar `omniauth.state`)
# sobreviva ao redirecionamento cross-site de volta dos provedores OAuth (Google, LinkedIn, Facebook).
Rails.application.config.session_store :cookie_store,
                                       key: '_avalia_solar_session',
                                       secure: Rails.env.production? || ENV['FORCE_SECURE_COOKIES'] == 'true',
                                       httponly: true,
                                       same_site: :lax

