# frozen_string_literal: true

module Search
  class CompanyResultSerializer
    include Rails.application.routes.url_helpers
    include CompanyBadgesSerialization

    MINIMAL_FEATURE_KEYS = %w[custom_ctas whatsapp_contact_button p2p_chat].freeze

    def initialize(company)
      @company = company
    end

    def as_json(*)
      {
        id: company.id,
        name: company.name,
        slug: company.slug,
        description: company.description,
        website: company.website,
        phone: company.phone,
        whatsapp: company.whatsapp_contact_button_enabled? ? company.whatsapp : nil,
        state: company.state,
        city: company.city,
        address: company.address,
        latitude: company.latitude,
        longitude: company.longitude,
        distance_km: safe_distance_km,
        featured: company.featured,
        verified: company.verified,
        sponsored: company.sponsored,
        active_admin: company.active_admin,
        p2p_chat_enabled: company.p2p_chat_enabled,
        cta_whatsapp_enabled: company.whatsapp_contact_button_enabled?,
        cta_whatsapp_url: company.whatsapp_contact_url,
        whatsapp_enabled: company.whatsapp_contact_button_enabled?,
        whatsapp_url: company.whatsapp_contact_url,
        has_paid_plan: paid?,
        quote_cta_enabled: company.quote_cta_enabled?,
        rating_avg: company.rating_avg,
        average_rating: company.rating_avg,
        rating_count: company.rating_count,
        reviews_count: company.rating_count,
        total_reviews: company.rating_count,
        logo_url: attachment_url(company.logo),
        banner_url: custom_banner_url,
        badges: badges,
        recognitions: recognitions,
        identity: identity_payload,
        commercial_status: company.commercial_status,
        distribution: company.distribution,
        category_info: category_info,
        categories: categories,
        feature_access: feature_access
      }
    end

    private

    def identity_payload
      primary_cat = company.primary_category
      status = company.business_verification_status.presence || (company.verified ? 'verified' : 'unverified')
      {
        name: company.name,
        slug: company.slug,
        logo_url: attachment_url(company.logo),
        primary_category: primary_cat && { id: primary_cat.id, name: primary_cat.name, slug: primary_cat.seo_url },
        verification: {
          status: status,
          verified: status == 'verified',
          verified_at: company.business_verified_at,
          method: company.business_verification_method
        }
      }
    end

    attr_reader :company

    def paid?
      company.respond_to?(:has_paid_plan?) && company.has_paid_plan?
    end

    def custom_banner_url
      return nil unless company.respond_to?(:custom_banner_entitled?) && company.custom_banner_entitled?

      attachment_url(company.banner)
    end

    def object
      company
    end

    def categories
      category_records.map do |category|
        {
          id: category.id,
          name: category.name,
          seo_url: category.seo_url
        }
      end
    rescue StandardError => e
      Rails.logger.warn(
        '[Search::CompanyResultSerializer] categories failed ' \
        "company=#{company.id}: #{e.class}: #{e.message}"
      )
      []
    end

    def category_info
      categories.first
    end

    def category_records
      @category_records ||= if company.association(:categories).loaded?
                              company.categories.to_a
                            else
                              company.categories.limit(3).to_a
                            end
    end

    def feature_access
      is_quote = company.respond_to?(:quote_feature_enabled?) && company.quote_feature_enabled?
      is_whatsapp = company.respond_to?(:whatsapp_contact_button_entitled?) && company.whatsapp_contact_button_entitled?
      is_p2p = company.try(:p2p_chat_enabled) == true
      {
        'custom_ctas' => {
          'state' => is_quote ? 'enabled' : 'locked',
          'value' => is_quote
        },
        'whatsapp_contact_button' => {
          'state' => is_whatsapp ? 'enabled' : 'locked',
          'value' => is_whatsapp
        },
        'p2p_chat' => {
          'state' => is_p2p ? 'enabled' : 'locked',
          'value' => is_p2p
        }
      }
    rescue StandardError => e
      Rails.logger.warn(
        '[Search::CompanyResultSerializer] feature_access failed ' \
        "company=#{company.id}: #{e.class}: #{e.message}"
      )
      {}
    end

    def safe_distance_km
      value = company.try(:distance_km)
      value.respond_to?(:round) ? value.round(1) : value
    rescue StandardError
      nil
    end

    def attachment_url(attachment)
      return nil unless attachment&.attached?

      options = Rails.application.routes.default_url_options.dup
      options[:port] = 3001 if Rails.env.development? && options[:host] == 'localhost'

      rails_storage_proxy_url(attachment, options)
    rescue StandardError => e
      Rails.logger.warn(
        '[Search::CompanyResultSerializer] attachment failed ' \
        "company=#{company.id}: #{e.class}: #{e.message}"
      )
      nil
    end
  end
end
