# frozen_string_literal: true

require 'digest'
require 'json'
require 'net/http'
require 'uri'

module IndexNow
  class Client
    class Error < StandardError; end

    DEFAULT_ENDPOINT = 'https://api.indexnow.org/indexnow'
    MAX_URLS_PER_BATCH = 10_000
    DEDUP_TTL = 10.minutes

    def self.configured?
      ENV['INDEXNOW_ENABLED'] == 'true' && key.present? && host.present?
    end

    def self.key
      ENV['INDEXNOW_KEY'].to_s.strip.presence
    end

    def self.host
      explicit = ENV['INDEXNOW_HOST'].to_s.strip.presence
      return explicit if explicit

      frontend_url = ENV['FRONTEND_URL'].presence || ENV['NEXT_PUBLIC_SITE_URL'].presence
      return nil unless frontend_url

      URI.parse(frontend_url).host
    rescue URI::InvalidURIError
      nil
    end

    def self.endpoint
      ENV.fetch('INDEXNOW_ENDPOINT', DEFAULT_ENDPOINT)
    end

    def self.frontend_base_url
      explicit = ENV['FRONTEND_URL'].presence || ENV['NEXT_PUBLIC_SITE_URL'].presence
      return explicit.chomp('/') if explicit

      current_host = host
      current_host.present? ? "https://#{current_host}" : nil
    end

    def self.submit!(urls)
      return { submitted: 0, skipped: Array(urls).size } unless configured?

      normalized = Array(urls).map { |u| u.to_s.strip }.reject(&:blank?).uniq
      pending = normalized.reject { |url| recently_submitted?(url) }
      return { submitted: 0, skipped: normalized.size } if pending.empty?

      submitted = 0
      pending.each_slice(MAX_URLS_PER_BATCH) do |batch|
        post_batch!(batch)
        batch.each { |url| mark_submitted(url) }
        submitted += batch.size
      end

      { submitted: submitted, skipped: normalized.size - submitted }
    end

    def self.recently_submitted?(url)
      Rails.cache.exist?(cache_key_for(url))
    rescue StandardError
      false
    end

    def self.mark_submitted(url)
      Rails.cache.write(cache_key_for(url), true, expires_in: DEDUP_TTL)
    rescue StandardError
      nil
    end

    def self.cache_key_for(url)
      "indexnow:submitted:#{Digest::SHA256.hexdigest(url)}"
    end

    def self.post_batch!(batch)
      uri = URI.parse(endpoint)
      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = uri.scheme == 'https'
      http.open_timeout = 5
      http.read_timeout = 10

      request = Net::HTTP::Post.new(uri.request_uri, 'Content-Type' => 'application/json; charset=utf-8')
      request.body = {
        host: host,
        key: key,
        keyLocation: "https://#{host}/#{key}.txt",
        urlList: batch
      }.to_json

      response = http.request(request)
      code = response.code.to_i
      return if code.between?(200, 299)

      raise Error, "IndexNow API retornou HTTP #{code}: #{response.body.to_s.slice(0, 200)}"
    rescue Net::OpenTimeout, Net::ReadTimeout, SocketError, IOError, Errno::ECONNREFUSED => e
      raise Error, "Falha de rede ao enviar URLs para IndexNow: #{e.message}"
    end
  end
end
