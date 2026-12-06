# frozen_string_literal: true

module Mcp
  module Public
    # Identidade pública única da empresa para todos os payloads MCP (logo, nome e selo).
    # Fonte única de `safe_logo_url`: antes a regra estava copiada em três serviços.
    module CompanyIdentity
      PROFILE_ORIGIN = 'https://www.avaliasolar.com.br'

      module_function

      # Só URLs HTTPS: o host MCP bloqueia imagens fora de HTTPS e o widget cai nas iniciais.
      def safe_logo_url(company)
        url = company.logo_url.to_s.strip
        url.start_with?('https://') ? url : nil
      rescue StandardError
        nil
      end

      # Versão da imagem para furar cache do host quando a empresa troca a logo.
      # Usa o checksum do blob já carregado por `logo_url`; nil quando não há logo.
      def image_version(company)
        return nil unless company.respond_to?(:logo) && company.logo.attached?

        company.logo.blob&.checksum.to_s.first(32).presence
      rescue StandardError
        nil
      end

      def verification_state(company)
        company.verified? ? 'platform_verified' : 'unverified'
      end

      def profile_url(company)
        "#{PROFILE_ORIGIN}/companies/#{company.slug}"
      end

      # Formato do SDK v2 (CompanyIdentitySchema em packages/mcp-ui/src/sdk/contracts.ts).
      def build(company)
        {
          company_id: company.id,
          name: company.name.to_s.first(160),
          slug: company.slug,
          logo_url: safe_logo_url(company),
          image_version: image_version(company),
          profile_url: profile_url(company),
          verification_state: verification_state(company)
        }
      end
    end
  end
end
