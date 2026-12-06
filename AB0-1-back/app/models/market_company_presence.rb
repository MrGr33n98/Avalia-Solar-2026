# frozen_string_literal: true

require 'uri'

class MarketCompanyPresence < ApplicationRecord
  belongs_to :company, optional: true
  validates :company_id, uniqueness: { scope: :market_code }, allow_nil: true
  validates :business_name, presence: true, length: { maximum: 120 }, if: -> { company_id.nil? }
  validates :business_slug, presence: true, if: -> { company_id.nil? }
  validates :business_slug, format: { with: /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/ }, length: { maximum: 120 },
            uniqueness: { scope: :market_code }, allow_nil: true
  validate :immutable_identity, on: :update
  before_validation :normalize_native_identity

  def display_name
    company_id.present? ? company&.name : business_name
  end
  validates :market_code, inclusion: { in: %w[US] }
  validates :status, inclusion: { in: %w[draft published suspended] }
  validates :city, presence: true, length: { maximum: 120 }
  validates :evidence_url, presence: true, length: { maximum: 2048 }
  validate :valid_state
  validate :valid_evidence_url

  scope :published_us, -> { where(market_code: 'US', status: 'published') }

  def self.ransackable_attributes(_auth_object = nil)
    %w[id company_id business_name business_slug market_code state_code city status created_at updated_at]
  end

  def self.ransackable_associations(_auth_object = nil)
    []
  end

  private

  def normalize_native_identity
    if company_id.present?
      self.business_name = nil
      self.business_slug = nil
      return
    end

    self.business_name = business_name.to_s.strip
    self.business_slug = business_slug.to_s.strip.presence || business_name.parameterize
  end

  def immutable_identity
    if will_save_change_to_company_id? || will_save_change_to_business_slug?
      errors.add(:base, 'Commercial identity cannot be reassigned after creation')
    end
  end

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
