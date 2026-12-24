# frozen_string_literal: true

require 'ipaddr'

# Configuração do Rack::Attack para rate limiting
# Implementado em: TASK-001
# Documentação: https://github.com/rack/rack-attack

class Rack::Attack
  ### Configuração de Cache ###
  Rack::Attack.cache.store = ActiveSupport::Cache::MemoryStore.new

  ### Throttle Configurations ###

  throttle('mission_control/apply/ip', limit: 5, period: 5.minutes) do |req|
    req.ip if req.post? && req.path.match?(%r{\A/api/v1/admin/mission_control_tasks/\d+/change_plan/apply\z})
  end


  throttle('sales_forms/submissions/ip', limit: 10, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/sales/forms/[^/]+/submit\z}) && req.post?
  end

  throttle('sales_forms/submissions/form', limit: 5, period: 10.minutes) do |req|
    if req.path.match?(%r{\A/api/v1/sales/forms/[^/]+/submit\z}) && req.post?
      Digest::SHA256.hexdigest(req.path.split('/').last(2).first)
    end
  end

  throttle('sales_tracking/public/ip', limit: 60, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/public/sales/tracking/[^/]+/(sessions|events)\z}) && req.post?
  end

  throttle('sales_tracking/public/key', limit: 600, period: 1.minute) do |req|
    if req.path.match?(%r{\A/api/v1/public/sales/tracking/[^/]+/(sessions|events)\z}) && req.post?
      Digest::SHA256.hexdigest(req.path.split('/')[-2])
    end
  end

  # === Fase 1: Banner Events Tracking Protection ===
  
  # Limite: 100 requests por minuto por IP em banner_events
  # Previne spam de eventos falsos
  throttle('banner_events/ip', limit: 100, period: 1.minute) do |req|
    if req.path == '/api/v1/banner_events' && req.post?
      req.ip
    end
  end

  # Limite burst: 20 eventos por 10 segundos
  # Detecta scripts automatizados tentando inflar métricas
  throttle('banner_events/burst', limit: 20, period: 10.seconds) do |req|
    if req.path == '/api/v1/banner_events' && req.post?
      req.ip
    end
  end

  # Anti-fraude: Mesma combinação IP + User-Agent
  # Limite: 30 eventos por minuto para mesma fingerprint
  throttle('banner_events/fingerprint', limit: 30, period: 1.minute) do |req|
    if req.path == '/api/v1/banner_events' && req.post?
      fingerprint = Digest::SHA256.hexdigest("#{req.ip}:#{req.user_agent}")
      fingerprint
    end
  end

  # Reviewer solution mutations: impede spam de cadastros por IP.
  throttle('brands_autocomplete/ip', limit: 60, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/brands' && req.get?
  end

  throttle('reviewer_solutions/create/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/reviewer_solutions' && req.post?
  end

  throttle('creator_leads/ip', limit: 5, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/creators/[^/]+/leads\z}) && req.post?
  end

  throttle('creator_comments/ip', limit: 10, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/creators/[^/]+/publications/[^/]+/comments\z}) && req.post?
  end

  # Cadastro público de empresas: limita spam sem bloquear busca/leitura.
  throttle('company_registration/ip', limit: 5, period: 10.minutes) do |req|
    req.ip if req.path == '/api/v1/companies' && req.post?
  end

  # Creator Tree click tracking: prevent artificial click inflation.
  throttle('creator_tree_clicks/ip', limit: 60, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/creator_tree/[^/]+/blocks/\d+/click\z}) && req.post?
  end

  throttle('creator_tree_views/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/creator_tree/[^/]+/view\z}) && req.post?
  end

  throttle('groups/create/ip', limit: 5, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/groups' && req.post?
  end

  throttle('groups/join/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/groups/[^/]+/join\z}) && req.post?
  end

  throttle('groups/leave/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.match?(%r{\A/api/v1/groups/[^/]+/join\z}) && req.delete?
  end

  # Reviewer Brands & Portfolio Protection (PR10)
  throttle('reviewer/brand_usages/write/ip', limit: 30, period: 1.minute) do |req|
    req.ip if req.path.start_with?('/api/v1/reviewer/brand_usages') && (req.post? || req.patch? || req.delete?)
  end

  throttle('reviewer/portfolio_projects/write/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.start_with?('/api/v1/reviewer/portfolio_projects') && (req.post? || req.patch? || req.delete?)
  end

  throttle('brands_catalog/ip', limit: 120, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/brands' && req.get?
  end


  # === Existing Rules ===

  # MCP tool gateway: protects public discovery tools and authenticated GTM flows.
  # A second per-user/tool guard is applied by the controller.
  throttle('mcp_tools/ip', limit: 120, period: 1.minute) do |req|
    req.ip if req.post? && req.path.start_with?('/api/v1/mcp/tools/')
  end

  # Registro dinâmico de clientes OAuth do MCP (RFC 7591): evita criação em massa.
  throttle('oauth_register/ip', limit: 10, period: 1.hour) do |req|
    req.ip if req.post? && req.path == '/oauth/register'
  end

  # OmniAuth social login initiation & callbacks (auth.avaliasolar.com.br)
  throttle('omniauth/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.start_with?('/users/auth/')
  end

  # Intent signal ingest protection
  throttle('intent_signals/ip', limit: 120, period: 1.minute) do |req|
    if req.path == '/api/v1/intent_signals' && req.post?
      req.ip
    end
  end

  # Gated materials are a lead-capture surface. Keep a tighter limit than
  # generic API traffic so a bot cannot flood a company's CRM/intent data.
  throttle('material_downloads/ip', limit: 12, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/material_downloads' && req.post?
  end

  # Do not keep the e-mail itself in the cache key. This limit complements
  # the IP throttle when a distributed sender targets one address repeatedly.
  throttle('material_downloads/email', limit: 5, period: 10.minutes) do |req|
    next unless req.path == '/api/v1/material_downloads' && req.post?

    email = req.params['email'].to_s.strip.downcase
    Digest::SHA256.hexdigest("material-download:#{email}") if email.present?
  end

  # Limitar tentativas de login por IP
  # Protege contra ataques de força bruta
  e2e_login_limit = if Rails.env.test? && ENV['E2E_TEST_MODE'] == 'true'
                      ENV.fetch('E2E_LOGIN_THROTTLE_LIMIT', '5').to_i
                    else
                      5
                    end

  throttle('logins/ip', limit: e2e_login_limit, period: 1.minute) do |req|
    if req.path == '/api/v1/auth/login' && req.post?
      req.ip
    end
  end

  # Limitar tentativas de registro por IP
  throttle('auth/register/ip', limit: 3, period: 1.hour) do |req|
    if req.path == '/api/v1/auth/register' && req.post?
      req.ip
    end
  end

  # Analytics track throttle
  throttle('analytics/track/ip', limit: 100, period: 1.minute) do |req|
    if req.path == '/api/v1/analytics/track' && req.post?
      req.ip
    end
  end

  # API token throttle
  throttle('api/token', limit: 300, period: 5.minutes) do |req|
    if req.path.start_with?('/api/v1') && req.env['HTTP_AUTHORIZATION']
      req.env['HTTP_AUTHORIZATION'].to_s.split(' ').last.presence
    end
  end

  # Limitar tentativas de login por email
  # Previne ataques direcionados a contas específicas
  throttle('logins/email', limit: e2e_login_limit, period: 20.seconds) do |req|
    if req.path == '/api/v1/auth/login' && req.post?
      # Normalizar email (lowercase, sem espaços)
      req.params['email'].to_s.downcase.gsub(/\s+/, "")
    end
  end

  # Limitar requests de recupera??o de senha por IP
  # Evita abuso/spam de e-mail
  throttle('forgot_password/ip', limit: 5, period: 10.minutes) do |req|
    if req.path == '/api/v1/auth/forgot_password' && req.post?
      req.ip
    end
  end

  # Limitar requests de recupera??o de senha por email
  throttle('forgot_password/email', limit: 5, period: 10.minutes) do |req|
    if req.path == '/api/v1/auth/forgot_password' && req.post?
      req.params['email'].to_s.downcase.gsub(/\s+/, '')
    end
  end

  # Limitar requests de reenvio de confirma??o por IP
  # Evita spam de confirma??o e abuso de endpoint
  throttle('resend_confirmation/ip', limit: 5, period: 10.minutes) do |req|
    if req.path == '/api/v1/auth/resend_confirmation' && req.post?
      req.ip
    end
  end

  # Limitar requests de reenvio de confirma??o por email
  throttle('resend_confirmation/email', limit: 5, period: 10.minutes) do |req|
    if req.path == '/api/v1/auth/resend_confirmation' && req.post?
      req.params['email'].to_s.downcase.gsub(/\s+/, '')
    end
  end

  # === Trust API Protection ===
  # Limite: 60 requests por minuto por IP para a Trust API
  throttle('trust_api/ip', limit: 60, period: 1.minute) do |req|
    if req.path.start_with?('/api/v1/trust/')
      req.ip
    end
  end

  # === Chat Sessions (P2P) ===
  # Limite de criação de conversas: 10 por minuto por IP para evitar spam de chat bots
  throttle('chat_sessions_create/ip', limit: 10, period: 1.minute) do |req|
    if req.path == '/api/v1/chat/sessions' && req.post?
      req.ip
    end
  end

  # === Stripe SaaS Webhook Protection ===
  # Limite: 60 requests por minuto por IP no webhook de billing
  throttle('billing_webhook/ip', limit: 60, period: 1.minute) do |req|
    if req.path == '/api/v1/billing/webhooks/stripe' && req.post?
      req.ip
    end
  end

  # Limitar requests gerais por IP
  # Protege contra DDoS e scraping agressivo
  throttle('req/ip', limit: 300, period: 5.minutes) do |req|
    # Não aplicar throttle em assets estáticos ou webhooks autenticados via HMAC (WAHA/Meta)
    # Leituras públicas possuem cache/deduplicação e limites próprios; não
    # devem consumir a cota geral compartilhada por NAT/CDN.
    next if req.path.start_with?('/assets', '/rails/active_storage', '/api/v1/sales/', '/api/v1/voice_reviews/webhook')
    next if req.get? && %r{\A/api/v1/(banners|auth/me)\z}.match?(req.path)

    req.ip
  end

  # Leituras públicas de alta frequência: proteção dedicada, sem bloquear
  # páginas que fazem banner e sessão em paralelo.
  throttle('public_reads/ip', limit: 600, period: 1.minute) do |req|
    if req.get? && %r{\A/api/v1/(banners|auth/me)\z}.match?(req.path)
      req.ip
    end
  end

  # Limitar requests de API por usuário autenticado
  # Rate limit mais alto para usuários autenticados
  throttle('api/user', limit: 1000, period: 1.hour) do |req|
    if req.path.start_with?('/api/v1') && req.env['HTTP_AUTHORIZATION']
      # Extrair user_id do JWT token
      begin
        token = req.env['HTTP_AUTHORIZATION'].split(' ').last
        decoded = JWT.decode(token, Rails.application.secret_key_base, true, algorithm: 'HS256')
        decoded[0]['user_id']
      rescue JWT::DecodeError, JWT::ExpiredSignature
        nil
      end
    end
  end

  # === GraphQL Endpoint Protection ===
  # Rate limit para /graphql — previne abuso de queries complexas
  throttle('graphql/ip', limit: 60, period: 1.minute) do |req|
    req.ip if req.path == '/graphql' && req.post?
  end

  # Rate limit específico para mutations críticas do GraphQL (leads e reviews) para evitar spam
  throttle('graphql_mutations/ip', limit: 10, period: 1.minute) do |req|
    if req.path == '/graphql' && req.post?
      begin
        # Ignora se for excessivamente grande para evitar DoS por processamento de body
        if req.content_length.to_i <= 50_000
          body = req.body.read
          req.body.rewind # Crucial retornar o stream do body ao início para o controller do Rails poder ler

          # Verifica se o body contém chamadas de Mutations críticas
          if body.include?('CreateLead') || body.include?('CreateReview') || body.include?('create_lead') || body.include?('create_review')
            req.ip
          end
        end
      rescue => e
        Rails.logger.error("[Rack::Attack] Erro ao analisar request body do GraphQL: #{e.message}")
        nil
      end
    end
  end

  # Rate limit por usuário autenticado no GraphQL
  throttle('graphql/user', limit: 200, period: 1.hour) do |req|
    if req.path == '/graphql' && req.post? && req.env['HTTP_AUTHORIZATION']
      begin
        token = req.env['HTTP_AUTHORIZATION'].split(' ').last
        decoded = JWT.decode(token, Rails.application.secret_key_base, true, algorithm: 'HS256')
        "graphql_user_#{decoded[0]['user_id']}"
      rescue JWT::DecodeError, JWT::ExpiredSignature
        nil
      end
    end
  end

  ### Blocklist e Safelist ###

  # Safelist: Sempre permitir localhost (desenvolvimento)
  safelist('allow-localhost') do |req|
    Rails.env.development? && ('127.0.0.1' == req.ip || '::1' == req.ip)
  end

  # Safelist: Permitir leituras GET/HEAD internas container-a-container (SSR Next.js -> ab0-backend)
  # Exige rede privada RFC1918, ausencia de headers de proxy externo e ambiente nao-teste.
  INTERNAL_DOCKER_SUBNETS = [
    IPAddr.new('10.0.0.0/8'),
    IPAddr.new('172.16.0.0/12'),
    IPAddr.new('192.168.0.0/16')
  ].freeze

  safelist('allow-internal-docker-ssr') do |req|
    next false if Rails.env.test?
    next false unless req.get? || req.head?
    next false if req.env['HTTP_X_FORWARDED_FOR'].present? || req.env['HTTP_X_REAL_IP'].present?

    ip_addr = begin
      IPAddr.new(req.ip.to_s)
    rescue IPAddr::InvalidAddressError
      nil
    end
    next false unless ip_addr

    INTERNAL_DOCKER_SUBNETS.any? { |subnet| subnet.include?(ip_addr) }
  end

  # Blocklist: Bloquear IPs conhecidos como maliciosos
  # Carregar de variável de ambiente BLOCKED_IPS (comma-separated)
  blocklist('block-bad-ips') do |req|
    blocked_ips = ENV.fetch('BLOCKED_IPS', '').split(',').map(&:strip)
    blocked_ips.include?(req.ip)
  end

  self.throttled_response_retry_after_header = true

  ### Customizar Response ###
  # Retornar JSON com informação útil ao cliente
  self.throttled_responder = lambda do |env|
    matched = env['rack.attack.matched']
    match_data_map = env['rack.attack.match_data'] || {}
    match_data = match_data_map[matched] || match_data_map.values.first || {}
    now = match_data[:epoch_time] || Time.now.to_i
    period = match_data[:period] || 60
    limit = match_data[:limit]

    headers = {
      'Content-Type' => 'application/json',
      'X-RateLimit-Limit' => limit.to_s,
      'X-RateLimit-Remaining' => '0',
      'X-RateLimit-Reset' => (now + period).to_s,
      'Retry-After' => period.to_s
    }

    body = {
      code: 'RATE_LIMIT_EXCEEDED',
      error: 'Rate limit exceeded',
      message: 'Muitas solicitações. Por favor, tente novamente mais tarde.',
      details: {
        retry_after_seconds: period,
        limit: limit,
        period: period
      }
    }

    [429, headers, [body.to_json]]
  end

  # === Mission Control Enterprise Rate Limiting ===
  throttle('mission_control/bulk/ip', limit: 20, period: 1.minute) do |req|
    req.ip if req.path.start_with?('/api/v1/admin/mission_control_bulk_batches') && req.post?
  end

  throttle('mission_control/media_upload/ip', limit: 30, period: 1.minute) do |req|
    req.ip if req.path == '/api/v1/admin/mission_control_media/upload' && req.post?
  end

  throttle('mission_control/recovery_mfa/ip', limit: 10, period: 1.minute) do |req|
    req.ip if req.path.start_with?('/api/v1/admin/mission_control_recovery') && req.post?
  end

  ### Track Requests (opcional - útil para métricas) ###
  # Pode ser usado para monitoramento futuro
  track('requests/ip', limit: 1000, period: 1.hour) do |req|
    req.ip unless req.path.start_with?('/assets')
  end
end

### Logging e Notificações ###

# Log quando requests são throttled
ActiveSupport::Notifications.subscribe('throttle.rack_attack') do |name, start, finish, request_id, payload|
  req = payload[:request]
  Rails.logger.warn(
    "[Rack::Attack][Throttled] " \
    "IP: #{req.ip} | " \
    "Path: #{req.path} | " \
    "Matched: #{req.env['rack.attack.matched']} | " \
    "Match Type: #{req.env['rack.attack.match_type']}"
  )
end

# Log quando requests são bloqueados
ActiveSupport::Notifications.subscribe('blocklist.rack_attack') do |name, start, finish, request_id, payload|
  req = payload[:request]
  Rails.logger.error(
    "[Rack::Attack][Blocked] " \
    "IP: #{req.ip} | " \
    "Path: #{req.path} | " \
    "Reason: Blocklisted IP"
  )
end

# Log tracking events (opcional)
ActiveSupport::Notifications.subscribe('track.rack_attack') do |name, start, finish, request_id, payload|
  req = payload[:request]
  Rails.logger.info(
    "[Rack::Attack][Track] " \
    "IP: #{req.ip} | " \
    "Path: #{req.path}"
  )
end

# Log quando safelist é aplicada (debug)
if Rails.env.development?
  ActiveSupport::Notifications.subscribe('safelist.rack_attack') do |name, start, finish, request_id, payload|
    req = payload[:request]
    Rails.logger.debug(
      "[Rack::Attack][Safelist] " \
      "IP: #{req.ip} | " \
      "Path: #{req.path}"
    )
  end
end
