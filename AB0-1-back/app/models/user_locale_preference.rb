# frozen_string_literal: true

class UserLocalePreference < ApplicationRecord
  LOCALES = %w[pt-BR en es pt-PT zh-CN].freeze
  belongs_to :user
  validates :email_locale, inclusion: { in: LOCALES }

  def self.email_locale_for(user)
    return 'pt-BR' unless ENV['LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED'] == 'true' && user&.id

    find_by(user_id: user.id)&.email_locale || 'pt-BR'
  end
end
