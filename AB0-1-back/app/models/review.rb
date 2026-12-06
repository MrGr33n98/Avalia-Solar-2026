class Review < ApplicationRecord
  include ReviewCallbacks

  belongs_to :reviewable, polymorphic: true, optional: true
  belongs_to :company, counter_cache: true, optional: true
  belongs_to :user, optional: true
  belongs_to :review_form, optional: true
  belongs_to :category, optional: true
  has_many :review_decision_logs, dependent: :destroy
  has_many :review_audit_events, dependent: :destroy
  has_many :review_criterion_scores, dependent: :destroy
  accepts_nested_attributes_for :review_criterion_scores, allow_destroy: true

  has_many :review_votes, dependent: :destroy
  has_many :review_media, class_name: 'ReviewMedia', dependent: :destroy
  has_many_attached :photos

  MAX_FEATURED_PER_COMPANY = 5
  REVIEWER_DASHBOARD_STATUSES = %w[approved pending in_analysis rejected archived].freeze

  enum status: { pending: 0, approved: 1, rejected: 2, in_analysis: 3, flagged: 4, contested: 5, archived: 6 }
  enum project_type: { residential: 0, commercial: 1, industrial: 2, rural: 3 }
  enum installation_status: { completed: 0, in_progress: 1, waiting: 2 }
  enum capture_flow_source: {
    profile: 'profile',
    lead: 'lead',
    chat: 'chat',
    custom_review_form: 'custom_review_form',
    qr_code_form: 'qr_code_form',
    whatsapp_voice: 'whatsapp_voice'
  }
  enum verification_status: {
    unverified: 'unverified',
    pending: 'pending',
    in_review: 'in_review',
    manually_verified: 'manually_verified',
    rejected: 'rejected'
  }, _prefix: :verification

  # Columns: headline (string), pros (jsonb), cons (jsonb), buyer_tip (text), project_context (jsonb)
  # category_id (fk), is_legacy (boolean), granular_scores_snapshot (jsonb)

  store_accessor :metadata, :cta_clicks, :read_count, :last_aggregated_at, :backfill_method, :backfill_at, :would_recommend, :recommendation_reason, :overall_rating_input

  # Scopes
  scope :approved_only, -> { where(status: statuses[:approved]) }
  scope :for_reviewer_dashboard, -> {
    where(status: REVIEWER_DASHBOARD_STATUSES.map { |status| statuses.fetch(status) })
  }
  scope :published, -> { approved_only }
  scope :featured_only, -> { where(featured: true) }
  scope :for_company, ->(company_id) { where(company_id: company_id) if company_id.present? }
  scope :for_category, ->(category_id) { where(category_id: category_id) if category_id.present? }
  scope :global, -> { where(category_id: nil) }
  scope :categorized, -> { where.not(category_id: nil) }
  scope :for_social_proof, -> { approved_only.featured_only.order(display_order: :asc, created_at: :desc) }

  # Callbacks
  before_validation :set_default_reviewable, prepend: true
  before_validation :capture_initial_manual_rating, prepend: true
  before_save :persist_granular_scores_snapshot
  before_save :sync_approved_at_timestamp
  include IndexNowNotifiable

  after_commit :track_analytics_event, on: :create
  after_commit :notify_slack, on: :create
  after_commit :invalidate_social_proof_cache
  after_commit :invalidate_creator_profile_cache
  after_commit :enqueue_aggregation, on: %i[create update], if: :should_recalculate_aggregates?
  after_update_commit :notify_user_of_reply, if: :should_notify_reply_change?
  after_commit :create_notification_for_company, on: :create
  after_commit :broadcast_review_published, on: %i[create update], if: :approved_and_status_changed?
  after_commit :enqueue_gamification_reevaluation, on: %i[create update destroy], if: :affects_gamification?

  # Validations
  validates :rating, presence: true, inclusion: { in: 1..5 }
  validates :comment, length: { maximum: 500 }
  validates :category_id, presence: true, unless: -> { is_legacy? || headline.present? || pros.present? || cons.present? || buyer_tip.present? }
  validates :headline, length: { maximum: 120 }, allow_blank: true
  validates :capture_flow_source, presence: true
  validates :nps_score, inclusion: { in: 0..10 }, allow_nil: true
  validates :sentiment, inclusion: { in: %w[positive neutral negative unknown] }

  validate :require_comment_or_criteria
  validate :prevent_self_review
  validate :validate_uniqueness_v2
  validate :validate_featured_requires_paid_plan
  validate :validate_featured_limit_per_company
  validate :validate_featured_requires_approved_status

  def pros
    normalize_editorial_list(super)
  end

  def cons
    normalize_editorial_list(super)
  end

  def self.ransackable_attributes(_auth_object = nil)
    %w[comment created_at display_order featured id company_id category_id rating status updated_at user_id verified
       headline capture_flow_source review_form_id verification_status]
  end

  def self.ransackable_associations(_auth_object = nil)
    %w[company user category review_form]
  end

  def self.social_proof_cache_key(company_id, limit: nil)
    suffix = limit.present? ? "limit/#{limit}" : '*'
    "social_proof/company/#{company_id}/#{suffix}"
  end

  def self.invalidate_social_proof_cache_for_company(company_id)
    return if company_id.blank?

    Rails.cache.delete_matched(social_proof_cache_key(company_id))
  rescue StandardError => e
    Rails.logger.warn("[Review] failed to invalidate social proof cache for company=#{company_id}: #{e.message}")
  end

  def reviewer_user
    user
  end


  def reviewer_consented_to_full_name?
    reviewer_user&.display_full_name_consent? && reviewer_user.lgpd_name_consent?
  end

  def anonymized_reviewer_name
    name_source = reviewer_user&.name || metadata&.[]('reviewer_name')
    if name_source.blank? || metadata&.[]('display_name_mode') == 'anonymous'
      'Anônimo'
    elsif reviewer_consented_to_full_name? || ActiveModel::Type::Boolean.new.cast(metadata&.[]('lgpd_consent'))
      name_source
    else
      # Format: "F. L." (first initial, last initial)
      parts = name_source.split
      return 'Anônimo' if parts.empty?

      first_initial = parts.first[0]
      last_initial = parts.last[0]
      "#{first_initial}. #{last_initial}."
    end
  end

  def display_reviewer_name
    anonymized_reviewer_name
  end

  def public_reviewer_name
    return 'Cliente Verificado' if metadata&.[]('display_name_mode') == 'anonymous'

    raw_name = (user&.name.presence || metadata&.[]('reviewer_name')).to_s.strip
    return 'Cliente' if raw_name.blank?
    return raw_name if user_consented_to_full_name? || ActiveModel::Type::Boolean.new.cast(metadata&.[]('lgpd_consent'))

    anonymize_name(raw_name)
  end

  def nps_category
    return nil if nps_score.nil?

    case nps_score
    when 9..10 then :promoter
    when 7..8  then :passive
    else :detractor
    end
  end

  def reply_active?
    reply.present? && reply_deleted_at.blank?
  end

  def active_reply
    reply_active? ? reply : nil
  end

  def active_replied_at
    reply_active? ? replied_at : nil
  end

  private

  def normalize_editorial_list(value)
    items = case value
            when Array
              value
            when String
              stripped = value.strip
              if stripped.blank? || stripped == '[]'
                []
              else
                begin
                  parsed = JSON.parse(stripped)
                  parsed.is_a?(Array) ? parsed : [stripped]
                rescue JSON::ParserError
                  [stripped]
                end
              end
            when nil
              []
            else
              Array(value)
            end

    items.map { |item| item.to_s.strip }
         .reject(&:blank?)
         .reject { |item| %w[[] {} null nil].include?(item.downcase) }
  end

  def set_default_reviewable
    if company_id.present?
      self.reviewable_type ||= 'Company'
      self.reviewable_id ||= company_id
    elsif reviewable_type == 'Company' && reviewable_id.present?
      self.company_id ||= reviewable_id
    end
  end

  def capture_initial_manual_rating
    return if rating.blank?
    return if metadata&.[]('overall_rating_input').present?

    self.metadata = (metadata || {}).merge('overall_rating_input' => rating.to_f)
  end

  def require_comment_or_criteria
    return if comment.present? || review_criterion_scores.present? || form_answers.present?

    errors.add(:base, 'Review must have either a comment or criteria scores')
  end

  def prevent_self_review
    return if reviewer_user.nil? || company.nil?

    return if company.respond_to?(:user_id) && company.respond_to?(:user_id) && (reviewer_user.id != company.user_id)
    return if company.respond_to?(:owner_id) && company.respond_to?(:owner_id) && (reviewer_user.id != company.owner_id)
    # se não houver user_id na company, vamos usar owner_of? do User que checa members
    return unless reviewer_user.owner_of?(company)

    errors.add(:base, 'Companies cannot review themselves')
  end

  def persist_granular_scores_snapshot
    # Snapshot imutável para performance de leitura e histórico.
    # Persiste sempre que houver critérios associados (mesmo em rascunho/pendente)
    # para garantir que o front-end sempre tenha dados para renderizar.
    return if review_criterion_scores.empty? && granular_scores_snapshot.blank?

    # Se a review já tem critérios (via nested attributes ou DB), geramos o snapshot
    scores_to_snapshot = review_criterion_scores.any? ? review_criterion_scores : []

    return if scores_to_snapshot.empty?

    self.granular_scores_snapshot = scores_to_snapshot.map do |s|
      {
        title: s.title_snapshot || s.rating_criterion&.title,
        score: s.score.to_f,
        weight: s.weight_snapshot || s.rating_criterion&.weight
      }
    end
  end

  def invalidate_social_proof_cache
    ids = [company_id, company_id_before_last_save].compact.uniq
    ids.each { |id| self.class.invalidate_social_proof_cache_for_company(id) }
  end

  def invalidate_creator_profile_cache
    Creator::PublicProfileService.invalidate_for_user(user)
  end

  def should_recalculate_aggregates?
    saved_change_to_status? || (approved? && (saved_change_to_rating? || previously_new_record?))
  end

  def enqueue_aggregation
    Reviews::AggregationJob.perform_later(id)
  rescue StandardError => e
    Rails.logger.error("[Review] Failed to enqueue aggregation for review=#{id}: #{e.message}")
  end

  def validate_uniqueness_v2
    return if company_id.blank? || user_id.blank? || user&.email.blank?

    # Regra Final: [user_id OR email, company_id, category_id]
    # Protege contra duplicidade mesmo se o usuário criar uma nova conta com o mesmo e-mail.
    existing = self.class.joins(:user)
                   .where(company_id: company_id, category_id: category_id)
                   .where('reviews.user_id = ? OR users.email = ?', user_id, user.email)

    existing = existing.where.not(id: id) if persisted?

    return unless existing.exists?

    category_name = category&.name || 'esta categoria'
    msg = if category_id.present?
            "Você já avaliou esta empresa na categoria #{category_name}."
          else
            'Você já possui uma avaliação global para esta empresa.'
          end

    errors.add(:base, "#{msg} Cada usuário (ou e-mail) pode enviar apenas uma avaliação por categoria.")
  end

  def validate_featured_requires_paid_plan
    return unless featured?
    return if company&.can_use_social_proof?

    errors.add(:featured, 'is only available for companies with eligible paid plans')
  end

  def validate_featured_limit_per_company
    return unless featured?
    return if company_id.blank?

    featured_count = self.class.where(company_id: company_id, featured: true).where.not(id: id).count
    return if featured_count < MAX_FEATURED_PER_COMPANY

    errors.add(:featured, "limit reached (max #{MAX_FEATURED_PER_COMPANY})")
  end

  def validate_featured_requires_approved_status
    return unless featured?
    return if approved?

    errors.add(:featured, 'requires approved status')
  end

  def user_consented_to_full_name?
    return false unless user

    consent_fields = %i[
      public_name_consent
      display_full_name_consent
      review_name_consent
      lgpd_name_consent
      show_full_name
    ]

    consent_fields.any? do |field|
      user.respond_to?(field) && ActiveModel::Type::Boolean.new.cast(user.public_send(field))
    end
  end

  def anonymize_name(value)
    parts = value.split(/\s+/).reject(&:blank?)
    return value if parts.empty?
    return "#{parts.first[0].upcase}." if parts.length == 1

    "#{parts.first} #{parts.last[0].upcase}."
  end

  def track_analytics_event
    # Enqueue async job instead of synchronous call
    Analytics::TrackEventJob.perform_later(
      company_id: company_id,
      event_type: 'review_created',
      metadata: {
        source: 'review',
        rating: rating.to_f
      },
      user_id: nil,
      tracked_at: created_at
    )
  rescue StandardError => e
    Rails.logger.warn("[Analytics] Failed to enqueue review tracking: #{e.message}")
  end

  def notify_slack
    SlackNotificationService.notify_review(self)
  end

  def notify_user_of_reply
    return unless user.present?
    return unless company.present?

    Notification.create!(
      user: user,
      notification_type: 'reply_received',
      title: 'Empresa respondeu sua avaliação',
      body: "#{company.name} respondeu sua avaliação",
      notifiable: self,
      delivery_channels: %w[in_app email]
    )

    ReviewMailer.new_reply(self).deliver_later
  rescue StandardError => e
    Rails.logger.error("[Review] Failed to notify reply: #{e.message}")
  end

  def should_notify_reply_change?
    saved_change_to_reply? && reply_active?
  end

  def create_notification_for_company
    return unless company.present?

    company.users.where(role: %w[company company_user]).find_each do |company_user|
      Notification.create!(
        user: company_user,
        notification_type: 'new_review',
        title: 'Nova avaliação recebida',
        body: "#{rating} estrelas - #{headline.presence || comment.to_s.truncate(50)}",
        notifiable: self,
        delivery_channels: ['in_app']
      )
    end
  rescue StandardError => e
    Rails.logger.error("[Review] Failed to create notification: #{e.message}")
  end

  def approved_and_status_changed?
    return false unless approved?

    saved_change_to_status? || previously_new_record?
  end

  def broadcast_review_published
    ActiveSupport::Notifications.instrument('review.published', review_id: id)
  end

  def sync_approved_at_timestamp
    self.approved_at ||= Time.current if approved? && (status_changed? || approved_at.nil?)
  end

  def affects_gamification?
    user_id.present? && (saved_change_to_status? || destroyed?)
  end

  def enqueue_gamification_reevaluation
    Gamification::ReevaluateUserJob.perform_later(user_id, 'review_status_changed')
  end

  def should_notify_index_now?
    company&.slug.present? && (approved? || saved_change_to_status? || destroyed?)
  end

  def index_now_urls
    base = IndexNow::Client.frontend_base_url
    return [] if base.blank? || company&.slug.blank?

    ["#{base}/companies/#{company.slug}"]
  end
end
