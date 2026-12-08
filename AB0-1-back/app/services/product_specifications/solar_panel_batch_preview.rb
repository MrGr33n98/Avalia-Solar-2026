require 'digest'
require 'json'

module ProductSpecifications
  # Deterministic dry-run manifest. No DB writes, asset downloads, or publication.
  class SolarPanelBatchPreview
    def self.call(records)
      raise ArgumentError, 'Expected a bounded array' unless records.is_a?(Array) && records.size <= 50_000
      items = records.map do |record|
        begin
          normalized = SolarPanelNormalizer.call(record)
          normalized.merge(fingerprint: Digest::SHA256.hexdigest(JSON.generate(canonical(record))))
        rescue ArgumentError
          { publication_status: 'review_required', issues: ['invalid_record'] }
        end
      end
      groups = items.group_by { |item| item.dig(:identity, :external_id).to_s }
      groups.each do |id, rows|
        next if id.empty? || rows.size < 2
        issue = rows.map { |row| row[:fingerprint] }.uniq.size > 1 ? 'external_id_conflict' : 'duplicate_record'
        rows.each { |row| row[:issues] = (row[:issues] + [issue]).uniq }
      end
      {
        source_manifest_sha256: Digest::SHA256.hexdigest(JSON.generate(canonical(records))),
        total: items.size, ready_to_publish: 0,
        review_required: items.size, items: items
      }
    end

    def self.canonical(value)
      case value
      when Hash
        value.transform_keys(&:to_s).sort.to_h.transform_values { |item| canonical(item) }
      when Array
        value.map { |item| canonical(item) }
      else
        value
      end
    end
    private_class_method :canonical
  end
end
