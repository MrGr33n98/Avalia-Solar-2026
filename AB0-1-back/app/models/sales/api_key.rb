require 'digest'

module Sales
  class ApiKey < ApplicationRecord
    self.table_name = 'sales_api_keys'

    # Escopos aceitos. Cada tool do MCP exige o escopo do seu nível de acesso.
    SCOPES = %w[mcp:read mcp:company mcp:admin].freeze
    ADMIN_ONLY_SCOPES = %w[mcp:admin].freeze
    ACCESS_SCOPE = { company: 'mcp:company', admin: 'mcp:admin' }.freeze
    DEFAULT_TTL = 90.days
    MAX_TTL = 365.days

    class InvalidScopes < StandardError; end

    belongs_to :user
    belongs_to :company, optional: true

    scope :active, lambda {
      where(revoked_at: nil).where('sales_api_keys.expires_at IS NULL OR sales_api_keys.expires_at > ?', Time.current)
    }

    def self.allowed_scopes_for(user)
      user&.admin? ? SCOPES : SCOPES - ADMIN_ONLY_SCOPES
    end

    def self.issue!(user:, name:, scopes: [], company: nil, expires_in: DEFAULT_TTL)
      requested = Array(scopes).map(&:to_s).reject(&:blank?).uniq
      requested = %w[mcp:read] if requested.empty?
      invalid = requested - allowed_scopes_for(user)
      raise InvalidScopes, "Escopos não permitidos: #{invalid.join(', ')}" if invalid.any?

      ttl = expires_in.to_i.clamp(1.day.to_i, MAX_TTL.to_i)
      raw = "as_#{SecureRandom.hex(24)}"
      key = create!(user: user, company: company, name: name, key_prefix: raw.first(10),
                    key_digest: Digest::SHA256.hexdigest(raw), scopes: requested,
                    expires_at: Time.current + ttl)
      [key, raw]
    end

    def self.authenticate(raw)
      active.find_by(key_digest: Digest::SHA256.hexdigest(raw.to_s))
    end

    def scope?(name)
      Array(scopes).map(&:to_s).include?(name.to_s)
    end

    # Uma chave nunca vale mais que o próprio usuário: o escopo é conferido junto
    # com a autorização normal da tool.
    def allows_access?(access)
      return true if access == :public

      required = ACCESS_SCOPE[access]
      required.present? && scope?(required)
    end
  end
end
