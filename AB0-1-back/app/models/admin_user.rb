class AdminUser < ApplicationRecord
  BILLING_ROLES = %w[support finance super_admin].freeze

  # Include default devise modules. Others available are:
  # :confirmable, :lockable, :timeoutable, :trackable and :omniauthable
  otp_secret_key = begin
    raw_key = ENV['OTP_SECRET_KEY'].presence
    raw_key ||= Rails.application.credentials[:otp_secret_key]
    raw_key ||= Rails.application.secret_key_base

    key_len = ActiveSupport::MessageEncryptor.key_len
    raw_key.bytesize == key_len ? raw_key : ActiveSupport::KeyGenerator.new(raw_key).generate_key('otp_secret', key_len)
  end

  devise :database_authenticatable,
         :recoverable, :rememberable, :validatable,
         :two_factor_authenticatable,
         otp_secret_encryption_key: otp_secret_key

  # Notifications association
  has_many :notifications, as: :recipient, dependent: :destroy, class_name: 'Noticed::Notification'

  has_one_attached :avatar_photo

  # Validations
  validates :billing_role, inclusion: { in: BILLING_ROLES }, allow_nil: true

  def display_name
    name.presence || email.to_s.split('@').first.presence || 'Admin'
  end

  def self.ransackable_attributes(_auth_object = nil)
    %w[id email name created_at]
  end

  # Two-Factor Authentication
  # Os digests dos códigos de recuperação ficam na coluna existente `two_factor_recovery_codes`.
  serialize :two_factor_recovery_codes, type: Array, coder: YAML

  def otp_backup_codes
    two_factor_recovery_codes.to_a
  end

  # Generate backup codes when enabling 2FA
  def generate_otp_backup_codes!
    codes = Array.new(10) { SecureRandom.hex(4) }
    self.two_factor_recovery_codes = codes.map { |code| BCrypt::Password.create(code).to_s }
    codes # Return plain codes to show to user
  end

  # Validate backup code
  def validate_and_consume_otp_backup_code!(code)
    otp_backup_codes.to_a.each_with_index do |backup_code_digest, index|
      next unless BCrypt::Password.new(backup_code_digest).is_password?(code.to_s)

      codes = otp_backup_codes.to_a.dup
      codes.delete_at(index)
      self.two_factor_recovery_codes = codes
      save!
      return true
    end
    false
  end

  # Check if 2FA is enabled
  def otp_enabled?
    respond_to?(:two_factor_enabled?) && two_factor_enabled?
  end

  # Billing Authorization methods
  def billing_support?
    BILLING_ROLES.include?(billing_role)
  end

  def billing_finance?
    %w[finance super_admin].include?(billing_role) && otp_enabled?
  end

  def billing_super_admin?
    (billing_role == 'super_admin') && otp_enabled?
  end

  # Provisioning URI for QR code
  def otp_provisioning_uri(email, issuer: 'Avalia Solar Admin')
    return nil unless otp_secret.present?

    ROTP::TOTP.new(otp_secret, issuer: issuer).provisioning_uri(email)
  end

  validate :avatar_photo_type, if: -> { avatar_photo.attached? }
  validate :avatar_photo_size, if: -> { avatar_photo.attached? }

  private

  def avatar_photo_type
    allowed = %w[image/jpeg image/png image/webp]
    errors.add(:avatar_photo, 'deve ser JPG, PNG ou WebP') unless avatar_photo.blob.content_type.in?(allowed)
  end

  def avatar_photo_size
    max_size = 2.megabytes
    errors.add(:avatar_photo, 'deve ter no máximo 2MB') if avatar_photo.blob.byte_size > max_size
  end
end
