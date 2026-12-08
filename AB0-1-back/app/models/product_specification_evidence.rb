require 'digest'
require 'uri'

class ProductSpecificationEvidence < ApplicationRecord
  STATUSES = %w[source_reported verified conflicted revoked].freeze
  CONDITIONS = %w[stc nmot noct manufacturer_dimensions manufacturer_warranty nameplate].freeze

  belongs_to :product_specification

  validates :source_url, :source_locator, :document_revision, :rights_reference, :raw_value,
            :value_fingerprint, :measurement_condition, :observed_at, presence: true
  validates :verification_status, inclusion: { in: STATUSES }
  validates :measurement_condition, inclusion: { in: CONDITIONS }
  validates :value_fingerprint, format: { with: /\A[a-f0-9]{64}\z/ }
  validates :verified_at, presence: true, if: -> { verification_status == 'verified' }
  validate :safe_source_url

  def self.fingerprint(spec)
    Digest::SHA256.hexdigest([spec.value_type, spec.value_unit, canonical_value(spec.value)].to_json)
  end

  def current_verified?
    verification_status == 'verified' && verified_at.present? && revoked_at.nil? &&
      rights_reference.present? && value_fingerprint == self.class.fingerprint(product_specification)
  end

  def self.canonical_value(value)
    case value
    when Hash
      value.stringify_keys.sort.to_h.transform_values { |entry| canonical_value(entry) }
    when Array
      value.map { |entry| canonical_value(entry) }
    when BigDecimal
      value.to_s('F')
    else
      value
    end
  end
  private_class_method :canonical_value

  private

  def safe_source_url
    uri = URI.parse(source_url.to_s)
    errors.add(:source_url, 'must be a public HTTPS reference') unless uri.is_a?(URI::HTTPS) && uri.host.present? && uri.userinfo.nil? && uri.query.nil? && uri.fragment.nil?
  rescue URI::InvalidURIError
    errors.add(:source_url, 'is invalid')
  end
end
