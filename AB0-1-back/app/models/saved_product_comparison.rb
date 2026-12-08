require 'digest'

class SavedProductComparison < ApplicationRecord
  belongs_to :user
  validates :fingerprint, presence: true, format: { with: /\A[a-f0-9]{64}\z/ }
  validate :valid_product_ids

  def self.parse_ids(raw)
    return unless raw.is_a?(Array) && raw.size.between?(2, 4)
    return unless raw.all? { |id| id.is_a?(Integer) || (id.is_a?(String) && /\A[0-9]{1,16}\z/.match?(id)) }

    ids = raw.map(&:to_i)
    ids if ids.all? { |id| id.positive? && id <= 9_007_199_254_740_991 } && ids.uniq.size == ids.size
  end

  def self.fingerprint_for(ids)
    Digest::SHA256.hexdigest(ids.join(','))
  end

  private

  def valid_product_ids
    ids = self.class.parse_ids(product_ids)
    errors.add(:product_ids, 'invalid ordered product selection') unless ids && ids == product_ids
    errors.add(:fingerprint, 'does not match selection') if ids && fingerprint != self.class.fingerprint_for(ids)
  end
end
