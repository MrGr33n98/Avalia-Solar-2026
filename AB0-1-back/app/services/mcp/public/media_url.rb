# frozen_string_literal: true

module Mcp
  module Public
    # O iframe recebe somente origens HTTPS explicitamente autorizadas no CSP.
    class MediaUrl
      TEMPLATE_PATH_REGEX = %r{\A/product-templates/solar-panel/([a-z0-9-]+)\.webp\z}i
      TEMPLATE_PREFIX = '/product-templates/'
      CANONICAL_WEB_ORIGIN = 'https://www.avaliasolar.com.br'

      def self.configured_origins
        ENV['MCP_UI_RESOURCE_DOMAINS'].to_s.split(',').filter_map do |raw|
          value = raw.strip
          value unless value.empty?
        end
      end

      def self.allowed(value)
        return unless value.is_a?(String) && value.bytesize <= 2048

        uri = parse_safe_https_uri(value)
        return unless uri && configured_origins.include?(origin_for(uri))

        value
      end

      def self.official_allowed(value)
        safe = allowed(value)
        return nil unless safe

        path = URI.parse(safe).path.to_s
        path.start_with?(TEMPLATE_PREFIX) ? nil : safe
      rescue URI::InvalidURIError
        nil
      end

      def self.extract_template_key(value)
        return nil unless value.is_a?(String) && value.bytesize <= 2048

        trimmed = value.strip
        return match_template_path(trimmed) if trimmed.start_with?('/')

        uri = parse_safe_https_uri(trimmed)
        return nil unless uri && allowed_template_origin?(origin_for(uri))

        match_template_path(uri.path.to_s)
      end

      def self.diagnose(value)
        return result('missing_in_db') if value.nil? || (value.is_a?(String) && value.strip.empty?)

        template_key = extract_template_key(value)
        return result('illustrative_template', template_key: template_key) if template_key

        uri = valid_string?(value) ? parse_safe_https_uri(value.strip) : nil
        return result('invalid_url') unless uri

        if configured_origins.include?(origin_for(uri))
          result('allowed', allowed_url: value.strip)
        else
          result('blocked_origin')
        end
      end

      def self.parse_safe_https_uri(raw)
        uri = URI.parse(raw)
        return nil unless uri.is_a?(URI::HTTPS) && uri.host.present? && uri.userinfo.nil?

        uri
      rescue URI::InvalidURIError
        nil
      end

      def self.origin_for(uri)
        uri.port == 443 ? "https://#{uri.host}" : "https://#{uri.host}:#{uri.port}"
      end

      def self.allowed_template_origin?(origin)
        origin == CANONICAL_WEB_ORIGIN || configured_origins.include?(origin)
      end

      def self.match_template_path(path)
        match = TEMPLATE_PATH_REGEX.match(path)
        match ? match[1].downcase : nil
      end

      def self.valid_string?(value)
        value.is_a?(String) && value.bytesize <= 2048
      end

      def self.result(status, allowed_url: nil, template_key: nil)
        { status: status, allowed_url: allowed_url, template_key: template_key }
      end

      private_class_method :parse_safe_https_uri, :origin_for, :allowed_template_origin?,
                           :match_template_path, :valid_string?, :result
    end
  end
end
