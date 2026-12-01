# frozen_string_literal: true

class LocalizedContentEntry < ApplicationRecord
  validates :entity_type, inclusion: { in: LocalizedContent::Registry::FIELDS.keys }
  validates :entity_id, numericality: { only_integer: true, greater_than: 0 }
  validates :locale, inclusion: { in: LocalizedContent::Registry::LOCALES }
  validates :source_digest, format: { with: /\A[0-9a-f]{64}\z/ }
  validates :status, inclusion: { in: %w[draft published revoked] }
  validates :provider, presence: true, length: { maximum: 200 }
  validates :reviewed_by, :reviewed_at, presence: true, if: -> { status == 'published' }
  validate :allowed_field_and_text

  def self.ransackable_attributes(_auth_object = nil)
    %w[id entity_type entity_id field locale status provider reviewed_by reviewed_at created_at updated_at]
  end

  def self.ransackable_associations(_auth_object = nil)
    []
  end

  private

  def allowed_field_and_text
    unless LocalizedContent::Registry::FIELDS.fetch(entity_type, []).include?(field)
      errors.add(:field, 'não permitido')
    end
    if LocalizedContent::ArticleBody.field?(entity_type, field)
      errors.add(:translated_text, 'HTML de artigo inválido') unless LocalizedContent::ArticleBody.safe?(translated_text)
      return
    end
    return if LocalizedContent::Registry.safe_plain_text?(translated_text)

    errors.add(:translated_text, 'deve ser texto simples válido e limitado')
  end
end
