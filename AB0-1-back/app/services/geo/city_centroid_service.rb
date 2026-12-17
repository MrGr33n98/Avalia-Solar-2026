# frozen_string_literal: true

module Geo
  # Carrega o arquivo city_centroids.json e fornece coordenadas aproximadas (centroide)
  # das principais cidades brasileiras para uso como fallback de geocoding.
  class CityCentroidService
    DATA_PATH = Rails.root.join('config', 'data', 'city_centroids.json')

    class << self
      def data_path
        if defined?(Rails) && Rails.root.present?
          Rails.root.join('config', 'data', 'city_centroids.json')
        else
          File.expand_path('../../../config/data/city_centroids.json', __dir__)
        end
      end

      # Retorna { lat: Float, lng: Float } ou nil
      # @param state [String] sigla do estado (ex: "MT")
      # @param city [String] nome da cidade (ex: "Cuiabá")
      def coordinates_for(state:, city:)
        return nil if state.blank? || city.blank?

        state_key = state.to_s.strip.upcase
        city_data = data.dig(state_key, normalize_city(city))
        return nil unless city_data

        { lat: city_data['lat'].to_f, lng: city_data['lng'].to_f }
      end

      # Resolve { state:, city:, distance_km: } para o centroide mais próximo
      # sem dependência de rede externa (ex.: contexto de recomendações via GPS).
      def nearest_location(lat:, lng:, max_distance_km: 120.0)
        lat_f = Float(lat, exception: false)
        lng_f = Float(lng, exception: false)
        return nil unless lat_f&.finite? && lng_f&.finite?
        return nil unless lat_f.between?(-90.0, 90.0) && lng_f.between?(-180.0, 180.0)

        best = nil
        raw_entries.each do |entry|
          dist = Geo::HaversineCalculator.distance_km(lat_f, lng_f, entry[:lat], entry[:lng])
          next if dist.nil? || dist > max_distance_km.to_f
          next if best && dist >= best[:distance_km]

          best = { state: entry[:state], city: entry[:city], distance_km: dist }
        end
        best
      end

      private

      def data
        @data = load_data if @data.blank?
        @data || {}
      end

      def raw_entries
        @raw_entries = load_raw_entries if @raw_entries.blank?
        @raw_entries || []
      end

      def load_raw_entries
        target_path = data_path
        return [] unless File.exist?(target_path)

        raw = JSON.parse(File.read(target_path))
        entries = []
        raw.each do |state_code, cities|
          cities.each do |city_name, coords|
            entries << {
              state: state_code.to_s.strip.upcase,
              city: city_name.to_s.strip,
              lat: coords['lat'].to_f,
              lng: coords['lng'].to_f
            }
          end
        end
        entries
      rescue JSON::ParserError => e
        Rails.logger.error "[Geo::CityCentroidService] Erro ao carregar city_centroids.json: #{e.message}"
        []
      end

      def load_data
        target_path = data_path
        return {} unless File.exist?(target_path)

        raw = JSON.parse(File.read(target_path))
        # Normaliza as chaves de cidades para busca insensível a acentos
        raw.transform_values do |cities|
          cities.each_with_object({}) do |(city_name, coords), acc|
            acc[normalize_city(city_name)] = coords
          end
        end
      rescue JSON::ParserError => e
        Rails.logger.error "[Geo::CityCentroidService] Erro ao carregar city_centroids.json: #{e.message}"
        {}
      end

      def normalize_city(name)
        ActiveSupport::Inflector.transliterate(name.to_s.strip).downcase
      end
    end
  end
end
