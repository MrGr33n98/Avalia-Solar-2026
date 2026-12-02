# frozen_string_literal: true

require 'uri'

class MarketCompanyPresence < ApplicationRecord
  belongs_to :company
  validates :company_id, uniqueness: { scope: :market_code }
  validates :market_code, inclusion: { in: %w[US] }
  validates :status, inclusion: { in: %w[draft published suspended] }
  validates :city, presence: true, length: { maximum: 120 }
  validates :evidence_url, presence: true, length: { maximum: 2048 }
  validate :valid_state
  validate :valid_evidence_url

  scope :published_us, -> { where(market_code: 'US', status: 'published') }

  def self.ransackable_attributes(_auth_object = nil)
    %w[id company_id market_code state_code city status created_at updated_at]
  end

  def self.ransackable_associations(_auth_object = nil)
    []
  end

  private

  def valid_state
    errors.add(:state_code, 'must be an ISO US subdivision') unless
      state_code&.start_with?('US-') && Markets::UsDirectory.state_code(state_code)
  end

  def valid_evidence_url
    uri = URI.parse(evidence_url.to_s)
    errors.add(:evidence_url, 'must be a public HTTPS source') unless uri.is_a?(URI::HTTPS) && uri.host.present? && uri.userinfo.nil?
  rescue URI::InvalidURIError
    errors.add(:evidence_url, 'is invalid')
  end
end
