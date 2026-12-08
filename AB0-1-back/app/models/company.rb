require 'securerandom'
require 'uri'

class Company < ApplicationRecord
  include SeoStandardizable
  include PgSearch::Model
  include QueryCacheable # TASK-016: Query Caching
  include Moderation

  has_many :company_category_capabilities, dependent: :destroy

  # OpenSearch Integration (Searchkick)
  searchkick word_start: %i[name city city_normalized state description category_names],
             callbacks: :async,
             synonyms: [
               ['painel', 'modulo', 'placa', 'placa solar', 'painel solar'],
               ['inversor', 'microinversor', 'conversor'],
               ['energia solar', 'fotovoltaica', 'energia fotovoltaica', 'geracao distribuida', 'gd'],
               ['instalacao', 'integracao', 'montagem']
             ]

GEOCODING_STATUSES = %w[pending success failed city_fallback].freeze

include IndexNowNotifiable

after_commit :expire_local_pages_cache, on: %i[create update destroy]

def should_notify_index_now?
  slug.present? && (status == 'active' || saved_change_to_status? || destroyed?)
end

def index_now_urls
  base = IndexNow::Client.frontend_base_url
  return [] if base.blank? || slug.blank?

  ["#{base}/companies/#{slug}"]
end

def expire_local_pages_cache
  begin
    relevant_fields = %w[state city status active slug verified deleted_at]
    has_relevant_changes = previous_changes.keys.any? { |k| relevant_fields.include?(k) } || destroyed?

    return unless has_relevant_changes

    %w[energia-solar].each do |vertical|
      Rails.cache.delete("local_solar_pages/#{vertical}/#{state}/#{city}/sidebar_v1") if state.present? && city.present?
      Rails.cache.delete("local_solar_pages/#{vertical}/#{state}/all/sidebar_v1") if state.present?

      if previous_changes[:state] || previous_changes[:city]
        old_state = previous_changes[:state]&.first || state
        old_city = previous_changes[:city]&.first || city
        Rails.cache.delete("local_solar_pages/#{vertical}/#{old_state}/#{old_city}/sidebar_v1") if old_state.present? && old_city.present?
        Rails.cache.delete("local_solar_pages/#{vertical}/#{old_state}/all/sidebar_v1") if old_state.present?
      end
    end
  rescue StandardError => e
    Rails.logger.error("[Company Cache Invalidation] Failed to expire local pages cache: #{e.message}")
  end
end

  def search_data
    data = {
      name: name,
      slug: slug,
      description: description,
      short_description: short_description,
      city: city,
      city_normalized: normalize_search_value(city),
      state: state,
      rating_avg: rating_avg.to_f,
      reviews_count: rating_count.to_i,
      verified: verified,
      featured: featured,
      sponsored: sponsored,
      category_ids: categories.pluck(:id),
      category_names: categories.pluck(:name),
      coverage_states: coverage_state_list,
      coverage_cities: coverage_city_list,
      coverage_cities_normalized: coverage_city_list.map { |value| normalize_search_value(value) },
      geocoding_status: geocoding_status,
      active: active_status?,
      created_at: created_at
    }

    # Adiciona geo_point para OpenSearch somente quando lat/lng disponíveis
    data[:location] = { lat: latitude.to_f, lon: longitude.to_f } if latitude.present? && longitude.present?

    data
  end

  def should_index?
    active_status?
  end

  def normalize_search_value(value)
    I18n.transliterate(value.to_s)
        .downcase
        .gsub(/[^a-z0-9]+/, ' ')
        .squeeze(' ')
        .strip
  end

  # Agenda geocodificação assíncrona quando cidade/estado muda e GEO está habilitado
  after_save :schedule_geocoding_if_needed

  def schedule_geocoding_if_needed
    return unless ENV['SEARCH_GEO_ENABLED'] == 'true'
    return unless saved_change_to_city? || saved_change_to_state?
    return if geocoding_status == 'success' && latitude.present?

    GeocodeCompanyJob.perform_later(id)
  rescue StandardError => e
    Rails.logger.error "[Company] Erro ao enfileirar GeocodeCompanyJob para empresa #{id}: #{e.message}"
  end

  has_paper_trail # Enable rollback capabilities

  # Brand-page review collection is opt-in and independent of commercial WhatsApp.
  # Provision once after commit; the public resolver always fails closed on errors.
  after_commit :provision_brand_page_review_invite, on: %i[create update],
               if: :voice_review_cta_just_enabled?

  def voice_review_cta_just_enabled?
    saved_change_to_voice_review_cta_enabled? && voice_review_cta_enabled?
  end

  def provision_brand_page_review_invite
    ReviewCollection::BrandPageInviteProvisioner.call(company: self)
  rescue StandardError => e
    Rails.logger.error("[ReviewCollection] provision failed company=#{id} error=#{e.class}: #{e.message}")
  end

  ALLOWED_LOGO_CONTENT_TYPES = %w[image/png image/jpeg image/jpg image/svg+xml image/webp].freeze
  ALLOWED_BANNER_CONTENT_TYPES = %w[image/png image/jpeg image/jpg image/svg+xml image/webp].freeze
  ALLOWED_MEDIA_CONTENT_TYPES = %w[image/png image/jpeg image/jpg image/svg+xml image/webp].freeze
  LOGO_MAX_SIZE = 5.megabytes
  BANNER_MAX_SIZE = 10.megabytes
  MEDIA_MAX_SIZE = 15.megabytes
  SECTOR_QUESTIONS_FREE_LIMIT = 2
  INTENT_TIERS = %w[free pro enterprise].freeze

  enum status: {
    active: 'active',
    inactive: 'inactive',
    pending: 'pending',
    blocked: 'blocked'
  }, _suffix: true

  # Segmento define em qual produto a empresa aparece:
  # installer   → www.avaliasolar.com.br (marketplace B2C)
  # supplier    → app.avaliasolar.com.br (fornecedor de equipamentos)
  # integrator  → app.avaliasolar.com.br (integrador/EPC)
  # distributor → app.avaliasolar.com.br (distribuidor)
  # finance     → app.avaliasolar.com.br (parceiro financeiro)
  SEGMENTS = %w[installer supplier integrator distributor finance mobility].freeze
  validates :segment, inclusion: { in: SEGMENTS }

  scope :installers,   -> { where(segment: 'installer') }
  scope :suppliers,    -> { where(segment: 'supplier') }
  scope :integrators,  -> { where(segment: 'integrator') }
  scope :distributors, -> { where(segment: 'distributor') }
  scope :finances,     -> { where(segment: 'finance') }
  scope :mobility,     -> { where(segment: 'mobility') }
  scope :app_segment,  -> { where.not(segment: 'installer') }

  # =========================
  # Attachments
  # =========================
  has_one_attached :banner
  has_one_attached :logo
  has_one_attached :verified_badge # TASK: Trust Widget Badge
  has_many_attached :media_assets

  validate :verified_badge_validation

  # =========================
  # Associations
  # =========================
has_and_belongs_to_many :categories, join_table: :categories_companies,
                                     after_add: [:update_category_metrics, :expire_local_pages_cache_from_category],
                                     after_remove: [:update_category_metrics, :expire_local_pages_cache_from_category]
  belongs_to :primary_category, class_name: 'Category', optional: true

def update_category_metrics(category)
  category.update_metrics! if category.respond_to?(:update_metrics!)
end

def expire_local_pages_cache_from_category(category)
  begin
    Rails.cache.delete("local_solar_pages/#{category.seo_url}/#{state}/#{city}/sidebar_v1") if state.present? && city.present?
    Rails.cache.delete("local_solar_pages/#{category.seo_url}/#{state}/all/sidebar_v1") if state.present?
  rescue StandardError => e
    Rails.logger.error("[Company Cache Invalidation] Failed to expire cache for category #{category.seo_url}: #{e.message}")
  end
end


  has_many :reviews, foreign_key: :company_id, dependent: :destroy
  has_many :favorites, as: :favoritable, dependent: :destroy
  has_many :conversations, dependent: :destroy
  has_many :review_aggregates, dependent: :destroy
  has_one :global_review_aggregate, -> { where(category_id: nil) }, class_name: 'ReviewAggregate', inverse_of: :company
  has_many :pending_changes, dependent: :destroy
  # Legacy ownership remains during the catalog migration. New marketplace
  # relationships must use company_products/catalog_products.
  has_many :products, dependent: :nullify
  has_many :company_products, dependent: :destroy
  has_many :catalog_products, through: :company_products, source: :product
  has_many :product_offers, through: :company_products
  has_many :company_services, dependent: :destroy
  has_many :leads, dependent: :destroy
  has_many :lead_wizard_versions, dependent: :destroy, inverse_of: :company
  has_many :lead_distributions, dependent: :destroy
  has_many :marketplace_proposals, dependent: :restrict_with_exception
  has_many :campaigns, dependent: :destroy
  has_many :company_buttons, dependent: :destroy
  accepts_nested_attributes_for :company_buttons, allow_destroy: true
  has_many :financing_options, dependent: :destroy
  accepts_nested_attributes_for :financing_options, allow_destroy: true
  has_many :company_faqs, dependent: :destroy
  has_many :review_forms, dependent: :destroy
  accepts_nested_attributes_for :company_faqs, allow_destroy: true
  has_one :company_financing_profile, dependent: :destroy
  has_many :company_financing_partners, dependent: :destroy
  accepts_nested_attributes_for :company_financing_partners, allow_destroy: true
  has_many :company_financing_offers, dependent: :destroy
  has_many :company_hero_slides, dependent: :destroy
  has_many :banners, dependent: :nullify
  has_many :banner_events, dependent: :nullify
  has_many :banner_subscriptions, dependent: :destroy
  has_many :company_videos, dependent: :destroy
  has_many :company_projects, dependent: :destroy
  has_many :company_materials, dependent: :destroy
  has_many :content_lead_forms, dependent: :destroy
  has_many :content_leads, dependent: :destroy
  has_many :content_lead_exports, dependent: :destroy
  has_many :material_downloads, dependent: :destroy
  has_many :digital_assets, dependent: :destroy
  has_many :content_moderation_decisions, dependent: :destroy
  has_and_belongs_to_many :articles
  belongs_to :plan, optional: true
  has_many :users, dependent: :nullify
  has_many :company_members, dependent: :destroy
  has_many :company_invitations, dependent: :destroy
  accepts_nested_attributes_for :company_members, allow_destroy: true
  has_many :company_badges, dependent: :destroy
  has_many :badges, through: :company_badges
  has_one :company_trust_score, foreign_key: :company_id, dependent: :destroy
  has_one :company_icp_profile, dependent: :destroy
  accepts_nested_attributes_for :company_icp_profile, allow_destroy: true
  has_many :intent_scores, dependent: :destroy
  has_many :buyer_intent_activities, dependent: :destroy
  has_many :outbound_clicks, dependent: :destroy
  has_one :sales_tracking_site, class_name: 'Sales::TrackingSite', dependent: :destroy
  has_one :proposal_setting, class_name: 'CompanyProposalSetting', dependent: :destroy
  has_many :company_access_requests, dependent: :destroy
  has_many :company_webhooks, dependent: :destroy
  has_many :chat_sessions, dependent: :nullify
  has_many :assigned_chat_leads, class_name: 'ChatLead', foreign_key: :assigned_company_id, dependent: :nullify
  has_many :gated_downloads, dependent: :destroy
  has_many :sector_ratings, dependent: :destroy
  has_many :company_sector_questions, dependent: :destroy
  accepts_nested_attributes_for :company_sector_questions, allow_destroy: true
  has_many :members, through: :company_members, source: :user
  has_many :company_service_areas, dependent: :destroy
  has_many :recommendation_placements, dependent: :destroy
  has_many :billing_company_subscriptions, class_name: 'Billing::CompanySubscription', dependent: :destroy

  # =========================
  # Callbacks
  # =========================
  attr_accessor :category_ids_for_metrics_update
  attr_writer :coverage_state_codes, :coverage_city_names

  before_save :capture_category_ids_for_metrics, prepend: true
  after_save :update_associated_categories_metrics
  after_commit :invalidate_companies_cache, on: %i[create update destroy]
  # after_commit :update_associated_categories_metrics, on: [:create, :update, :destroy]

  # =========================
  # Validations
  # =========================
  validates :name, presence: true, length: { minimum: 2 }
  validates :description, presence: true
  validates :status, inclusion: { in: statuses.keys }, allow_nil: true
  validate :validate_cnpj_format
  validates :cnpj, uniqueness: { message: 'já está cadastrado' }, allow_blank: true
  # Defense-in-depth: no admin form or batch update may activate a company
  # with an outstanding owner claim before a reviewed, confirmed owner exists.
  validate :prevent_unreviewed_claim_activation, if: :activating_company_with_claim?

  def activating_company_with_claim?
    will_save_change_to_status? && status == 'active' &&
      company_access_requests.where(status: %w[pending approved]).exists?
  end

  def prevent_unreviewed_claim_activation
    has_verified_owner = company_access_requests.approved.includes(:user).any? do |claim|
      claim.reviewed_by_admin_user_id.present? && claim.user&.confirmed? &&
        company_members.active.where(user_id: claim.user_id, role: :owner).exists?
    end
    errors.add(:status, 'não pode ser ativo antes da aprovação da titularidade e confirmação do e-mail') unless has_verified_owner
  end

  before_validation :normalize_country_code

  validates :country_code, presence: true, format: { with: /\A[A-Z]{2}\z/, message: 'deve ser código ISO alpha-2' }

  validate :validate_state_in_dataset
  validate :validate_city_in_dataset
  validate :validate_ticket_range
  validate :validate_ready_for_activation, if: -> { status == 'active' }
  validate :validate_featured_requires_active
  validate :validate_category_ids_format
  validate :validate_category_ids_exist
  validate :validate_primary_category_belongs_to_company
  validate :validate_attachments

  validates :website,
            format: { with: URI::DEFAULT_PARSER.make_regexp(%w[http https]),
                      message: 'must be a valid URL' },
            allow_blank: true
  validates :phone,
            format: { with: /\A\d{10,15}\z/,
                      message: 'must contain only digits (DDD + número)' },
            allow_blank: true

  validates :whatsapp,
            format: { with: /\A\d{10,15}\z/,
                      message: 'must be a valid WhatsApp number' },
            allow_blank: true

  SIMPLE_EMAIL_REGEX = /\A[^@\s]+@[^@\s]+\.[^@\s]+\z/
  validates :email,
            format: { with: SIMPLE_EMAIL_REGEX,
                      message: 'must be a valid email' },
            allow_blank: true
  validates :email_public,
            format: { with: SIMPLE_EMAIL_REGEX,
                      message: 'must be a valid email' },
            allow_blank: true

  validates :whatsapp_url,
            presence: true,
            format: { with: URI::DEFAULT_PARSER.make_regexp(%w[http https]),
                      message: 'deve ser uma URL válida (ex: https://wa.me/)' },
            if: :whatsapp_enabled?,
            allow_blank: false

  validates :minimum_ticket,
            numericality: { greater_than_or_equal_to: 0 },
            allow_nil: true
  validates :maximum_ticket,
            numericality: { greater_than_or_equal_to: 0 },
            allow_nil: true
  validates :slug, presence: true, uniqueness: true

  # Validate that minimum_ticket is less than maximum_ticket if both are present
  def validate_ticket_range
    return if minimum_ticket.blank? || maximum_ticket.blank?

    return unless minimum_ticket > maximum_ticket

    errors.add(:minimum_ticket, 'deve ser menor ou igual ao ticket máximo')
  end

  # Scopes
  scope :active, -> { where(status: 'active') }
  scope :featured, -> { where(featured: true) }
  scope :verified, -> { where(verified: true) }
  scope :by_state, ->(state) { where(state: state) if state.present? }
  scope :by_city, ->(city) { where(city: city) if city.present? }
  scope :ordered, -> { order(featured: :desc, rating_avg: :desc, name: :asc) }
  scope :serving_state, lambda { |state|
    state_code = Locations::CoverageNormalizer.normalize_state(state)
    if state_code.present?
      state_pattern = "(^|[,;|[:space:]])#{state_code}([,;|[:space:]]|$)"
      where(
        "UPPER(companies.state) = :state OR UPPER(COALESCE(companies.coverage_states, '')) ~ :state_pattern",
        state: state_code,
        state_pattern: state_pattern
      )
    else
      all
    end
  }
  scope :serving_city_strict, lambda { |city, state = nil|
    state_code = Locations::CoverageNormalizer.normalize_state(state)
    canonical_city = Locations::CoverageNormalizer.normalize_city(city, state: state_code)
    if canonical_city.present?
      city_like = "%#{ActiveRecord::Base.sanitize_sql_like(canonical_city)}%"
      if state_code.present?
        state_pattern = "(^|[,;|[:space:]])#{state_code}([,;|[:space:]]|$)"
        where(
          <<~SQL.squish,
            (
              UPPER(companies.state) = :state
              AND LOWER(companies.city) = LOWER(:city)
            )
            OR
            (
              LOWER(COALESCE(companies.coverage_cities, '')) LIKE LOWER(:city_like)
              AND (
                UPPER(companies.state) = :state
                OR UPPER(COALESCE(companies.coverage_states, '')) ~ :state_pattern
              )
            )
          SQL
          state: state_code,
          city: canonical_city,
          city_like: city_like,
          state_pattern: state_pattern
        )
      else
        where(
          "LOWER(companies.city) = LOWER(:city) OR LOWER(COALESCE(companies.coverage_cities, '')) LIKE LOWER(:city_like)",
          city: canonical_city,
          city_like: city_like
        )
      end
    else
      all
    end
  }
  scope :serving_city, ->(city, state = nil) { serving_city_strict(city, state) }

  # Full Text Search Scope
  scope :search_by_text, lambda { |query|
    return all if query.blank?

    # to_tsvector logic matching the migration index
    tsvector = <<-SQL
      to_tsvector('portuguese',
        coalesce(name, '') || ' ' ||
        coalesce(description, '') || ' ' ||
        coalesce(city, '') || ' ' ||
        coalesce(state, '')
      )
    SQL

    # plainto_tsquery for safe input handling
    where("#{tsvector} @@ plainto_tsquery('portuguese', ?)", query)
  }

  # Sprint 1 Ranking Engine
  scope :ordered_by_priority, lambda {
    order(Arel.sql("
      CASE WHEN sponsored THEN 1 ELSE 0 END DESC,
      (COALESCE(rating_avg, 0) * 0.6 + COALESCE(rating_count, 0) * 0.0001 + priority_score) DESC,
      COALESCE(rating_avg, 0) DESC,
      COALESCE(rating_count, 0) DESC,
      name ASC
    "))
  }

  # Score exclusivo de placement patrocinado/administrativo. Não é usado pelo
  # Ranking Performance orgânico, snapshots, benchmarks ou API de dashboard.
  def calculate_sponsored_placement_score
    (rating_avg.to_f * 0.6) + (rating_count * 0.0001) + priority_score + (sponsored ? 1000 : 0)
  end

  def self.ransackable_attributes(_auth_object = nil)
    %w[name description status state city featured verified cnpj founded_year
       employees_count rating_avg created_at updated_at plan_id moderation_status active_admin social_proof_enabled
       seo_title seo_description meta_description seo_keywords]
  end

  def self.ransackable_associations(_auth_object = nil)
    %w[
      categories products reviews leads campaigns
      company_buttons financing_options company_faqs
      company_financing_profile company_financing_partners
      company_financing_offers banners banner_subscriptions
      company_videos plan company_members members
    ]
  end

  def reviews_count
    count = if has_attribute?(:rating_count) && self[:rating_count].present?
              self[:rating_count]
            elsif has_attribute?(:reviews_count) && self[:reviews_count].present?
              self[:reviews_count]
            else
              0
            end
    count.to_i
  end

  def rating_avg
    return nil if reviews_count.zero?

    val = self[:rating_avg]
    return nil unless val.present? && val.to_f > 0

    val.to_f.round(1)
  end

  def reviews_average
    rating_avg
  end

  def average_rating
    rating_avg
  end

  def rating_count
    reviews_count
  end

  def recalculate_rating_cache!
    Reviews::AggregationService.recalculate_for_company!(self)
    categories.each(&:update_metrics!)
  end

  def recalculate_sector_rating_cache!
    summary = sector_ratings.published
    avg = summary.average(:total_score).to_f.round(2)
    count = summary.count
    update_columns(sector_rating_avg: avg, sector_rating_count: count)
  end

  def to_s
    name
  end

  def to_param
    slug.presence || super
  end

  def coverage_state_codes
    @coverage_state_codes.presence || coverage_state_list
  end

  def coverage_city_names
    @coverage_city_names.presence || coverage_city_list
  end

  def coverage_state_list
    Locations::CoverageNormalizer.normalize_states(coverage_states)
  end

  def coverage_city_list
    Locations::CoverageNormalizer.normalize_cities(coverage_cities)
  end

  def serves_state?(target_state)
    Locations::CoverageNormalizer.serves_state?(self, target_state)
  end

  def serves_city?(target_city, target_state = nil)
    Locations::CoverageNormalizer.serves_city?(self, target_city, state: target_state)
  end

  def state_slug
    Locations::CoverageNormalizer.state_slug(state)
  end

  def locality_slug
    Locations::CoverageNormalizer.city_slug(city)
  end

  def self.find_by_slug_or_id(id_or_slug)
    find_by(id: id_or_slug) || find_by(slug: id_or_slug)
  end

  def self.find_by_slug_or_id!(id_or_slug)
    find_by(id: id_or_slug) || find_by!(slug: id_or_slug)
  end

  def ready_for_activation?
    return false if name.blank? || name.length < 2
    return false if email.blank? || !SIMPLE_EMAIL_REGEX.match?(email)
    return false unless (country_code.to_s.strip.upcase.presence || 'BR').match?(/\A[A-Z]{2}\z/)

    if brazilian?
      return false unless Locations::BrLocations.valid_state?(state)
      return false unless Locations::BrLocations.valid_city?(state, city)
    else
      return false if city.blank?
      return false if state.present? && Locations::BrLocations.valid_state?(state)
    end

    return false unless categories.any?
    return false unless phone.present? || whatsapp.present? || email_public.present?

    true
  end

  def validate_ready_for_activation
    if name.blank? || name.length < 2
      errors.add(:name,
                 'é obrigatório para ativação (mínimo 2 caracteres)')
    end

    if email.blank? || !SIMPLE_EMAIL_REGEX.match?(email)
      errors.add(:email,
                 'inválido ou ausente para ativação')
    end

    if brazilian?
      errors.add(:state, 'inválido ou ausente para ativação') unless Locations::BrLocations.valid_state?(state)
      errors.add(:city, 'inválida ou ausente para ativação') unless Locations::BrLocations.valid_city?(state, city)
    elsif city.blank?
      errors.add(:city, 'inválida ou ausente para ativação')
    end

    errors.add(:categories, 'pelo menos uma categoria é necessária para ativação') unless categories.any?

    return if phone.present? || whatsapp.present? || email_public.present?

    errors.add(:base,
               'Pelo menos um contato (Telefone, WhatsApp ou Email Público) é necessário para ativação')
  end

  def validate_featured_requires_active
    return unless featured
    return if status == 'active'

    errors.add(:featured, 'só pode ser verdadeiro quando o status é active')
  end

  # FIX #6: Adicionar validação robusta de category_ids format em Company
  def validate_category_ids_format
    # We use raw category_ids if available, or just check the association
    # Active Record's category_ids usually returns an array.
    # But when receiving from API, it might be anything.

    # If it's nil, it's fine (might be handled by presence validation elsewhere)
    return if category_ids.nil?

    unless category_ids.is_a?(Array)
      errors.add(:category_ids, 'formato inválido: deve ser um array')
      return
    end

    return unless category_ids.any? { |id| id.to_s.present? && !id.to_s.match?(/\A\d+\z/) }

    errors.add(:category_ids, 'contém identificadores inválidos')
  end

  def validate_category_ids_exist
    return if category_ids.blank? || !category_ids.is_a?(Array)

    requested_ids = category_ids.map(&:to_i).uniq
    existing_ids = Category.where(id: requested_ids).pluck(:id)
    invalid_ids = requested_ids - existing_ids
    errors.add(:category_ids, 'contém categorias inexistentes') if invalid_ids.any?
  end

  def validate_primary_category_belongs_to_company
    return if primary_category_id.blank?

    assigned_ids = if categories.loaded?
                     categories.map(&:id)
                   else
                     category_ids.map(&:to_i)
                   end
    return if assigned_ids.include?(primary_category_id.to_i)

    errors.add(:primary_category_id, 'deve pertencer às categorias da empresa')
  end

  def commercial_status
    tier = inferred_plan_tier
    status = respond_to?(:plan_status) && plan_status.present? ? plan_status : (has_paid_plan? ? 'active' : 'inactive')
    {
      tier: tier,
      status: status,
      paid: has_paid_plan?
    }
  end

  def distribution
    {
      featured: featured == true,
      sponsored: sponsored == true
    }
  end

  def normalize_company_fields
    self.state = state.to_s.strip.upcase if state.present?
    self.city = city.to_s.strip.gsub(/\s+/, ' ') if city.present?
    self.email = email.to_s.strip.downcase if email.present?
    self.email_public = email_public.to_s.strip.downcase if email_public.present?
    self.cnpj = normalize_cnpj_value(cnpj)
    self.phone = normalize_phone_value(phone)
    self.phone_alt = normalize_phone_value(phone_alt)
    self.whatsapp = normalize_phone_value(whatsapp)

    if whatsapp.blank?
      if phone.present? && !whatsapp_enabled?
        self.whatsapp = phone
        digits = phone.to_s.sub(/\A55/, '')
        self.whatsapp_url = "https://wa.me/55#{digits}"
      elsif whatsapp_url.blank? && respond_to?(:whatsapp_enabled=)
        self.whatsapp_enabled = false
      end
    else
      digits = whatsapp.to_s
      digits = digits.sub(/\A55/, '') if digits.length > 11
      if (!new_record? && will_save_change_to_whatsapp?) || (!whatsapp_enabled? && whatsapp_url.blank?)
        self.whatsapp_url = "https://wa.me/55#{digits}"
      end
    end
  end

  def normalize_phone_value(value)
    digits = value.to_s.gsub(/\D/, '')
    digits.presence
  end

  def normalize_cnpj_value(value)
    return nil if value.blank?
    stripped = value.to_s.strip
    return stripped if stripped =~ /[^\d.\/\-]/

    digits = stripped.gsub(/\D/, '')
    digits.presence
  end

  def normalize_coverage_fields
    if instance_variable_defined?(:@coverage_state_codes)
      selected_states = Locations::CoverageNormalizer.normalize_states(@coverage_state_codes)
      legacy_states = Locations::CoverageNormalizer.unrecognized_states(coverage_states)
      self.coverage_states = (selected_states + legacy_states).uniq.join(', ')
    elsif coverage_states.present?
      self.coverage_states = Locations::CoverageNormalizer.canonical_state_text(coverage_states)
    end

    if instance_variable_defined?(:@coverage_city_names)
      selected_cities = Locations::CoverageNormalizer.normalize_cities(@coverage_city_names)
      legacy_cities = Locations::CoverageNormalizer.unrecognized_cities(coverage_cities)
      self.coverage_cities = (selected_cities + legacy_cities).uniq.join(', ')
    elsif coverage_cities.present?
      self.coverage_cities = Locations::CoverageNormalizer.canonical_city_text(coverage_cities)
    end
  end

  def normalize_multiselects
    if respond_to?(:project_types)
      self.project_types = Array(project_types).map { |value| normalize_project_type(value) }.reject(&:blank?)
    end
    self.niche_tags = Array(niche_tags).map { |v| v.to_s.strip }.reject(&:blank?) if respond_to?(:niche_tags)
    if respond_to?(:equipment_brands)
      self.equipment_brands = Array(equipment_brands).map do |v|
        v.to_s.strip
      end.reject(&:blank?)
    end
    if respond_to?(:post_sales_capacity)
      self.post_sales_capacity = Array(post_sales_capacity).map do |v|
        v.to_s.strip
      end.reject(&:blank?)
    end
    return unless respond_to?(:services_offered)

    self.services_offered = Array(services_offered).map { |v| v.to_s.strip }.reject(&:blank?)
  end

  def normalize_project_type(value)
    normalized = value.to_s.gsub(/[\u0000-\u001F\u007F]/, ' ').squeeze(' ').strip
    PROJECT_TYPES.find { |allowed| allowed.casecmp?(normalized) } || normalized
  end

  # Analytics methods
  def profile_views_on(date)
    analytics_events
      .by_type('view')
      .where(tracked_at: date.beginning_of_day..date.end_of_day)
      .count
  end

  def cta_clicks_on(date)
    analytics_events
      .by_type('click')
      .where(tracked_at: date.beginning_of_day..date.end_of_day)
      .count
  end

  def historical_stats(days = 30)
    Rails.cache.fetch("company_#{id}_historical_#{days}_days", expires_in: 1.hour) do
      calculate_historical_stats(days)
    end
  end

  def validate_attachments
    validate_logo_attachment if logo.attached?
    validate_banner_attachment if banner.attached?
    validate_media_assets_attachments if media_assets.attached?
  end

  def validate_media_assets_attachments
    media_assets.each do |asset|
      validate_blob_type_and_size(
        attribute: :media_assets,
        blob: asset.blob,
        allowed_types: ALLOWED_MEDIA_CONTENT_TYPES,
        max_size: MEDIA_MAX_SIZE,
        invalid_type_message: "arquivo #{asset.filename} deve ser JPG, PNG, SVG ou WEBP",
        invalid_size_message: "arquivo #{asset.filename} excede o limite de 15MB"
      )
    end
  end

  def validate_logo_attachment
    return unless logo.attached?

    validate_blob_type_and_size(
      attribute: :logo,
      blob: logo.blob,
      allowed_types: ALLOWED_LOGO_CONTENT_TYPES,
      max_size: LOGO_MAX_SIZE,
      invalid_type_message: 'deve ser PNG, JPG, SVG ou WEBP',
      invalid_size_message: 'tamanho máximo é 5MB'
    )
    validate_minimum_dimensions(
      attribute: :logo,
      blob: logo.blob,
      min_width: 100,
      min_height: 100,
      recommendation: '200x200px'
    )
  end

  def validate_banner_attachment
    return unless banner.attached?

    validate_blob_type_and_size(
      attribute: :banner,
      blob: banner.blob,
      allowed_types: ALLOWED_BANNER_CONTENT_TYPES,
      max_size: BANNER_MAX_SIZE,
      invalid_type_message: 'deve ser PNG, JPG, SVG ou WEBP',
      invalid_size_message: 'tamanho máximo é 10MB'
    )
    validate_minimum_dimensions(
      attribute: :banner,
      blob: banner.blob,
      min_width: 800,
      min_height: 200,
      recommendation: '1920x600px (proporção 16:5)'
    )
  end

  # Constantes (mantidas no modelo)
  PROJECT_TYPES = [
    'Residenciais',
    'Comerciais',
    'Rurais',
    'Industriais',
    'Condomínios',
    'Usinas de Solo',
    'Sistemas Off-grid',
    'Carregadores para Veículos Elétricos'
  ].freeze
  SERVICES_OFFERED = [
    'Estudo Econômico',
    'Projeto',
    'Instalação',
    'Homologação',
    'Monitoramento',
    'Manutenção e Assistência Técnica',
    'Limpeza de Módulos',
    'O&M',
    'Consultoria',
    'Laudo Técnico',
    'Financiamento',
    'Pós-venda'
  ].freeze

  before_validation :normalize_company_fields
  before_validation :normalize_coverage_fields
  before_validation :normalize_multiselects
  before_validation :ensure_slug
  validate :validate_project_types, :validate_services_offered, :validate_niche_tags

  NICHE_TAGS = [
    'Especialista em Condomínios',
    'Projetos Rurais',
    'Industrial e Usinas',
    'Mobilidade Elétrica',
    'Baterias e Off-Grid'
  ].freeze

  def validate_niche_tags
    return if niche_tags.blank?

    invalid = Array(niche_tags) - NICHE_TAGS
    errors.add(:niche_tags, "valores inválidos: #{invalid.join(', ')}") if invalid.any?
  end

  # MÉTODOS DE VALIDAÇÃO (Corrigidos para usar self.)
  def validate_project_types
    # O erro 'undefined local variable' acontece aqui se não usarmos 'self.' ou se o atributo não estiver definido.
    # Usando 'self.project_types' resolve o escopo.
    return if project_types.blank?

    invalid = Array(project_types) - PROJECT_TYPES
    errors.add(:project_types, "valores inválidos: #{invalid.join(', ')}") if invalid.any?
  end

  def validate_services_offered
    return if services_offered.blank?

    invalid = Array(services_offered) - SERVICES_OFFERED
    errors.add(:services_offered, "valores inválidos: #{invalid.join(', ')}") if invalid.any?
  end

  def validate_cnpj_format
    return if cnpj.blank?

    return if CNPJ.valid?(cnpj)

    errors.add(:cnpj, 'inválido')
  end

  def brazilian?
    country_code.blank? || country_code.to_s.strip.upcase == 'BR'
  end

  def normalize_country_code
    self.country_code = country_code.to_s.strip.upcase.presence || 'BR'
  end

  def validate_state_in_dataset
    # A preliminary record may omit its location. Activation enforces presence
    # separately; supplied values must still pass country-specific validation.
    return if state.blank?

    if brazilian?
      errors.add(:state, 'inválido') unless Locations::BrLocations.valid_state?(state)
      return
    end

    return unless Locations::BrLocations.valid_state?(state)

    errors.add(:state, 'não pode ser UF brasileira para empresa internacional')
  end

  def validate_city_in_dataset
    return if city.blank? || !brazilian?

    if state.blank?
      errors.add(:city, 'requer um estado válido')
      return
    end

    return if Locations::BrLocations.valid_city?(state, city)

    errors.add(:city, 'inválida para o estado selecionado')
  end

  def has_paid_plan?
    return false unless respond_to?(:plan) && plan.present?

    status_allows_plan =
      if respond_to?(:plan_status)
        plan_status.blank? || plan_status == 'active' || (new_record? && plan_status == 'inactive')
      else
        true
      end

    return true if status_allows_plan && plan.price.to_f.positive?

    # Inferred tier 'pro', 'founding_partner', or 'enterprise' counts as a paid plan for gating purposes
    status_allows_plan && %w[pro founding_partner enterprise].include?(inferred_plan_tier)
  end

  # Whether the marketplace may suggest competitor companies when a category
  # page for this seller is empty. Premium/verified/featured companies are
  # protected from competitor exposure.
  def allows_competitor_suggestions?
    return false if featured? || verified? || has_paid_plan?

    inferred_tier = inferred_plan_tier rescue 'free'
    %w[free basic].include?(inferred_tier.to_s)
  end

  def can_use_social_proof?
    return false if respond_to?(:social_proof_enabled) && social_proof_enabled == false

    explicit_flag = explicit_feature_value_from_plan?(
      :social_proof,
      :social_proof_enabled,
      :social_proof_feature,
      :featured_reviews
    )
    return explicit_flag unless explicit_flag.nil?

    return true if respond_to?(:social_proof_enabled) && social_proof_enabled == true && has_paid_plan?

    feature_enabled_from_plan?(
      :social_proof,
      :social_proof_enabled,
      :social_proof_feature,
      :featured_reviews,
      include_defaults: true
    )
  rescue StandardError
    has_paid_plan?
  end

  # Attribute-style helper for serializers/front usage.
  def can_use_social_proof
    can_use_social_proof?
  end

  # New company preference; entitlement is resolved separately.
  # Default TRUE in the migration keeps legacy paid profiles unchanged.
  def quote_cta_visible?
    quote_cta_enabled? && quote_feature_enabled?
  end

  def quote_feature_enabled?
    return true if respond_to?(:active_admin?) && active_admin?
    return false unless has_paid_plan?

    explicit_flag = explicit_feature_value_from_plan?(
      :custom_ctas,
      :active_admin,
      :quote_feature,
      :quote_feature_enabled,
      :quote_requests,
      :quote_requests_enabled
    )
    return explicit_flag unless explicit_flag.nil?

    feature_enabled_from_plan?(
      :custom_ctas,
      :active_admin,
      :quote_feature,
      :quote_feature_enabled,
      :quote_requests,
      :quote_requests_enabled,
      include_defaults: true
    ) == true
  end

  # WhatsApp is a paid Brand Page feature, independent of the quote CTA.
  def whatsapp_contact_button_entitled?
    has_paid_plan? && feature_enabled_from_plan?(:whatsapp_contact_button, include_defaults: true)
  end

  # Brazilian DDD+number or 55+DDD+number. Never redirect to arbitrary URLs.
  def whatsapp_contact_number
    digits = whatsapp.to_s.gsub(/\D/, '')

    if digits.blank? && whatsapp_url.present?
      uri = URI.parse(whatsapp_url.to_s.strip)
      return nil unless uri.is_a?(URI::HTTPS) && %w[wa.me api.whatsapp.com].include?(uri.host&.downcase)
      return nil if uri.userinfo.present? || uri.port != 443

      supplied_number = if uri.host.casecmp('wa.me').zero?
                          uri.path.delete_prefix('/')
                        else
                          URI.decode_www_form(uri.query.to_s).find { |key, _| key == 'phone' }&.last
                        end
      digits = supplied_number.to_s.gsub(/\D/, '')
    end

    digits = "55#{digits}" if digits.match?(/\A\d{10,11}\z/)
    digits if digits.match?(/\A55\d{10,11}\z/)
  rescue URI::InvalidURIError, ArgumentError
    nil
  end

  def whatsapp_contact_button_enabled?
    whatsapp_contact_button_entitled? && whatsapp_enabled? && whatsapp_contact_number.present?
  end

  def whatsapp_contact_url
    return nil unless whatsapp_contact_button_enabled?

    "https://wa.me/#{whatsapp_contact_number}"
  end

  # Legacy API aliases are derived from canonical configuration.
  def cta_whatsapp_enabled
    whatsapp_contact_button_enabled?
  end

  def cta_whatsapp_url
    whatsapp_contact_url
  end

  def financing_feature_allowed?
    explicit_flag = explicit_feature_value_from_plan?(:financing_simulation, :financing, :financing_tab_visible)
    return explicit_flag unless explicit_flag.nil?

    return true if respond_to?(:financing_tab_visible) && financing_tab_visible

    feature_enabled_from_plan?(:financing_simulation, :financing, :financing_tab_visible, include_defaults: true)
  rescue StandardError
    has_paid_plan?
  end

  def media_upload_allowed?
    explicit_flag = explicit_feature_value_from_plan?(:media_upload, :media_gallery, :allow_media_uploads,
                                                      :gallery_uploads, :media)
    return explicit_flag unless explicit_flag.nil?

    return true if featured? || verified?

    feature_enabled_from_plan?(:media_upload, :media_gallery, :allow_media_uploads, :gallery_uploads, :media,
                               include_defaults: true)
  rescue StandardError
    featured? || verified? || has_paid_plan?
  end

  # Expose without question mark for serializers expecting an attribute-style method
  def media_upload_allowed
    media_upload_allowed?
  end

  def sector_question_limit
    explicit = feature_value_from_plan(:sector_question_limit, :sector_questions_limit)
    explicit_limit = explicit.to_i if explicit.present?
    return explicit_limit if explicit_limit.to_i.positive?

    has_paid_plan? ? 10 : SECTOR_QUESTIONS_FREE_LIMIT
  rescue StandardError
    SECTOR_QUESTIONS_FREE_LIMIT
  end

  def requires_paid_plan_for_sector_question?(new_count: nil)
    count = new_count || company_sector_questions.count
    return false if count <= SECTOR_QUESTIONS_FREE_LIMIT || has_paid_plan?

    true
  end

  def sector_question_limit_reached?(new_count: nil)
    count = new_count || company_sector_questions.count
    count > sector_question_limit
  rescue StandardError
    false
  end

  def can_manage_sector_questions?
    respond_to?(:sector_ratings_enabled?) && sector_ratings_enabled?
  end

  # Public feature hash used by dashboard and serializers.
  def effective_plan_features
    PlanFeatureCatalog.normalize(raw_effective_plan_features, plan_tier: inferred_plan_tier)
  rescue StandardError => e
    Rails.logger.error("[Company#effective_plan_features] company_id=#{id} error=#{e.class}: #{e.message}")
    {}
  end

  def resolved_plan_features
    return @resolved_plan_features if defined?(@resolved_plan_features)

    @resolved_plan_features = effective_plan_features
  rescue StandardError
    @resolved_plan_features = {}
  end

  def explicit_feature_value_from_plan(*keys)
    keys.flatten.each do |key|
      value = PlanFeatureCatalog.explicit_value(raw_effective_plan_features, key)
      return value unless value.nil?
    end
    nil
  end

  def explicit_feature_value_from_plan?(*keys)
    value = explicit_feature_value_from_plan(*keys)
    return nil if value.nil?

    ActiveModel::Type::Boolean.new.cast(value)
  end

  def feature_enabled_from_plan?(*keys, include_defaults: true)
    value = feature_value_from_plan(*keys, include_defaults: include_defaults)
    return false if value.nil?

    ActiveModel::Type::Boolean.new.cast(value)
  end

  def feature_value_from_plan(*keys, include_defaults: true)
    features = if include_defaults
                 resolved_plan_features
               else
                 PlanFeatureCatalog.normalize(raw_effective_plan_features,
                                              apply_defaults: false)
               end
    keys.flatten.each do |key|
      value = features[key.to_s]
      return value unless value.nil?

      value = features[key.to_sym]
      return value unless value.nil?

      canonical_key = PlanFeatureCatalog.canonical_key_for(key)
      value = features[canonical_key]
      return value unless value.nil?
    end
    nil
  end

  def feature_enabled?(*keys)
    feature_enabled_from_plan?(*keys)
  end

  def feature_access
    @feature_access ||= CompanyFeatureAccessResolver.call(company: self)
  rescue StandardError => e
    Rails.logger.error("[Company#feature_access] company_id=#{id} error=#{e.class}: #{e.message}")
    {}
  end

  def entitled?(feature)
    EntitlementService.entitled?(company: self, feature: feature)
  end

  def entitlement_limit(feature)
    EntitlementService.limit(company: self, feature: feature)
  end

  def entitlement_remaining(feature)
    EntitlementService.remaining(company: self, feature: feature)
  end

  def entitlement_explain(feature)
    EntitlementService.explain(company: self, feature: feature)
  end

  def inferred_plan_tier
    return plan.inferred_plan_tier if plan.respond_to?(:inferred_plan_tier)
    return plan.plan_tier if plan.respond_to?(:plan_tier)

    # Use a safer fallback that distinguishes between basic tiers if plan is present
    if plan.present?
      has_paid_plan? ? 'pro' : 'free'
    else
      'free'
    end
  rescue StandardError
    'free'
  end

  def financing_tab_visible?
    financing_tab_visible
  end

  def public_financing_visible?
    return true if segment == 'finance' && company_financing_profile&.published?
    return false unless respond_to?(:financing_enabled) && financing_enabled?
    return false unless respond_to?(:financing_tab_visible) && financing_tab_visible?

    company_financing_profile&.published? == true
  end

  def whatsapp_enabled?
    # Ensure it returns a boolean even if the column is missing
    return false unless respond_to?(:whatsapp_enabled)

    !!whatsapp_enabled
  end

  def banner_url
    generate_attachment_url(banner)
  end

  # Attachment não concede direito comercial ao banner customizado.
  # Institutional carousel is distinct from the advertising promo_banner gate.
  # Gate is resolved in Rails, never inferred from a client's plan label.
  def brand_hero_carousel_entitled?
    BrandHero::Eligibility.manageable?(self)
  end

  def custom_banner_entitled?
    entitled?(:promo_banner)
  rescue StandardError => e
    Rails.logger.warn("[Company#custom_banner_entitled?] company_id=#{id} error=#{e.class}: #{e.message}")
    false
  end

  def logo_url
    generate_attachment_url(logo)
  end

  def verified_badge_image_url
    generate_attachment_url(verified_badge)
  end

  def verified_badge_url
    verified_badge_image_url
  end

  def media_urls
    return [] unless media_assets.attached?

    media_assets.filter_map do |asset|
      generate_attachment_url(asset)
    end
  end

  def published_videos
    company_videos.where(status: 'published').order(created_at: :desc)
  end

  # Retorna produtos em destaque para o perfil público
  def featured_products_for_public
    return [] unless has_paid_plan?

    # Limite baseado no entitlement
    limit = feature_value_from_plan(:featured_products, include_defaults: true).to_i
    limit = 3 if limit.zero? # Fallback para 3 se não especificado (MVP)

    # Priorizar produtos do catálogo (relação canônica via company_products)
    # Se vazio, fallback para produtos legacy
    featured_catalog = catalog_products
                       .where(status: 'active', featured: true)
                       .order(updated_at: :desc)
                       .limit(limit)

    if featured_catalog.any?
      featured_catalog.map { |p| featured_product_payload(p) }
    else
      # Fallback para produtos legacy
      products.active_status.where(featured: true)
              .order(updated_at: :desc)
              .limit(limit)
              .map { |p| featured_product_payload(p) }
    end
  rescue StandardError => e
    Rails.logger.error("[Company#featured_products_for_public] company_id=#{id} error=#{e.message}")
    []
  end

  def featured_product_payload(product)
    # Gera um pseudo-slug compatível com a rota /products/[slug]
    # que extrai o ID do primeiro segmento
    pseudo_slug = "#{product.id}-#{product.name.parameterize}"

    {
      id: product.id,
      slug: pseudo_slug,
      name: product.name,
      short_description: product.short_description,
      image_url: product.image_url,
      price_mode: product.price_mode,
      # Não incluir price para evitar expor valores sensíveis publicamente sem necessidade
    }
  end

  def calculate_historical_stats(days)
    end_date = Date.current
    start_date = end_date - days.days

    stats = company_daily_stats.where(day: start_date..end_date).order(day: :asc)

    {
      dates: stats.map { |s| s.day.strftime('%d/%m') },
      views: stats.map(&:profile_views),
      leads: stats.map(&:leads),
      clicks: stats.map(&:cta_clicks)
    }
  end

  after_update_commit :track_activation_event, if: :saved_change_to_status?
  after_update_commit :track_plan_change_event, if: :saved_change_to_plan_id?
  # Active Storage attaches assets by updating this record. Scheduling cache
  # invalidation here covers both moderated dashboard uploads and direct
  # ActiveAdmin uploads, and happens only after the database transaction commits.
  after_update_commit :schedule_public_profile_revalidation

  private

  def track_plan_change_event
    # Enqueue async job instead of synchronous call
    Analytics::TrackEventJob.perform_later(
      company_id: id,
      event_type: 'plan_changed',
      metadata: {
        event_origin: 'server',
        producer: 'rails.company',
        correlation_id: "company:#{id}:plan:#{plan_id}",
        previous_plan_id: plan_id_before_last_save,
        new_plan_id: plan_id,
        status: plan_status
      }
    )
  rescue StandardError => e
    Rails.logger.error("[Analytics] Failed to enqueue plan change tracking: #{e.message}")
  end

  def schedule_public_profile_revalidation
    return if slug.blank?

    PublicProfileRevalidationJob.perform_later(id)
  rescue StandardError => e
    Rails.logger.error("[Company] Failed to enqueue public profile revalidation for company_id=#{id}: #{e.message}")
  end

  def track_activation_event
    return unless status == 'active' && status_before_last_save != 'active'

    # Enqueue async job instead of synchronous call
    Analytics::TrackEventJob.perform_later(
      company_id: id,
      event_type: 'company_activated',
      metadata: {
        event_origin: 'server',
        producer: 'rails.company',
        correlation_id: "company:#{id}:activation:#{updated_at.to_i}",
        occurrence_key: "company_activated:#{id}",
        previous_status: status_before_last_save,
        activation_time: Time.current
      }
    )
  rescue StandardError => e
    Rails.logger.error("[Analytics] Failed to enqueue company activation tracking: #{e.message}")
  end

  def verified_badge_validation
    return unless verified_badge.attached?

    allowed = ALLOWED_LOGO_CONTENT_TYPES
    unless allowed.include?(verified_badge.blob.content_type)
      errors.add(:verified_badge, 'deve ser PNG, JPG, SVG ou WEBP')
    end

    return unless verified_badge.blob.byte_size > 2.megabytes

    errors.add(:verified_badge, 'deve ter no máximo 2MB')
  end

  def ensure_slug
    base = slug.presence || name.to_s
    base = base.parameterize
    base = "company-#{id || SecureRandom.hex(4)}" if base.blank?
    self.slug = generate_unique_slug(base)
  end

  def generate_unique_slug(base)
    candidate = base
    counter = 2
    while self.class.where.not(id: id).exists?(slug: candidate)
      candidate = "#{base}-#{counter}"
      counter += 1
    end
    candidate
  end

  def parse_features(raw_features)
    case raw_features
    when String
      begin
        JSON.parse(raw_features)
      rescue StandardError
        begin
          YAML.safe_load(raw_features)
        rescue StandardError
          {}
        end
      end
    when Hash
      raw_features
    when NilClass
      {}
    else
      raw_features.respond_to?(:to_unsafe_h) ? raw_features.to_unsafe_h : {}
    end
  end

  def raw_plan_features
    return {} unless respond_to?(:plan) && plan.present?

    raw_features = if plan.respond_to?(:raw_feature_flags)
                     plan.raw_feature_flags
                   elsif plan.respond_to?(:features_json) && plan.features_json.present?
                     plan.features_json
                   elsif plan.respond_to?(:features) && plan.features.present?
                     plan.features
                   else
                     {}
                   end

    parse_features(raw_features)
  end

  def raw_company_plan_overrides
    return {} unless respond_to?(:plan_features) && plan_features.present?

    parse_features(plan_features)
  end

  COMPANIES_LIST_CACHE_VERSION_KEY = 'companies:index:version'
  ACTIVE_BILLING_SUBSCRIPTION_STATUSES = %w[active trial trialing enterprise_lead manual].freeze

  def self.companies_list_cache_version
    Rails.cache.read(COMPANIES_LIST_CACHE_VERSION_KEY) || 1
  rescue StandardError
    1
  end

  def self.bump_companies_list_cache_version!
    next_version = (Time.current.to_f * 1_000_000).to_i
    Rails.cache.write(COMPANIES_LIST_CACHE_VERSION_KEY, next_version)
    Rails.cache.delete('companies_featured_v4')
    next_version
  rescue StandardError => e
    Rails.logger.error("[Company] Failed to bump list cache version: #{e.message}")
    nil
  end

  public

  def reload(*args)
    remove_instance_variable(:@resolved_plan_features) if defined?(@resolved_plan_features)
    remove_instance_variable(:@raw_effective_plan_features) if defined?(@raw_effective_plan_features)
    remove_instance_variable(:@raw_company_feature_overrides) if defined?(@raw_company_feature_overrides)
    remove_instance_variable(:@feature_access) if defined?(@feature_access)
    super
  end

  private

  def raw_company_feature_overrides
    return @raw_company_feature_overrides if defined?(@raw_company_feature_overrides)

    @raw_company_feature_overrides = {}.tap do |overrides|
      overrides['custom_ctas'] = true if respond_to?(:active_admin) && active_admin
      overrides['social_proof'] = true if respond_to?(:social_proof_enabled) && social_proof_enabled && has_paid_plan?
      overrides['financing_simulation'] = true if respond_to?(:financing_tab_visible) && financing_tab_visible
      overrides['media_upload'] = true if featured? || verified?
      overrides['p2p_chat'] = true if respond_to?(:p2p_chat_enabled) && p2p_chat_enabled
      overrides['intent_scores'] = true if respond_to?(:intent_pro?) && intent_pro?
      overrides['webhooks'] = true if respond_to?(:intent_enterprise?) && intent_enterprise?

      # Propagate features from active product subscriptions to the company without N+1
      if respond_to?(:billing_company_subscriptions)
        begin
          active_subs = if association(:billing_company_subscriptions).loaded?
                          billing_company_subscriptions.select do |sub|
                            ACTIVE_BILLING_SUBSCRIPTION_STATUSES.include?(sub.status.to_s)
                          end
                        else
                          billing_company_subscriptions.where(status: ACTIVE_BILLING_SUBSCRIPTION_STATUSES).includes(:plan)
                        end
          active_subs.each do |sub|
            sub_plan = sub.plan
            next unless sub_plan

            raw_features = if sub_plan.respond_to?(:features_json) && sub_plan.features_json.present?
                             sub_plan.features_json
                           else
                             JSON.parse(sub_plan.features.to_s) rescue {}
                           end

            inferred_tier = sub_plan.respond_to?(:inferred_plan_tier) ? sub_plan.inferred_plan_tier : 'free'
            prod_features = PlanFeatureCatalog.normalize(raw_features, plan_tier: inferred_tier)

            prod_features.each do |k, v|
              # Only override features to true to not mistakenly disable company defaults
              overrides[k.to_s] = true if [true, 'true'].include?(v)
            end
          end
        rescue StandardError => e
          Rails.logger.warn(
            "[Company#raw_company_feature_overrides] Failed to process company subscriptions for company_id=#{id}: #{e.message}"
          )
        end
      end
    end
  end

  def raw_effective_plan_features
    return @raw_effective_plan_features if defined?(@raw_effective_plan_features)

    @raw_effective_plan_features = raw_plan_features
                                   .merge(raw_company_plan_overrides)
                                   .merge(raw_company_feature_overrides)
  end

  def generate_attachment_url(attachment)
    return nil if attachment.blank?

    if attachment.respond_to?(:attached?)
      return nil unless attachment.attached?
    elsif !attachment.is_a?(ActiveStorage::Attachment)
      return nil
    end

    begin
      direct_url = direct_public_spaces_url(attachment)
      return direct_url if direct_url.present?

      # Fallback para rails_storage_proxy_url em ambientes locais/test ou storage privado
      storage_options = Rails.application.config.active_storage.respond_to?(:default_url_options) ?
        Rails.application.config.active_storage.default_url_options : nil
      options = (storage_options.presence || Rails.application.routes.default_url_options).dup

      # A serializer can run outside an HTTP request (jobs, tests and cached
      # pages), where Rails has no request host. Always return a usable public
      # URL instead of silently omitting an approved gallery image.
      if options[:host].blank?
        fallback_origin = ENV['ACTIVE_STORAGE_HOST'].presence || ENV['APP_HOST'].presence ||
                          (Rails.env.test? ? 'http://www.example.com' : 'https://api.avaliasolar.com.br')
        fallback_uri = URI.parse(fallback_origin)
        options[:host] = fallback_uri.host || fallback_origin
        options[:protocol] ||= fallback_uri.scheme || 'https'
      end

      # For development, ensure port is correct if using localhost
      options[:port] = 3001 if Rails.env.development? && options[:host] == 'localhost'

      Rails.application.routes.url_helpers.rails_storage_proxy_url(attachment, options)
    rescue StandardError => e
      Rails.logger.error("Error generating attachment URL for company #{id}: #{e.message}")
      nil
    end
  end

  def direct_public_spaces_url(attachment)
    return nil if ENV['ACTIVE_STORAGE_DIRECT_PUBLIC_URLS'] == 'false'

    blob = attachment.respond_to?(:blob) ? attachment.blob : nil
    return nil unless blob&.key.present? && blob.service_name.to_s == 'spaces'

    cdn_host = ENV['SPACES_CDN_HOST'].presence
    if cdn_host
      host = cdn_host.sub(%r{\Ahttps?://}i, '').sub(%r{/\z}, '')
      return "https://#{host}/#{blob.key}"
    end

    bucket = ENV['SPACES_BUCKET'].presence
    return nil if bucket.blank?

    region = ENV.fetch('SPACES_REGION', 'nyc3').presence || 'nyc3'
    "https://#{bucket}.#{region}.digitaloceanspaces.com/#{blob.key}"
  end

  def capture_category_ids_for_metrics
    @category_ids_for_metrics_update = categories.pluck(:id)
  end

  def update_associated_categories_metrics
    # Combine old and new category IDs to ensure all affected categories are updated
    all_ids = (@category_ids_for_metrics_update || []) + categories.pluck(:id)
    return if all_ids.empty?

    # Using SQL for efficiency and avoiding N+1
    Category.where(id: all_ids.uniq).each(&:touch)
  end

  def validate_blob_type_and_size(attribute:, blob:, allowed_types:, max_size:, invalid_type_message:,
                                  invalid_size_message:)
    return if blob.blank?

    content_type = blob.content_type.to_s
    errors.add(attribute, invalid_type_message) unless allowed_types.include?(content_type)
    errors.add(attribute, invalid_size_message) if blob.byte_size.to_i > max_size
  rescue StandardError => e
    Rails.logger.warn("[Company] Falha ao validar blob atributo=#{attribute} id=#{id} erro=#{e.class}: #{e.message}")
    errors.add(attribute, 'arquivo inválido ou corrompido')
  end

  def validate_minimum_dimensions(attribute:, blob:, min_width:, min_height:, recommendation:)
    return if blob.blank?
    return if blob.content_type == 'image/svg+xml'

    blob.analyze unless blob.analyzed?
    metadata = blob.metadata || {}
    width = metadata['width']
    height = metadata['height']
    return if width.blank? || height.blank?
    return if width >= min_width && height >= min_height

    errors.add(attribute,
               "dimensões muito pequenas (#{width}x#{height}px). Mínimo recomendado: #{recommendation}")
  rescue StandardError => e
    Rails.logger.warn("[Company] Falha ao validar dimensoes atributo=#{attribute} id=#{id} erro=#{e.class}: #{e.message}")
  end

  def invalidate_companies_cache
    self.class.bump_companies_list_cache_version!
    Rails.logger.info("[Company] Cache version bumped for company_id=#{id}")
  rescue StandardError => e
    Rails.logger.error("[Company] Failed to invalidate cache: #{e.message}")
  end

  public

  # Intent Tier Methods
  validates :intent_tier, inclusion: { in: INTENT_TIERS }

  def intent_pro?
    %w[pro enterprise].include?(intent_tier)
  end

  def intent_enterprise?
    intent_tier == 'enterprise'
  end

  def can_view_intent_scores?
    explicit_flag = explicit_feature_value_from_plan?(:intent_scores, :intent_engine, :intent_score_access)
    return explicit_flag unless explicit_flag.nil?

    return true if intent_pro?

    feature_enabled_from_plan?(:intent_scores, :intent_engine, :intent_score_access, include_defaults: true) == true
  end

  def can_use_webhooks?
    explicit_flag = explicit_feature_value_from_plan?(:webhooks, :webhook, :webhook_access)
    return explicit_flag unless explicit_flag.nil?

    return true if intent_enterprise?

    feature_enabled_from_plan?(:webhooks, :webhook, :webhook_access, include_defaults: true) == true
  end

  def max_intent_history_days
    case intent_tier
    when 'enterprise' then 90
    when 'pro' then 30
    else 7
    end
  end

  # ============================================================================
  # Comparador Comercial e Perfil de Comparação (Contrato Unificado de 14 Critérios)
  # ============================================================================
  store_accessor :intent_features,
                 :quote_turnaround,
                 :technical_visit,
                 :financing_availability,
                 :installation_terms,
                 :maintenance_availability,
                 :after_sales_support,
                 :installation_team,
                 :system_monitoring,
                 :warranty_confirmed

  def payment_methods=(value)
    if value.is_a?(Array)
      super(value.reject(&:blank?).join(', '))
    else
      super(value)
    end
  end

  def comparison_profile
    parsed_payments = if payment_methods.is_a?(Array)
                        payment_methods
                      elsif payment_methods.present?
                        payment_methods.to_s.split(',').map(&:strip).reject(&:blank?)
                      else
                        []
                      end

    parsed_services = if services_offered.is_a?(Array)
                        services_offered
                      elsif services_offered.present?
                        services_offered.to_s.split(',').map(&:strip).reject(&:blank?)
                      else
                        []
                      end

    is_confirmed = [true, 'true', 1, '1'].include?(warranty_confirmed)
    w_years = if is_confirmed
                warranty_years.presence || installation_warranty_years.presence
              else
                warranty_years.presence
              end

    {
      quote_turnaround: quote_turnaround.presence,
      technical_visit: technical_visit.presence,
      payment_methods: parsed_payments,
      financing_availability: financing_availability.presence || (respond_to?(:financing_enabled?) && financing_enabled? ? 'available' : nil),
      installation_terms: installation_terms.presence,
      maintenance_availability: maintenance_availability.presence,
      after_sales_support: after_sales_support.presence || (respond_to?(:post_sales_support?) && post_sales_support? ? 'offered' : nil),
      installation_team: installation_team.presence,
      system_monitoring: system_monitoring.presence,
      services_offered: parsed_services,
      warranty_years: w_years,
      warranty_confirmed: is_confirmed
    }
  end

  def proposal_setting_or_default
    proposal_setting || build_proposal_setting(company_id: id)
  end

  # ============================================================================
  # Track Your Prospects — Outbound Destination Security (Anti-Open-Redirect)
  # ============================================================================
  def authorized_outbound_origins
    origins = []

    [website, cta_primary_url, cta_secondary_url].compact.each do |raw_url|
      uri = URI.parse(raw_url.to_s.strip) rescue nil
      next unless uri && %w[http https].include?(uri.scheme&.downcase) && uri.host.present?

      port_suffix = (uri.port == uri.default_port ? '' : ":#{uri.port}")
      origins << "#{uri.scheme.downcase}://#{uri.host.downcase}#{port_suffix}"
    end

    if sales_tracking_site&.allowed_origins.is_a?(Array)
      origins.concat(sales_tracking_site.allowed_origins.map(&:to_s).map(&:downcase))
    end

    origins.uniq
  end

  def valid_outbound_url?(candidate_url)
    return false if candidate_url.blank?

    uri = URI.parse(candidate_url.to_s.strip)
    return false unless uri && %w[http https].include?(uri.scheme&.downcase) && uri.host.present?
    return false if uri.userinfo.present?

    candidate_origin = "#{uri.scheme.downcase}://#{uri.host.downcase}#{uri.port == uri.default_port ? '' : ":#{uri.port}"}"
    authorized_outbound_origins.any? { |auth_origin| candidate_origin.casecmp?(auth_origin) }
  rescue URI::InvalidURIError
    false
  end

  def resolve_outbound_destination(destination_type: 'website', custom_url: nil)
    if custom_url.present?
      return custom_url.strip if valid_outbound_url?(custom_url)

      return nil
    end

    target = case destination_type.to_s
             when 'cta_primary'
               cta_primary_url.presence || website.presence
             when 'cta_secondary'
               cta_secondary_url.presence || website.presence
             else
               website.presence || cta_primary_url.presence || cta_secondary_url.presence
             end

    return nil if target.blank?

    valid_outbound_url?(target) ? target.strip : nil
  end
end

