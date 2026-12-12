# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[7.0].define(version: 2026_12_12_160000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "btree_gin"
  enable_extension "pg_trgm"
  enable_extension "pgcrypto"
  enable_extension "plpgsql"
  enable_extension "unaccent"

  create_table "achievement_badges", force: :cascade do |t|
    t.string "slug", null: false
    t.string "name", null: false
    t.text "description", null: false
    t.string "category", default: "community", null: false
    t.string "tier", default: "bronze", null: false
    t.integer "points_xp", default: 0, null: false
    t.string "metric_key", null: false
    t.integer "threshold", default: 1, null: false
    t.string "action_enum", default: "view", null: false
    t.string "earned_asset_path", null: false
    t.string "locked_asset_path", null: false
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.boolean "revocable", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["active", "position"], name: "index_achievement_badges_on_active_and_position"
    t.index ["slug"], name: "index_achievement_badges_on_slug", unique: true
  end

  create_table "achievement_ledger", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "achievement_badge_id", null: false
    t.string "kind", null: false
    t.integer "xp_delta", null: false
    t.string "idempotency_key", null: false
    t.bigint "admin_user_id"
    t.text "reason"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["achievement_badge_id"], name: "index_achievement_ledger_on_achievement_badge_id"
    t.index ["idempotency_key"], name: "index_achievement_ledger_on_idempotency_key", unique: true
    t.index ["user_id", "created_at"], name: "index_achievement_ledger_on_user_id_and_created_at"
    t.index ["user_id"], name: "index_achievement_ledger_on_user_id"
  end

  create_table "action_text_rich_texts", force: :cascade do |t|
    t.string "name", null: false
    t.text "body"
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["record_type", "record_id", "name"], name: "index_action_text_rich_texts_uniqueness", unique: true
  end

  create_table "active_admin_comments", force: :cascade do |t|
    t.string "namespace"
    t.text "body"
    t.string "resource_type"
    t.bigint "resource_id"
    t.string "author_type"
    t.bigint "author_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["author_type", "author_id"], name: "index_active_admin_comments_on_author"
    t.index ["namespace"], name: "index_active_admin_comments_on_namespace"
    t.index ["resource_type", "resource_id"], name: "index_active_admin_comments_on_resource"
  end

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "admin_users", force: :cascade do |t|
    t.string "email", default: "", null: false
    t.string "encrypted_password", default: "", null: false
    t.string "reset_password_token"
    t.datetime "reset_password_sent_at"
    t.datetime "remember_created_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "avatar_uploaded_at"
    t.string "name"
    t.text "bio"
    t.string "two_factor_secret"
    t.text "two_factor_recovery_codes"
    t.boolean "two_factor_enabled", default: false, null: false
    t.string "billing_role", comment: "Papel de billing: nil=leitura, support, finance, super_admin"
    t.bigint "mission_control_otp_consumed_at"
    t.string "otp_secret"
    t.integer "consumed_timestep"
    t.boolean "otp_required_for_login", default: false, null: false
    t.index ["billing_role"], name: "index_admin_users_on_billing_role", where: "(billing_role IS NOT NULL)"
    t.index ["email"], name: "index_admin_users_on_email", unique: true
    t.index ["reset_password_token"], name: "index_admin_users_on_reset_password_token", unique: true
  end

  create_table "analytics_event_dedup", primary_key: "event_id", id: :text, force: :cascade do |t|
    t.datetime "inserted_at", default: -> { "now()" }, null: false
    t.text "occurrence_key"
    t.index ["inserted_at"], name: "index_analytics_event_dedup_on_inserted_at"
    t.index ["occurrence_key"], name: "idx_analytics_event_dedup_occurrence_key", unique: true, where: "(occurrence_key IS NOT NULL)"
  end

  create_table "analytics_events", force: :cascade do |t|
    t.integer "company_id", null: false
    t.integer "user_id"
    t.string "event_type", null: false
    t.json "metadata", default: {}, null: false
    t.datetime "tracked_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "event_id"
    t.string "action"
    t.integer "duration_ms"
    t.string "element_id"
    t.string "element_type"
    t.integer "position_x"
    t.integer "position_y"
    t.integer "viewport_width"
    t.integer "viewport_height"
    t.string "anonymous_id"
    t.jsonb "context", default: {}
    t.bigint "brand_id"
    t.string "brand_slug"
    t.string "app_key"
    t.index ["action"], name: "index_analytics_events_on_action"
    t.index ["anonymous_id"], name: "index_analytics_events_on_anonymous_id"
    t.index ["app_key", "tracked_at"], name: "index_analytics_events_on_app_key_time"
    t.index ["brand_id", "event_type", "tracked_at"], name: "index_analytics_events_on_brand_event_time"
    t.index ["brand_id", "tracked_at"], name: "index_analytics_events_on_brand_time"
    t.index ["company_id", "action"], name: "idx_analytics_company_action", where: "(company_id IS NOT NULL)"
    t.index ["company_id", "event_type", "created_at"], name: "idx_analytics_company_event_time"
    t.index ["company_id", "event_type", "tracked_at"], name: "index_analytics_events_company_event_time"
    t.index ["company_id", "tracked_at"], name: "index_analytics_events_on_company_id_and_tracked_at"
    t.index ["element_type"], name: "index_analytics_events_on_element_type"
    t.index ["event_id"], name: "index_analytics_events_on_event_id", unique: true
    t.index ["event_type", "action"], name: "index_analytics_events_on_event_type_and_action"
    t.index ["event_type", "tracked_at"], name: "index_analytics_events_on_event_type_and_tracked_at"
  end

  create_table "analytics_processing_state", primary_key: "pipeline_name", id: :text, force: :cascade do |t|
    t.datetime "last_processed_at", null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
  end

  create_table "analytics_reconciliations", force: :cascade do |t|
    t.integer "company_id", null: false
    t.date "day", null: false
    t.string "metric_name", null: false
    t.integer "canonical_value", default: 0
    t.integer "observed_value", default: 0
    t.integer "delta_abs", default: 0
    t.decimal "delta_percent", precision: 10, scale: 4, default: "0.0"
    t.string "status", default: "ok"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "day", "metric_name"], name: "idx_analytics_recon_unique", unique: true
    t.index ["day"], name: "index_analytics_reconciliations_on_day"
    t.index ["status"], name: "index_analytics_reconciliations_on_status"
  end

  create_table "anonymous_sessions", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "anonymous_id", null: false
    t.bigint "user_id"
    t.bigint "company_id"
    t.string "ip_hash"
    t.string "user_agent_hash"
    t.string "device_fingerprint"
    t.string "device_type"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.string "utm_content"
    t.string "referrer_domain"
    t.string "landing_page"
    t.string "exit_page"
    t.string "country_code"
    t.string "region"
    t.string "city"
    t.string "timezone"
    t.jsonb "visited_company_ids", default: []
    t.jsonb "visited_pages", default: []
    t.integer "pageviews_count", default: 0
    t.integer "session_duration_sec", default: 0
    t.datetime "first_seen_at"
    t.datetime "last_seen_at"
    t.string "status", default: "anonymous"
    t.datetime "identified_at"
    t.jsonb "stitch_metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["anonymous_id"], name: "index_anonymous_sessions_on_anonymous_id", unique: true
    t.index ["company_id"], name: "index_anonymous_sessions_on_company_id"
    t.index ["first_seen_at"], name: "index_anonymous_sessions_on_first_seen_at"
    t.index ["ip_hash", "user_agent_hash"], name: "idx_anon_sessions_fingerprint"
    t.index ["last_seen_at"], name: "index_anonymous_sessions_on_last_seen_at"
    t.index ["status"], name: "index_anonymous_sessions_on_status"
    t.index ["user_id"], name: "index_anonymous_sessions_on_user_id"
    t.index ["visited_company_ids"], name: "index_anonymous_sessions_on_visited_company_ids", using: :gin
  end

  create_table "articles", force: :cascade do |t|
    t.string "title"
    t.text "content"
    t.bigint "category_id", null: false
    t.bigint "product_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.boolean "sponsored", default: false
    t.string "sponsored_label"
    t.string "slug"
    t.text "excerpt"
    t.string "meta_title"
    t.string "meta_description"
    t.datetime "published_at"
    t.string "status"
    t.boolean "featured"
    t.integer "views_count"
    t.bigint "author_id"
    t.string "seo_title"
    t.text "seo_description"
    t.string "seo_keywords"
    t.index ["author_id"], name: "index_articles_on_author_id"
    t.index ["category_id"], name: "index_articles_on_category_id"
    t.index ["company_id", "sponsored"], name: "index_articles_on_company_sponsored"
    t.index ["company_id"], name: "index_articles_on_company_id"
    t.index ["created_at"], name: "index_articles_on_created_at"
    t.index ["id"], name: "index_articles_on_sponsored_true", where: "(sponsored = true)"
    t.index ["product_id"], name: "index_articles_on_product_id"
    t.index ["slug"], name: "index_articles_on_slug"
  end

  create_table "articles_companies", id: false, force: :cascade do |t|
    t.bigint "article_id", null: false
    t.bigint "company_id", null: false
  end

  create_table "badges", force: :cascade do |t|
    t.string "name"
    t.text "description"
    t.integer "position"
    t.integer "year"
    t.string "edition"
    t.string "image"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "active", default: true, null: false
    t.string "category_label"
    t.string "public_slug"
    t.index ["public_slug"], name: "index_badges_on_public_slug", unique: true
  end

  create_table "banner_addon_subscriptions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "banner_id"
    t.bigint "banner_addon_id", null: false
    t.bigint "legacy_source_id"
    t.string "legacy_migration_status"
    t.integer "price_paid_cents", null: false
    t.integer "discount_cents", default: 0, null: false
    t.datetime "starts_at"
    t.datetime "ends_at"
    t.string "status", default: "pending_payment", null: false
    t.string "payment_provider"
    t.string "payment_reference"
    t.datetime "activated_at"
    t.datetime "cancelled_at"
    t.jsonb "addon_snapshot", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "checkout_session_id"
    t.string "idempotency_key"
    t.text "checkout_url"
    t.index ["banner_addon_id"], name: "index_banner_addon_subscriptions_on_banner_addon_id"
    t.index ["banner_id"], name: "index_banner_addon_subscriptions_on_banner_id"
    t.index ["checkout_session_id"], name: "index_banner_addon_subscriptions_on_checkout_session_id"
    t.index ["company_id", "idempotency_key"], name: "idx_banner_addon_subscriptions_idempotency", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["company_id"], name: "index_banner_addon_subscriptions_on_company_id"
    t.index ["ends_at"], name: "index_banner_addon_subscriptions_on_ends_at"
    t.index ["payment_reference"], name: "index_banner_addon_subscriptions_on_payment_reference"
    t.index ["status"], name: "index_banner_addon_subscriptions_on_status"
    t.check_constraint "ends_at > starts_at", name: "ck_banner_addon_subs_valid_dates"
  end

  create_table "banner_addons", force: :cascade do |t|
    t.string "name", null: false
    t.string "code", null: false
    t.text "description"
    t.integer "price_cents", default: 0, null: false
    t.integer "promotional_price_cents"
    t.string "currency", default: "BRL", null: false
    t.integer "duration_days", default: 30, null: false
    t.string "category"
    t.jsonb "benefits", default: [], null: false
    t.jsonb "rules", default: {}, null: false
    t.boolean "is_active", default: true, null: false
    t.boolean "stackable", default: false, null: false
    t.boolean "automatic_application", default: false, null: false
    t.integer "priority_boost", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category"], name: "index_banner_addons_on_category"
    t.index ["code"], name: "index_banner_addons_on_code", unique: true
    t.index ["is_active"], name: "index_banner_addons_on_is_active"
  end

  create_table "banner_audit_logs", force: :cascade do |t|
    t.string "auditable_type", null: false
    t.bigint "auditable_id", null: false
    t.string "actor_type"
    t.bigint "actor_id"
    t.string "source"
    t.string "action", null: false
    t.jsonb "changes_json", default: {}, null: false
    t.jsonb "metadata_json", default: {}, null: false
    t.string "reason"
    t.string "ip_address"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["action"], name: "index_banner_audit_logs_on_action"
    t.index ["actor_type", "actor_id"], name: "index_banner_audit_logs_on_actor"
    t.index ["auditable_type", "auditable_id"], name: "index_banner_audit_logs_on_auditable"
    t.index ["source"], name: "index_banner_audit_logs_on_source"
  end

  create_table "banner_daily_stats", force: :cascade do |t|
    t.bigint "banner_id", null: false
    t.date "day", null: false
    t.integer "views_count", default: 0, null: false
    t.integer "clicks_count", default: 0, null: false
    t.decimal "ctr", default: "0.0", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "leads_count", default: 0, null: false
    t.integer "cost_cents", default: 0, null: false
    t.index ["banner_id", "day"], name: "index_banner_daily_stats_on_banner_id_and_day", unique: true
    t.index ["banner_id"], name: "index_banner_daily_stats_on_banner_id"
  end

  create_table "banner_events", force: :cascade do |t|
    t.bigint "banner_id", null: false
    t.bigint "company_id"
    t.string "event_type", null: false
    t.string "ip_hash"
    t.string "user_agent_hash"
    t.string "referrer"
    t.json "utm_json", default: {}, null: false
    t.json "metadata_json", default: {}, null: false
    t.datetime "tracked_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "event_key"
    t.string "page_path"
    t.string "slot_key"
    t.string "placement"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.string "utm_term"
    t.string "utm_content"
    t.string "delivery_id"
    t.string "impression_instance_id"
    t.string "click_instance_id"
    t.boolean "valid_for_reporting", default: true, null: false
    t.integer "fraud_score", default: 0, null: false
    t.string "discard_reason"
    t.index ["banner_id", "event_type", "placement"], name: "index_banner_events_on_banner_id_and_event_type_and_placement"
    t.index ["banner_id", "event_type", "tracked_at"], name: "idx_banner_events_analytics", order: { tracked_at: :desc }
    t.index ["banner_id"], name: "index_banner_events_on_banner_id"
    t.index ["click_instance_id"], name: "idx_banner_events_click_instance", unique: true, where: "(((event_type)::text = 'click'::text) AND (click_instance_id IS NOT NULL))"
    t.index ["company_id"], name: "index_banner_events_on_company_id"
    t.index ["delivery_id"], name: "index_banner_events_on_delivery_id"
    t.index ["event_key"], name: "index_banner_events_on_event_key", unique: true, where: "(event_key IS NOT NULL)"
    t.index ["event_type"], name: "index_banner_events_on_event_type"
    t.index ["impression_instance_id"], name: "idx_banner_events_impression_instance", unique: true, where: "(((event_type)::text = 'impression'::text) AND (impression_instance_id IS NOT NULL))"
    t.index ["tracked_at", "banner_id", "event_type"], name: "idx_banner_events_reporting_window", where: "(valid_for_reporting = true)"
    t.index ["tracked_at"], name: "index_banner_events_on_tracked_at"
    t.index ["valid_for_reporting"], name: "index_banner_events_on_valid_for_reporting"
  end

  create_table "banner_globals", force: :cascade do |t|
    t.string "title", null: false
    t.string "link", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "banner_offers", force: :cascade do |t|
    t.string "name", null: false
    t.integer "price_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.integer "duration_days", default: 30, null: false
    t.json "rules_json", default: {}, null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["active"], name: "index_banner_offers_on_active"
  end

  create_table "banner_subscriptions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "banner_offer_id", null: false
    t.string "status", default: "pending_payment", null: false
    t.datetime "starts_at"
    t.datetime "ends_at"
    t.string "provider"
    t.string "checkout_session_id"
    t.string "payment_reference"
    t.datetime "activated_at"
    t.datetime "canceled_at"
    t.string "failure_reason"
    t.json "metadata_json", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["banner_offer_id"], name: "index_banner_subscriptions_on_banner_offer_id"
    t.index ["checkout_session_id"], name: "index_banner_subscriptions_on_checkout_session_id"
    t.index ["company_id", "status"], name: "idx_banner_subs_company_active", where: "((status)::text = 'active'::text)"
    t.index ["company_id"], name: "index_banner_subscriptions_on_company_id"
    t.index ["payment_reference"], name: "index_banner_subscriptions_on_payment_reference"
    t.index ["status", "created_at"], name: "index_banner_subscriptions_on_status_and_created_at"
    t.index ["status"], name: "index_banner_subscriptions_on_status"
    t.check_constraint "created_at <= ends_at", name: "ck_banner_subs_valid_dates"
  end

  create_table "banners", force: :cascade do |t|
    t.string "title"
    t.string "image_url"
    t.string "link"
    t.boolean "active", default: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "category_id"
    t.boolean "sponsored", default: false
    t.string "banner_type"
    t.string "position"
    t.datetime "start_date"
    t.datetime "end_date"
    t.bigint "company_id"
    t.string "moderation_status", default: "draft"
    t.integer "priority", default: 100
    t.string "slot_key"
    t.bigint "approved_by_admin_user_id"
    t.datetime "approved_at"
    t.text "rejected_reason"
    t.integer "width"
    t.integer "height"
    t.string "target_states", default: [], array: true
    t.string "target_cities", default: [], array: true
    t.string "alt_text"
    t.bigint "financial_institution_id"
    t.bigint "financing_option_id"
    t.string "headline", limit: 110
    t.text "subtitle"
    t.string "cta_label", limit: 36
    t.string "cta_href", limit: 2048
    t.boolean "cta_enabled", default: true, null: false
    t.string "theme", default: "dark", null: false
    t.string "cta_variant", default: "solar_yellow", null: false
    t.string "hero_background_color", limit: 7
    t.string "hero_text_color", limit: 7
    t.string "cta_background_color", limit: 7
    t.string "cta_text_color", limit: 7
    t.string "overlay_variant", default: "left_soft", null: false
    t.string "creative_mode", default: "photo_with_html", null: false
    t.integer "object_position_desktop_x", default: 50, null: false
    t.integer "object_position_desktop_y", default: 50, null: false
    t.integer "object_position_mobile_x", default: 50, null: false
    t.integer "object_position_mobile_y", default: 50, null: false
    t.boolean "whole_banner_clickable", default: false, null: false
    t.integer "creative_version", default: 1, null: false
    t.index ["active", "moderation_status", "position"], name: "idx_banners_active_approved", where: "((active = true) AND ((moderation_status)::text = 'approved'::text))"
    t.index ["approved_by_admin_user_id"], name: "index_banners_on_approved_by_admin_user_id"
    t.index ["category_id"], name: "index_banners_on_category_id"
    t.index ["company_id"], name: "index_banners_on_company_id"
    t.index ["end_date"], name: "index_banners_on_end_date"
    t.index ["financial_institution_id"], name: "index_banners_on_financial_institution_id"
    t.index ["financing_option_id"], name: "index_banners_on_financing_option_id"
    t.index ["moderation_status"], name: "index_banners_on_moderation_status"
    t.index ["priority", "sponsored", "created_at"], name: "idx_banners_priority_order", where: "((active = true) AND ((moderation_status)::text = 'approved'::text))"
    t.index ["priority"], name: "index_banners_on_priority"
    t.index ["slot_key"], name: "index_banners_on_slot_key"
    t.index ["start_date", "end_date"], name: "idx_banners_date_range", where: "(active = true)"
    t.index ["start_date"], name: "index_banners_on_start_date"
  end

  create_table "banners_categories", id: false, force: :cascade do |t|
    t.bigint "banner_id", null: false
    t.bigint "category_id", null: false
    t.index ["banner_id", "category_id"], name: "index_banners_categories_unique", unique: true
    t.index ["banner_id"], name: "index_banners_categories_on_banner_id"
    t.index ["category_id"], name: "index_banners_categories_on_category_id"
  end

  create_table "billing_admin_actions", force: :cascade do |t|
    t.bigint "admin_user_id", null: false, comment: "Admin que executou a ação"
    t.bigint "company_id", null: false, comment: "Empresa afetada pela ação"
    t.bigint "company_subscription_id", comment: "CompanySubscription afetada (nullable — pode não existir ainda)"
    t.string "action_type", null: false, comment: "Tipo da ação: sync_stripe|mark_enterprise|force_downgrade|cancel_at_period_end|emergency_reset|add_note|extend_trial|enterprise_lead_convert"
    t.text "justification", null: false, comment: "Justificativa obrigatória para toda ação manual"
    t.jsonb "metadata", default: {}, comment: "Dados contextuais da ação (reason, stripe_id, etc.)"
    t.datetime "performed_at", null: false, comment: "Timestamp da execução da ação"
    t.string "ip_address", comment: "IP do admin (do request HTTP)"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["action_type"], name: "index_billing_admin_actions_on_action_type"
    t.index ["admin_user_id", "performed_at"], name: "idx_billing_admin_actions_admin_time"
    t.index ["admin_user_id"], name: "index_billing_admin_actions_on_admin_user_id"
    t.index ["company_id", "performed_at"], name: "idx_billing_admin_actions_company_time"
    t.index ["company_id"], name: "index_billing_admin_actions_on_company_id"
    t.index ["performed_at"], name: "index_billing_admin_actions_on_performed_at"
  end

  create_table "billing_audit_logs", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "company_id", null: false
    t.integer "action"
    t.integer "plan_id"
    t.jsonb "metadata"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_billing_audit_logs_on_company_id"
    t.index ["user_id"], name: "index_billing_audit_logs_on_user_id"
  end

  create_table "billing_company_subscriptions", force: :cascade do |t|
    t.bigint "company_id", null: false, comment: "Empresa assinante"
    t.bigint "plan_id", null: false, comment: "Plano contratado (Free/Pro/Enterprise)"
    t.string "status", default: "incomplete", null: false, comment: "trialing|active|past_due|canceled|unpaid|incomplete|incomplete_expired|manual|paused|enterprise_lead"
    t.string "stripe_customer_id", comment: "Stripe Customer ID (cus_XXXX)"
    t.string "stripe_subscription_id", comment: "Stripe Subscription ID (sub_XXXX)"
    t.string "stripe_price_id", comment: "Stripe Price ID atual da subscription"
    t.datetime "current_period_start", comment: "Início do período atual (UTC)"
    t.datetime "current_period_end", comment: "Fim do período atual (UTC)"
    t.boolean "cancel_at_period_end", default: false, null: false, comment: "Cancelamento agendado para o fim do período"
    t.datetime "canceled_at", comment: "Timestamp do cancelamento efetivo"
    t.datetime "trial_start", comment: "Início do trial"
    t.datetime "trial_end", comment: "Fim do trial"
    t.text "last_payment_error", comment: "Motivo da última falha de pagamento (sem dados de cartão)"
    t.datetime "last_payment_error_at", comment: "Timestamp da última falha"
    t.datetime "last_synced_at", comment: "Último sync com Stripe"
    t.boolean "is_enterprise_manual", default: false, null: false, comment: "Conta Enterprise ativada manualmente (sem Stripe)"
    t.text "enterprise_notes", comment: "Notas do processo Enterprise (contrato, motivo, etc.)"
    t.text "admin_notes", comment: "Notas operacionais do admin (visível só internamente)"
    t.string "enterprise_lead_status", comment: "Status do lead Enterprise: new|contacted|qualified|converted|lost"
    t.jsonb "enterprise_lead_metadata", default: {}, comment: "Payload CRM-ready: tamanho da empresa, segmento, urgência, etc."
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["cancel_at_period_end"], name: "idx_billing_subs_cancel_at_period_end", where: "(cancel_at_period_end = true)"
    t.index ["company_id"], name: "idx_billing_subs_company_unique", unique: true
    t.index ["company_id"], name: "index_billing_company_subscriptions_on_company_id"
    t.index ["current_period_end"], name: "index_billing_company_subscriptions_on_current_period_end"
    t.index ["is_enterprise_manual"], name: "index_billing_company_subscriptions_on_is_enterprise_manual"
    t.index ["last_payment_error_at"], name: "idx_billing_subs_payment_failed", where: "(last_payment_error_at IS NOT NULL)"
    t.index ["plan_id"], name: "index_billing_company_subscriptions_on_plan_id"
    t.index ["status"], name: "index_billing_company_subscriptions_on_status"
    t.index ["stripe_customer_id"], name: "idx_billing_subs_stripe_customer_unique", unique: true, where: "(stripe_customer_id IS NOT NULL)"
    t.index ["stripe_subscription_id"], name: "idx_billing_subs_stripe_subscription_unique", unique: true, where: "(stripe_subscription_id IS NOT NULL)"
  end

  create_table "billing_stripe_events", force: :cascade do |t|
    t.string "stripe_event_id", null: false, comment: "ID do evento Stripe (evt_XXXX) — UNIQUE para idempotência"
    t.string "event_type", null: false, comment: "Tipo do evento (customer.subscription.created, etc.)"
    t.string "processing_status", default: "processing", null: false, comment: "processing|success|failed|skipped"
    t.text "error_message", comment: "Mensagem de erro se processing_status = failed"
    t.jsonb "raw_payload", default: {}, comment: "Payload do evento Stripe (filtrado para remover dados sensíveis)"
    t.datetime "processed_at", null: false, comment: "Quando o evento foi recebido para processamento"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["event_type"], name: "index_billing_stripe_events_on_event_type"
    t.index ["processed_at"], name: "index_billing_stripe_events_on_processed_at"
    t.index ["processing_status", "created_at"], name: "idx_billing_stripe_events_failed", where: "((processing_status)::text = 'failed'::text)"
    t.index ["processing_status"], name: "index_billing_stripe_events_on_processing_status"
    t.index ["stripe_event_id"], name: "idx_billing_stripe_events_unique", unique: true
  end

  create_table "brands", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.jsonb "aliases", default: [], null: false
    t.string "status", default: "active", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "featured", default: false, null: false
    t.integer "featured_position"
    t.string "partner_tier"
    t.index ["featured", "featured_position"], name: "index_brands_on_featured_and_position"
    t.index ["slug"], name: "index_brands_on_slug", unique: true
    t.index ["status"], name: "index_brands_on_status"
  end

  create_table "buyer_intent_activities", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id"
    t.string "anonymous_id"
    t.string "session_id", null: false
    t.string "signal_type", null: false
    t.string "signal_category", null: false
    t.integer "intent_weight", default: 1, null: false
    t.string "element_selector"
    t.string "element_type"
    t.string "page_path", null: false
    t.string "referrer_host"
    t.integer "duration_ms"
    t.jsonb "metadata", default: {}, null: false
    t.string "event_id", limit: 128
    t.string "ip_hash"
    t.string "user_agent"
    t.string "device_type"
    t.datetime "tracked_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["anonymous_id", "tracked_at"], name: "idx_intent_anon_time", where: "(anonymous_id IS NOT NULL)"
    t.index ["anonymous_id"], name: "index_buyer_intent_activities_on_anonymous_id"
    t.index ["company_id", "event_id"], name: "idx_buyer_intent_company_event_unique", unique: true, where: "(event_id IS NOT NULL)"
    t.index ["company_id", "signal_type", "tracked_at"], name: "idx_intent_company_signal_time"
    t.index ["company_id"], name: "index_buyer_intent_activities_on_company_id"
    t.index ["metadata"], name: "index_buyer_intent_activities_on_metadata", using: :gin
    t.index ["session_id"], name: "index_buyer_intent_activities_on_session_id"
    t.index ["signal_category"], name: "index_buyer_intent_activities_on_signal_category"
    t.index ["signal_type"], name: "index_buyer_intent_activities_on_signal_type"
    t.index ["tracked_at"], name: "index_buyer_intent_activities_on_tracked_at"
    t.index ["user_id"], name: "index_buyer_intent_activities_on_user_id"
  end

  create_table "campaign_reviews", force: :cascade do |t|
    t.bigint "product_id", null: false
    t.string "title"
    t.string "code"
    t.integer "member_id"
    t.string "share_code"
    t.integer "goal"
    t.integer "achieved"
    t.integer "debutants"
    t.integer "shares"
    t.string "prize"
    t.datetime "start_at"
    t.datetime "end_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.boolean "sponsored", default: false
    t.string "status", default: "draft"
    t.index ["company_id", "sponsored"], name: "index_campaign_reviews_on_company_sponsored"
    t.index ["company_id"], name: "index_campaign_reviews_on_company_id"
    t.index ["created_at"], name: "index_campaign_reviews_on_created_at"
    t.index ["id"], name: "index_campaign_reviews_on_sponsored_true", where: "(sponsored = true)"
    t.index ["product_id"], name: "index_campaign_reviews_on_product_id"
    t.index ["status"], name: "index_campaign_reviews_on_status"
    t.check_constraint "start_at IS NULL OR end_at IS NULL OR end_at >= start_at", name: "chk_campaign_reviews_period"
    t.check_constraint "status IS NULL OR (status::text = ANY (ARRAY['draft'::character varying::text, 'active'::character varying::text, 'finished'::character varying::text, 'canceled'::character varying::text]))", name: "campaign_reviews_status_allowed"
  end

  create_table "campaigns", force: :cascade do |t|
    t.string "name"
    t.text "description"
    t.date "start_date"
    t.date "end_date"
    t.decimal "budget"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.string "target_url"
    t.integer "priority", default: 0
    t.index ["company_id"], name: "index_campaigns_on_company_id"
  end

  create_table "catalog_ingestion_batches", force: :cascade do |t|
    t.uuid "run_id", null: false
    t.integer "sequence", null: false
    t.string "status", null: false
    t.bigint "actor_id", null: false
    t.text "reason", null: false
    t.integer "requested_limit", null: false
    t.datetime "started_at", null: false
    t.datetime "finished_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_catalog_ingestion_batches_on_actor_id"
    t.index ["run_id", "sequence"], name: "index_catalog_ingestion_batches_on_run_id_and_sequence", unique: true
    t.index ["run_id"], name: "index_catalog_ingestion_batches_on_run_id"
    t.check_constraint "requested_limit >= 1 AND requested_limit <= 100", name: "catalog_batches_limit_range"
    t.check_constraint "status::text = ANY (ARRAY['running'::character varying::text, 'completed'::character varying::text, 'partial'::character varying::text, 'interrupted'::character varying::text])", name: "catalog_batches_status_allowed"
  end

  create_table "catalog_ingestion_events", force: :cascade do |t|
    t.uuid "run_id", null: false
    t.bigint "batch_id"
    t.bigint "item_id"
    t.bigint "actor_id"
    t.string "action", null: false
    t.string "from_status"
    t.string "to_status"
    t.text "reason"
    t.string "correlation_id", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["actor_id"], name: "index_catalog_ingestion_events_on_actor_id"
    t.index ["batch_id"], name: "index_catalog_ingestion_events_on_batch_id"
    t.index ["correlation_id"], name: "index_catalog_ingestion_events_on_correlation_id"
    t.index ["item_id"], name: "index_catalog_ingestion_events_on_item_id"
    t.index ["run_id", "created_at"], name: "index_catalog_ingestion_events_on_run_id_and_created_at"
    t.index ["run_id"], name: "index_catalog_ingestion_events_on_run_id"
  end

  create_table "catalog_ingestion_items", force: :cascade do |t|
    t.uuid "run_id", null: false
    t.bigint "batch_id"
    t.integer "position", null: false
    t.string "source_id", null: false
    t.string "sku", null: false
    t.string "payload_sha256", limit: 64, null: false
    t.bigint "product_id"
    t.string "status", default: "pending", null: false
    t.boolean "created_by_run", default: false, null: false
    t.datetime "product_updated_at_snapshot"
    t.string "error_code"
    t.boolean "retryable", default: false, null: false
    t.integer "attempts", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["batch_id"], name: "index_catalog_ingestion_items_on_batch_id"
    t.index ["product_id"], name: "index_catalog_ingestion_items_on_product_id"
    t.index ["run_id", "position"], name: "index_catalog_ingestion_items_on_run_id_and_position", unique: true
    t.index ["run_id", "source_id"], name: "index_catalog_ingestion_items_on_run_id_and_source_id", unique: true
    t.index ["run_id", "status"], name: "index_catalog_ingestion_items_on_run_id_and_status"
    t.index ["run_id"], name: "index_catalog_ingestion_items_on_run_id"
    t.check_constraint "status::text <> 'created'::text OR product_id IS NOT NULL", name: "catalog_items_created_requires_product"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'created'::character varying::text, 'already_applied'::character varying::text, 'conflict'::character varying::text, 'failed'::character varying::text, 'rolled_back'::character varying::text, 'rollback_blocked'::character varying::text])", name: "catalog_items_status_allowed"
  end

  create_table "catalog_ingestion_runs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.string "source_system", null: false
    t.string "schema_version", null: false
    t.string "plan_sha256", limit: 64, null: false
    t.string "dataset_sha256", limit: 64, null: false
    t.string "template_schema_digest", limit: 64, null: false
    t.string "decisions_sha256", limit: 64
    t.string "environment_key", null: false
    t.string "status", null: false
    t.bigint "approved_by_id", null: false
    t.text "approval_reason", null: false
    t.datetime "approved_at", null: false
    t.jsonb "counters", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["approved_by_id"], name: "index_catalog_ingestion_runs_on_approved_by_id"
    t.index ["plan_sha256", "environment_key"], name: "idx_catalog_runs_plan_environment", unique: true
    t.check_constraint "status::text = ANY (ARRAY['approved'::character varying::text, 'applying'::character varying::text, 'partial'::character varying::text, 'completed'::character varying::text, 'failed'::character varying::text, 'rollback_pending'::character varying::text, 'rolled_back'::character varying::text, 'rollback_partial'::character varying::text])", name: "catalog_runs_status_allowed"
  end

  create_table "catalog_ingestion_wave_authorizations", force: :cascade do |t|
    t.uuid "run_id", null: false
    t.bigint "approver_id", null: false
    t.bigint "operator_id", null: false
    t.bigint "revoked_by_id"
    t.string "environment_key", null: false
    t.string "plan_sha256", limit: 64, null: false
    t.string "token_digest", limit: 64, null: false
    t.jsonb "source_ids", default: [], null: false
    t.jsonb "allowed_actions", default: ["apply", "resume"], null: false
    t.integer "use_count", default: 0, null: false
    t.datetime "expires_at", null: false
    t.datetime "claimed_at"
    t.datetime "revoked_at"
    t.datetime "last_used_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["approver_id"], name: "index_catalog_ingestion_wave_authorizations_on_approver_id"
    t.index ["operator_id"], name: "index_catalog_ingestion_wave_authorizations_on_operator_id"
    t.index ["revoked_by_id"], name: "index_catalog_ingestion_wave_authorizations_on_revoked_by_id"
    t.index ["run_id", "expires_at"], name: "idx_catalog_wave_authorizations_run_expiry"
    t.index ["run_id"], name: "index_catalog_ingestion_wave_authorizations_on_run_id"
    t.index ["token_digest"], name: "idx_catalog_wave_authorizations_token", unique: true
    t.check_constraint "jsonb_typeof(source_ids) = 'array'::text AND jsonb_array_length(source_ids) >= 1 AND jsonb_array_length(source_ids) <= 100", name: "catalog_wave_authorizations_source_count"
    t.check_constraint "use_count >= 0", name: "catalog_wave_authorizations_use_count"
  end

  create_table "catalog_source_identities", force: :cascade do |t|
    t.string "source_system", null: false
    t.string "source_id", null: false
    t.bigint "product_id", null: false
    t.string "fingerprint_sha256", limit: 64, null: false
    t.uuid "created_by_run_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_run_id"], name: "index_catalog_source_identities_on_created_by_run_id"
    t.index ["product_id"], name: "index_catalog_source_identities_on_product_id", unique: true
    t.index ["source_system", "source_id"], name: "idx_catalog_source_identity_unique", unique: true
  end

  create_table "categories", force: :cascade do |t|
    t.string "name"
    t.string "seo_url"
    t.string "seo_title"
    t.text "short_description"
    t.text "description"
    t.integer "parent_id"
    t.string "kind"
    t.string "status"
    t.boolean "featured", default: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "companies_count", default: 0
    t.integer "products_count", default: 0
    t.decimal "average_rating", precision: 3, scale: 2, default: "0.0"
    t.decimal "average_price", precision: 10, scale: 2, default: "0.0"
    t.integer "views_count", default: 0
    t.json "permissions_config"
    t.string "seo_keywords"
    t.text "seo_description"
    t.integer "lock_version", default: 0, null: false
    t.string "editorial_status", default: "published", null: false
    t.datetime "published_at"
    t.bigint "published_by_id"
    t.index ["average_price"], name: "index_categories_on_average_price"
    t.index ["average_rating"], name: "index_categories_on_average_rating"
    t.index ["companies_count"], name: "index_categories_on_companies_count"
    t.index ["parent_id"], name: "index_categories_on_parent_id"
    t.index ["seo_url"], name: "index_categories_on_seo_url", unique: true
    t.index ["views_count"], name: "index_categories_on_views_count"
  end

  create_table "categories_companies", id: false, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "category_id", null: false
    t.index ["category_id", "company_id"], name: "index_categories_companies_on_category_id_and_company_id"
    t.index ["company_id", "category_id"], name: "index_categories_companies_on_company_id_and_category_id"
  end

  create_table "categories_products", id: false, force: :cascade do |t|
    t.bigint "product_id", null: false
    t.bigint "category_id", null: false
    t.index ["category_id", "product_id"], name: "index_categories_products_on_category_id_and_product_id"
    t.index ["product_id", "category_id"], name: "index_categories_products_on_product_id_and_category_id"
  end

  create_table "category_editorial_revisions", force: :cascade do |t|
    t.bigint "category_id", null: false
    t.integer "version_number", null: false
    t.string "status", default: "draft", null: false
    t.jsonb "payload_json", default: {}, null: false
    t.text "source_notes"
    t.string "change_reason"
    t.bigint "created_by_id"
    t.bigint "reviewed_by_id"
    t.datetime "published_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "status"], name: "idx_category_editorial_revisions_cat_status"
    t.index ["category_id", "version_number"], name: "idx_category_editorial_revisions_cat_version", unique: true
    t.index ["category_id"], name: "index_category_editorial_revisions_on_category_id"
  end

  create_table "category_faqs", force: :cascade do |t|
    t.bigint "category_id", null: false
    t.string "question", null: false
    t.text "answer", null: false
    t.integer "position", default: 0, null: false
    t.string "status", default: "published", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "position"], name: "index_category_faqs_on_category_id_and_position"
    t.index ["category_id", "status"], name: "index_category_faqs_on_category_id_and_status"
    t.index ["category_id"], name: "index_category_faqs_on_category_id"
  end

  create_table "category_lead_wizards", force: :cascade do |t|
    t.bigint "category_id", null: false
    t.boolean "enabled", default: true, null: false
    t.string "template_key"
    t.integer "template_version", default: 1
    t.jsonb "schema", default: {}
    t.jsonb "thank_you_config", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_category_lead_wizards_on_category_id", unique: true
  end

  create_table "category_slug_redirects", force: :cascade do |t|
    t.bigint "category_id", null: false
    t.string "source_slug", null: false
    t.integer "http_status", default: 308, null: false
    t.string "reason"
    t.bigint "created_by_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "created_at"], name: "index_category_slug_redirects_on_category_and_created_at"
    t.index ["category_id"], name: "index_category_slug_redirects_on_category_id"
    t.index ["source_slug"], name: "index_category_slug_redirects_on_source_slug", unique: true
  end

  create_table "category_solution_types", force: :cascade do |t|
    t.bigint "category_id", null: false
    t.string "name", null: false
    t.string "slug", null: false
    t.text "short_description"
    t.text "description"
    t.string "visual_key"
    t.string "technology_family"
    t.string "speed_class"
    t.integer "position", default: 100, null: false
    t.boolean "active", default: true, null: false
    t.boolean "featured", default: false, null: false
    t.jsonb "attributes_json", default: {}, null: false
    t.jsonb "use_cases", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "active", "position"], name: "idx_cst_category_active_pos"
    t.index ["category_id", "slug"], name: "idx_cst_category_slug", unique: true
    t.index ["category_id"], name: "idx_cst_category"
  end

  create_table "chat_insights", force: :cascade do |t|
    t.string "insight_type", null: false
    t.string "vertical"
    t.string "city"
    t.string "state"
    t.string "title", null: false
    t.text "summary"
    t.integer "volume", default: 1
    t.float "confidence_score"
    t.date "source_period_start"
    t.date "source_period_end"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["city"], name: "index_chat_insights_on_city"
    t.index ["created_at"], name: "index_chat_insights_on_created_at"
    t.index ["insight_type", "created_at"], name: "index_chat_insights_on_insight_type_and_created_at"
    t.index ["insight_type", "vertical"], name: "index_chat_insights_on_insight_type_and_vertical"
    t.index ["insight_type"], name: "index_chat_insights_on_insight_type"
    t.index ["state"], name: "index_chat_insights_on_state"
    t.index ["vertical"], name: "index_chat_insights_on_vertical"
  end

  create_table "chat_lead_activities", force: :cascade do |t|
    t.bigint "chat_lead_id", null: false
    t.string "activity_type", null: false
    t.text "description"
    t.string "old_status"
    t.string "new_status"
    t.bigint "performed_by_id"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["activity_type"], name: "index_chat_lead_activities_on_activity_type"
    t.index ["chat_lead_id"], name: "index_chat_lead_activities_on_chat_lead_id"
    t.index ["created_at"], name: "index_chat_lead_activities_on_created_at"
  end

  create_table "chat_leads", force: :cascade do |t|
    t.bigint "chat_session_id", null: false
    t.string "name"
    t.string "email"
    t.string "phone"
    t.string "city"
    t.string "state"
    t.string "vertical"
    t.string "intent"
    t.string "project_type"
    t.decimal "monthly_bill", precision: 10, scale: 2
    t.integer "vehicle_count"
    t.string "solution_type"
    t.string "budget_range"
    t.string "urgency"
    t.string "decision_timeline"
    t.string "decision_role"
    t.string "property_type"
    t.string "company_size"
    t.integer "lead_score", default: 0, null: false
    t.string "lead_temperature", default: "frio", null: false
    t.string "sales_status", default: "new", null: false
    t.bigint "assigned_to_id"
    t.bigint "assigned_company_id"
    t.boolean "consent_given", default: false, null: false
    t.datetime "consent_given_at"
    t.string "source_page"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.text "summary"
    t.jsonb "pain_points", default: []
    t.jsonb "objections", default: []
    t.string "recommended_next_action"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "intent_score", default: 0
    t.integer "fit_score", default: 0
    t.jsonb "score_explanation", default: {}
    t.string "assignment_source"
    t.index ["assignment_source"], name: "index_chat_leads_on_assignment_source"
    t.index ["chat_session_id"], name: "index_chat_leads_on_chat_session_id", unique: true, where: "(chat_session_id IS NOT NULL)"
    t.index ["city"], name: "index_chat_leads_on_city"
    t.index ["consent_given"], name: "index_chat_leads_on_consent_given"
    t.index ["created_at"], name: "index_chat_leads_on_created_at"
    t.index ["intent"], name: "index_chat_leads_on_intent"
    t.index ["lead_score"], name: "index_chat_leads_on_lead_score"
    t.index ["lead_temperature", "created_at"], name: "index_chat_leads_on_lead_temperature_and_created_at"
    t.index ["lead_temperature"], name: "index_chat_leads_on_lead_temperature"
    t.index ["sales_status", "created_at"], name: "index_chat_leads_on_sales_status_and_created_at"
    t.index ["sales_status"], name: "index_chat_leads_on_sales_status"
    t.index ["source_page"], name: "index_chat_leads_on_source_page"
    t.index ["state"], name: "index_chat_leads_on_state"
    t.index ["utm_campaign"], name: "index_chat_leads_on_utm_campaign"
    t.index ["utm_source"], name: "index_chat_leads_on_utm_source"
    t.index ["vertical", "created_at"], name: "index_chat_leads_on_vertical_and_created_at"
    t.index ["vertical"], name: "index_chat_leads_on_vertical"
  end

  create_table "chat_messages", force: :cascade do |t|
    t.bigint "chat_session_id", null: false
    t.string "role", null: false
    t.text "content", null: false
    t.string "model"
    t.integer "token_count"
    t.integer "latency_ms"
    t.string "safety_status", default: "clean"
    t.string "intent_detected"
    t.integer "feedback"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "sender_id"
    t.string "client_message_id"
    t.index ["chat_session_id", "client_message_id"], name: "index_chat_messages_idempotency", unique: true, where: "(client_message_id IS NOT NULL)"
    t.index ["chat_session_id", "created_at"], name: "index_chat_messages_on_chat_session_id_and_created_at"
    t.index ["chat_session_id"], name: "index_chat_messages_on_chat_session_id"
    t.index ["created_at"], name: "index_chat_messages_on_created_at"
    t.index ["intent_detected"], name: "index_chat_messages_on_intent_detected"
    t.index ["role"], name: "index_chat_messages_on_role"
    t.index ["safety_status"], name: "index_chat_messages_on_safety_status"
    t.index ["sender_id"], name: "index_chat_messages_on_sender_id"
  end

  create_table "chat_sessions", force: :cascade do |t|
    t.string "visitor_id", null: false
    t.bigint "user_id"
    t.string "page_url"
    t.string "source_page"
    t.string "referrer"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.string "utm_term"
    t.string "utm_content"
    t.string "vertical"
    t.string "status", default: "active", null: false
    t.datetime "started_at", null: false
    t.datetime "ended_at"
    t.datetime "last_message_at"
    t.integer "message_count", default: 0, null: false
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.bigint "assigned_agent_id"
    t.string "mode", default: "bot_only", null: false
    t.string "inbox_status", default: "active", null: false
    t.integer "company_unread_count", default: 0, null: false
    t.datetime "human_requested_at"
    t.datetime "human_taken_over_at"
    t.datetime "last_customer_message_at"
    t.datetime "last_agent_message_at"
    t.datetime "archived_at"
    t.integer "lock_version", default: 0, null: false
    t.string "visitor_nonce"
    t.integer "access_token_version", default: 1, null: false
    t.index ["assigned_agent_id"], name: "index_chat_sessions_on_assigned_agent_id"
    t.index ["company_id", "company_unread_count"], name: "index_chat_sessions_company_unread"
    t.index ["company_id", "inbox_status", "last_message_at"], name: "index_chat_sessions_live_inbox"
    t.index ["company_id"], name: "index_chat_sessions_on_company_id"
    t.index ["created_at"], name: "index_chat_sessions_on_created_at"
    t.index ["source_page"], name: "index_chat_sessions_on_source_page"
    t.index ["status"], name: "index_chat_sessions_on_status"
    t.index ["user_id"], name: "index_chat_sessions_on_user_id"
    t.index ["utm_campaign"], name: "index_chat_sessions_on_utm_campaign"
    t.index ["utm_source"], name: "index_chat_sessions_on_utm_source"
    t.index ["vertical"], name: "index_chat_sessions_on_vertical"
    t.index ["visitor_id", "created_at"], name: "index_chat_sessions_on_visitor_id_and_created_at"
    t.index ["visitor_id"], name: "index_chat_sessions_on_visitor_id"
    t.index ["visitor_nonce"], name: "index_chat_sessions_on_visitor_nonce", unique: true
  end

  create_table "classified_topics", force: :cascade do |t|
    t.string "source_type", limit: 50
    t.bigint "source_id"
    t.string "vertical", limit: 20
    t.string "category"
    t.string "city"
    t.string "state"
    t.string "audience", limit: 20
    t.string "funnel_stage", limit: 20
    t.string "topic"
    t.string "sentiment", limit: 20
    t.string "urgency", limit: 20
    t.decimal "relevance_score", precision: 3, scale: 2
    t.decimal "lead_potential", precision: 3, scale: 2
    t.boolean "content_worthy", default: false
    t.jsonb "content_angles"
    t.boolean "ready_for_content", default: false
    t.datetime "processed_at"
    t.datetime "created_at", null: false
    t.index ["ready_for_content"], name: "index_classified_topics_on_ready_for_content", where: "(ready_for_content = true)"
    t.index ["urgency"], name: "index_classified_topics_on_urgency"
  end

  create_table "comments", force: :cascade do |t|
    t.bigint "post_id"
    t.bigint "user_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "commentable_type"
    t.bigint "commentable_id"
    t.bigint "parent_id"
    t.text "body"
    t.string "status", default: "active", null: false
    t.datetime "edited_at"
    t.datetime "deleted_at"
    t.index ["commentable_type", "commentable_id"], name: "index_comments_on_commentable"
    t.index ["parent_id"], name: "index_comments_on_parent_id"
    t.index ["post_id"], name: "index_comments_on_post_id"
    t.index ["status"], name: "index_comments_on_status"
    t.index ["user_id"], name: "index_comments_on_user_id"
  end

  create_table "companies", force: :cascade do |t|
    t.string "name", null: false
    t.text "description"
    t.string "website"
    t.string "phone"
    t.text "address"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "phone_alt"
    t.string "whatsapp"
    t.string "email_public"
    t.boolean "featured", default: false
    t.boolean "verified", default: false
    t.integer "reviews_count", default: 0
    t.string "cnpj"
    t.string "email"
    t.string "instagram"
    t.string "facebook"
    t.string "linkedin"
    t.string "working_hours"
    t.string "payment_methods"
    t.string "status", default: "active"
    t.text "certifications"
    t.string "cta_primary_label"
    t.string "cta_primary_type"
    t.string "cta_primary_url"
    t.string "cta_secondary_label"
    t.string "cta_secondary_type"
    t.string "cta_secondary_url"
    t.text "cta_whatsapp_template"
    t.string "cta_utm_source"
    t.string "cta_utm_medium"
    t.string "cta_utm_campaign"
    t.jsonb "ctas_json", default: {}
    t.integer "founded_year"
    t.integer "employees_count"
    t.decimal "rating_avg", precision: 3, scale: 2, default: "0.0"
    t.integer "rating_count", default: 0
    t.text "awards"
    t.text "partner_brands"
    t.text "coverage_states"
    t.text "coverage_cities"
    t.decimal "latitude", precision: 10, scale: 6
    t.decimal "longitude", precision: 10, scale: 6
    t.integer "minimum_ticket"
    t.integer "maximum_ticket"
    t.text "financing_options"
    t.string "response_time_sla"
    t.text "languages"
    t.string "state"
    t.string "city"
    t.jsonb "social_media", default: {}
    t.boolean "email_notifications_enabled", default: true, null: false
    t.datetime "last_digest_sent_at"
    t.jsonb "notification_preferences", default: {}
    t.jsonb "project_types", default: [], null: false
    t.jsonb "services_offered", default: [], null: false
    t.jsonb "whatsapp_button_style_json", default: {}, null: false
    t.boolean "cta_whatsapp_enabled", default: false, null: false
    t.string "cta_whatsapp_url"
    t.bigint "plan_id"
    t.string "plan_status", default: "inactive"
    t.string "whatsapp_url"
    t.boolean "whatsapp_enabled"
    t.boolean "quote_cta_enabled", default: true, null: false
    t.integer "cta_visibility_version", default: 0, null: false
    t.boolean "effect", default: false, null: false
    t.integer "profile_views_count", default: 0, null: false
    t.integer "cta_clicks_count", default: 0, null: false
    t.integer "whatsapp_clicks_count", default: 0, null: false
    t.string "moderation_status"
    t.datetime "submitted_at"
    t.datetime "approved_at"
    t.integer "approved_by_admin_user_id"
    t.text "rejected_reason"
    t.boolean "financing_enabled", default: false, null: false
    t.string "slug", null: false
    t.boolean "active_admin", default: false, null: false
    t.boolean "financing_tab_visible", default: false, null: false
    t.boolean "social_proof_enabled", default: false, null: false
    t.decimal "sector_rating_avg", precision: 4, scale: 2, default: "0.0", null: false
    t.integer "sector_rating_count", default: 0, null: false
    t.boolean "sector_ratings_enabled", default: false, null: false
    t.string "api_key"
    t.decimal "trust_score"
    t.integer "priority_score", default: 0, null: false
    t.boolean "sponsored", default: false, null: false
    t.jsonb "niche_tags", default: [], null: false
    t.integer "financing_partners_count", default: 0
    t.integer "company_members_count", default: 0
    t.integer "leads_count", default: 0
    t.string "ga4_property_id"
    t.datetime "ga4_last_sync"
    t.jsonb "engagement_metrics", default: {}
    t.string "intent_tier", default: "free", null: false
    t.jsonb "intent_features", default: {}
    t.string "seo_title"
    t.text "meta_description"
    t.string "segment", default: "installer", null: false
    t.integer "installation_warranty_years", default: 1
    t.jsonb "equipment_brands", default: []
    t.boolean "engineering_insurance", default: false
    t.jsonb "post_sales_capacity", default: []
    t.integer "delivered_projects_score", default: 0
    t.integer "warranty_years"
    t.boolean "post_sales_support"
    t.datetime "geocoded_at"
    t.string "geocoding_status", default: "pending"
    t.boolean "p2p_chat_enabled", default: false, null: false
    t.string "business_verification_status", default: "unverified", null: false
    t.datetime "business_verified_at"
    t.string "business_verification_method"
    t.integer "delivered_projects_count", default: 0, null: false
    t.integer "response_sla_minutes"
    t.datetime "operational_data_updated_at"
    t.text "seo_description"
    t.string "seo_keywords"
    t.bigint "primary_category_id"
    t.boolean "voice_review_cta_enabled", default: false, null: false
    t.string "country_code", limit: 2, default: "BR", null: false
    t.index "to_tsvector('portuguese'::regconfig, (((((((COALESCE(name, ''::character varying))::text || ' '::text) || COALESCE(description, ''::text)) || ' '::text) || (COALESCE(city, ''::character varying))::text) || ' '::text) || (COALESCE(state, ''::character varying))::text))", name: "index_companies_on_full_text_search", using: :gin
    t.index ["api_key"], name: "index_companies_on_api_key"
    t.index ["cnpj"], name: "index_companies_on_cnpj", unique: true, where: "(cnpj IS NOT NULL)"
    t.index ["country_code"], name: "index_companies_on_country_code"
    t.index ["created_at"], name: "index_companies_on_created_at"
    t.index ["cta_clicks_count"], name: "index_companies_on_cta_clicks_count"
    t.index ["cta_whatsapp_enabled"], name: "index_companies_on_cta_whatsapp_enabled"
    t.index ["effect"], name: "index_companies_on_effect"
    t.index ["email_notifications_enabled"], name: "index_companies_on_email_notifications_enabled"
    t.index ["featured"], name: "index_companies_on_featured_true", where: "(featured = true)"
    t.index ["financing_partners_count"], name: "index_companies_on_financing_partners_count"
    t.index ["ga4_property_id"], name: "index_companies_on_ga4_property_id", where: "(ga4_property_id IS NOT NULL)"
    t.index ["geocoding_status"], name: "index_companies_on_geocoding_status"
    t.index ["intent_tier"], name: "index_companies_on_intent_tier"
    t.index ["latitude", "longitude"], name: "index_companies_on_lat_lng", where: "((latitude IS NOT NULL) AND (longitude IS NOT NULL))"
    t.index ["leads_count"], name: "index_companies_on_leads_count"
    t.index ["niche_tags"], name: "index_companies_on_niche_tags", using: :gin
    t.index ["notification_preferences"], name: "index_companies_on_notification_preferences", using: :gin
    t.index ["plan_id"], name: "index_companies_on_plan_id"
    t.index ["plan_status"], name: "index_companies_on_plan_status"
    t.index ["primary_category_id"], name: "index_companies_on_primary_category_id"
    t.index ["priority_score"], name: "index_companies_on_priority_score"
    t.index ["profile_views_count"], name: "index_companies_on_profile_views_count"
    t.index ["project_types"], name: "index_companies_on_project_types_gin", using: :gin
    t.index ["reviews_count"], name: "index_companies_on_reviews_count"
    t.index ["sector_rating_avg"], name: "index_companies_on_sector_rating_avg", where: "(sector_rating_avg IS NOT NULL)"
    t.index ["segment"], name: "index_companies_on_segment"
    t.index ["seo_title"], name: "index_companies_on_seo_title"
    t.index ["services_offered"], name: "index_companies_on_services_offered", using: :gin
    t.index ["slug"], name: "index_companies_on_slug", unique: true
    t.index ["social_proof_enabled"], name: "index_companies_on_social_proof_enabled"
    t.index ["sponsored"], name: "index_companies_on_sponsored"
    t.index ["state", "city", "rating_avg"], name: "idx_companies_geo_rating"
    t.index ["state", "city"], name: "index_companies_on_state_and_city"
    t.index ["status", "active_admin"], name: "index_companies_on_status_and_active_admin"
    t.index ["status", "rating_avg", "reviews_count"], name: "idx_companies_ranking", order: { rating_avg: :desc, reviews_count: :desc }
    t.index ["status"], name: "index_companies_on_status"
    t.index ["verified"], name: "index_companies_on_verified_true", where: "(verified = true)"
    t.index ["whatsapp_clicks_count"], name: "index_companies_on_whatsapp_clicks_count"
    t.check_constraint "cnpj IS NULL OR length(cnpj::text) = 14 AND cnpj::text ~ '^[0-9]+$'::text", name: "ck_companies_valid_cnpj"
    t.check_constraint "email IS NULL OR email::text ~ '^[^@]+@[^@]+\\.[^@]+$'::text", name: "ck_companies_valid_email"
    t.check_constraint "status::text = ANY (ARRAY['active'::character varying::text, 'inactive'::character varying::text, 'pending'::character varying::text, 'blocked'::character varying::text])", name: "companies_status_allowed"
  end

  create_table "company_access_requests", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "company_id", null: false
    t.string "status", default: "pending", null: false
    t.text "message"
    t.text "admin_note"
    t.datetime "requested_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "reviewed_at"
    t.bigint "reviewed_by_admin_user_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "contact_email"
    t.string "contact_phone"
    t.index ["company_id"], name: "index_company_access_requests_on_company_id"
    t.index ["reviewed_by_admin_user_id"], name: "index_company_access_requests_on_reviewed_by_admin_user_id"
    t.index ["status"], name: "index_company_access_requests_on_status"
    t.index ["user_id", "company_id"], name: "index_company_access_requests_on_user_company_active", unique: true, where: "((status)::text = ANY (ARRAY[('pending'::character varying)::text, ('approved'::character varying)::text]))"
    t.index ["user_id"], name: "index_company_access_requests_on_user_id"
  end

  create_table "company_ai_assistants", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.boolean "enabled", default: false, null: false
    t.string "timezone", default: "America/Sao_Paulo", null: false
    t.string "greeting", default: "Olá! Como posso ajudar?", null: false
    t.jsonb "weekly_hours", default: {}, null: false
    t.jsonb "exceptions", default: {}, null: false
    t.bigint "active_version_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_ai_assistants_on_company_id", unique: true
  end

  create_table "company_ai_audit_events", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "company_ai_assistant_id", null: false
    t.bigint "actor_user_id"
    t.string "action", null: false
    t.bigint "workflow_version_id"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_ai_assistant_id"], name: "idx_company_ai_audit_assistant"
    t.index ["company_id"], name: "index_company_ai_audit_events_on_company_id"
  end

  create_table "company_ai_usage_entries", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "request_id", null: false
    t.string "state", default: "reserved", null: false
    t.integer "input_tokens", default: 0, null: false
    t.integer "output_tokens", default: 0, null: false
    t.decimal "cost_usd", precision: 12, scale: 6, default: "0.0", null: false
    t.string "model"
    t.datetime "settled_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_ai_usage_entries_on_company_id"
    t.index ["request_id"], name: "idx_company_ai_usage_idempotency", unique: true
    t.check_constraint "input_tokens >= 0 AND output_tokens >= 0 AND cost_usd >= 0::numeric", name: "company_ai_usage_nonnegative"
  end

  create_table "company_ai_workflow_versions", force: :cascade do |t|
    t.bigint "company_ai_assistant_id", null: false
    t.integer "version_number", null: false
    t.string "status", default: "draft", null: false
    t.jsonb "definition", default: {}, null: false
    t.datetime "published_at"
    t.bigint "created_by_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_ai_assistant_id", "version_number"], name: "idx_company_ai_versions_number", unique: true
    t.index ["company_ai_assistant_id"], name: "idx_company_ai_one_published", unique: true, where: "((status)::text = 'published'::text)"
    t.index ["company_ai_assistant_id"], name: "idx_company_ai_versions_owner"
  end

  create_table "company_anomaly_daily", primary_key: ["company_id", "day", "metric"], force: :cascade do |t|
    t.bigint "company_id", null: false
    t.date "day", null: false
    t.text "metric", null: false
    t.decimal "zscore", precision: 8, scale: 4, null: false
    t.boolean "flagged", null: false
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
    t.index ["company_id", "flagged"], name: "index_company_anomaly_daily_on_company_id_and_flagged"
  end

  create_table "company_badges", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "badge_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["badge_id"], name: "index_company_badges_on_badge_id"
    t.index ["company_id", "badge_id"], name: "index_company_badges_on_company_id_and_badge_id", unique: true
    t.index ["company_id"], name: "index_company_badges_on_company_id"
  end

  create_table "company_buttons", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "label"
    t.string "url"
    t.boolean "active", default: true
    t.integer "position"
    t.string "button_type"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_buttons_on_company_id"
  end

  create_table "company_category_capabilities", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "category_id", null: false
    t.bigint "category_solution_type_id"
    t.string "capability_type", null: false
    t.string "coverage_scope"
    t.jsonb "attributes_json", default: {}, null: false
    t.boolean "verified", default: false, null: false
    t.datetime "verified_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "curation_status", default: "verified", null: false
    t.string "service_delivery_mode", default: "field_service", null: false
    t.jsonb "evidence_json", default: {}, null: false
    t.bigint "curated_by_id"
    t.index ["category_id", "capability_type", "curation_status"], name: "idx_company_cat_capabilities_curation_lookup"
    t.index ["category_id", "capability_type"], name: "idx_ccc_category_capability"
    t.index ["category_id"], name: "idx_ccc_category"
    t.index ["category_solution_type_id"], name: "idx_ccc_solution"
    t.index ["company_id", "category_id", "category_solution_type_id", "capability_type"], name: "idx_ccc_company_category_solution_cap", unique: true
    t.index ["company_id"], name: "idx_ccc_company"
  end

  create_table "company_daily_stats", force: :cascade do |t|
    t.integer "company_id", null: false
    t.date "day", null: false
    t.integer "profile_views", default: 0, null: false
    t.integer "cta_clicks", default: 0, null: false
    t.integer "whatsapp_clicks", default: 0, null: false
    t.integer "leads", default: 0, null: false
    t.integer "reviews", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "email_clicks", default: 0, null: false
    t.integer "phone_clicks", default: 0, null: false
    t.integer "website_clicks", default: 0, null: false
    t.integer "unique_views", default: 0, null: false
    t.integer "returning_views", default: 0, null: false
    t.integer "quote_clicks", default: 0, null: false
    t.index ["company_id", "day"], name: "index_company_daily_stats_on_company_id_and_day", unique: true
    t.index ["day"], name: "index_company_daily_stats_on_day"
  end

  create_table "company_documents", force: :cascade do |t|
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "company_faqs", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "question", null: false
    t.text "answer", null: false
    t.integer "position", default: 0, null: false
    t.string "status", default: "published", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "views_count", default: 0, null: false
    t.integer "helpful_yes", default: 0, null: false
    t.integer "helpful_no", default: 0, null: false
    t.index ["company_id", "position"], name: "index_company_faqs_on_company_id_and_position"
    t.index ["company_id", "status"], name: "index_company_faqs_on_company_id_and_status"
    t.index ["company_id"], name: "index_company_faqs_on_company_id"
    t.index ["views_count"], name: "index_company_faqs_on_views_count"
  end

  create_table "company_feature_daily", primary_key: ["company_id", "day"], force: :cascade do |t|
    t.bigint "company_id", null: false
    t.date "day", null: false
    t.decimal "engagement_score", precision: 10, scale: 4, default: "0.0"
    t.decimal "lead_conversion_rate", precision: 5, scale: 4, default: "0.0"
    t.integer "review_velocity", default: 0
    t.decimal "unique_session_ratio", precision: 5, scale: 4, default: "0.0"
    t.datetime "updated_at", default: -> { "now()" }, null: false
    t.datetime "created_at", default: -> { "now()" }, null: false
  end

  create_table "company_feature_rolling_30d", primary_key: "company_id", force: :cascade do |t|
    t.datetime "computed_at", default: -> { "now()" }, null: false
    t.decimal "avg_engagement", precision: 10, scale: 4, default: "0.0"
    t.integer "total_leads", default: 0
    t.integer "total_views", default: 0
    t.decimal "conversion_trend", precision: 10, scale: 4, default: "0.0"
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
  end

  create_table "company_financing_offers", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "name", null: false
    t.string "offer_type"
    t.integer "term_months"
    t.decimal "interest_rate_monthly", precision: 8, scale: 4
    t.decimal "min_down_payment_percent", precision: 5, scale: 2
    t.integer "grace_months"
    t.string "amortization_type"
    t.text "notes"
    t.boolean "active", default: true, null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "active"], name: "index_company_financing_offers_on_company_id_and_active"
    t.index ["company_id", "position"], name: "index_company_financing_offers_on_company_id_and_position"
    t.index ["company_id"], name: "index_company_financing_offers_on_company_id"
  end

  create_table "company_financing_partners", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "name", null: false
    t.string "partner_type"
    t.string "website"
    t.integer "priority", default: 0, null: false
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.string "badge"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "position"], name: "index_company_financing_partners_on_company_id_and_position"
    t.index ["company_id", "priority"], name: "index_company_financing_partners_on_company_id_and_priority"
    t.index ["company_id"], name: "index_company_financing_partners_on_company_id"
  end

  create_table "company_financing_profiles", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "title"
    t.string "subtitle"
    t.text "disclaimer"
    t.string "cta_label"
    t.string "cta_url"
    t.string "currency", default: "BRL"
    t.integer "default_amount_cents"
    t.integer "min_amount_cents"
    t.integer "max_amount_cents"
    t.decimal "default_down_payment_percent", precision: 5, scale: 2
    t.decimal "min_down_payment_percent", precision: 5, scale: 2
    t.decimal "max_down_payment_percent", precision: 5, scale: 2
    t.integer "default_term_months"
    t.integer "min_term_months"
    t.integer "max_term_months"
    t.decimal "default_interest_rate_monthly", precision: 8, scale: 4
    t.decimal "min_interest_rate_monthly", precision: 8, scale: 4
    t.decimal "max_interest_rate_monthly", precision: 8, scale: 4
    t.boolean "grace_months_enabled", default: false, null: false
    t.integer "max_grace_months"
    t.string "amortization_type", default: "price"
    t.boolean "show_bank_logos", default: true, null: false
    t.boolean "show_fee_inputs", default: false, null: false
    t.string "status", default: "draft", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_financing_profiles_on_company_id", unique: true
  end

  create_table "company_hero_slides", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.integer "slot", null: false
    t.integer "display_position", null: false
    t.integer "revision", default: 1, null: false
    t.string "status", default: "draft", null: false
    t.string "alt_text", limit: 160
    t.integer "image_width"
    t.integer "image_height"
    t.bigint "image_bytes"
    t.string "image_format"
    t.bigint "created_by_id"
    t.bigint "reviewed_by_id"
    t.datetime "approved_at"
    t.datetime "published_at"
    t.datetime "archived_at"
    t.string "rejection_reason"
    t.bigint "replaces_slide_id"
    t.string "request_key", limit: 80
    t.string "source", default: "dashboard", null: false
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "request_key"], name: "idx_company_hero_slides_idempotency", unique: true, where: "(request_key IS NOT NULL)"
    t.index ["company_id", "slot", "revision"], name: "idx_company_hero_slides_unique_revision", unique: true
    t.index ["company_id", "slot"], name: "idx_company_hero_slides_unique_published_slot", unique: true, where: "((status)::text = 'published'::text)"
    t.index ["company_id", "status", "display_position"], name: "idx_company_hero_slides_public_order"
    t.index ["company_id"], name: "index_company_hero_slides_on_company_id"
    t.check_constraint "display_position >= 1 AND display_position <= 3", name: "company_hero_slide_position_1_to_3"
    t.check_constraint "revision >= 1", name: "company_hero_slide_revision_positive"
    t.check_constraint "slot >= 1 AND slot <= 3", name: "company_hero_slide_slot_1_to_3"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'pending_review'::character varying::text, 'approved'::character varying::text, 'published'::character varying::text, 'rejected'::character varying::text, 'archived'::character varying::text])", name: "company_hero_slide_status_valid"
  end

  create_table "company_icp_profiles", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.decimal "min_monthly_bill", precision: 10, scale: 2, default: "500.0"
    t.decimal "max_monthly_bill", precision: 10, scale: 2
    t.decimal "min_system_kwp", precision: 6, scale: 2, default: "3.0"
    t.integer "min_ev_chargers_count", default: 1
    t.jsonb "target_audiences", default: ["PF", "PJ"]
    t.jsonb "preferred_roof_types", default: ["colonial", "metalico", "laje"]
    t.jsonb "ev_charger_types", default: ["ac_wallbox", "dc_fast_charger"]
    t.jsonb "target_cities", default: []
    t.jsonb "target_states", default: []
    t.boolean "nationwide", default: false
    t.string "strictness_level", default: "balanced"
    t.boolean "auto_reject_out_of_icp", default: false
    t.boolean "notify_only_high_match", default: true
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_icp_profiles_on_company_id", unique: true
    t.index ["ev_charger_types"], name: "index_company_icp_profiles_on_ev_charger_types", using: :gin
    t.index ["preferred_roof_types"], name: "index_company_icp_profiles_on_preferred_roof_types", using: :gin
    t.index ["target_cities"], name: "index_company_icp_profiles_on_target_cities", using: :gin
    t.index ["target_states"], name: "index_company_icp_profiles_on_target_states", using: :gin
  end

  create_table "company_invitations", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "invited_by_id", null: false
    t.string "email", null: false
    t.integer "role", default: 2, null: false
    t.string "token_digest", null: false
    t.string "status", default: "pending", null: false
    t.datetime "expires_at", null: false
    t.datetime "accepted_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "email", "status"], name: "idx_company_invitations_unique_pending"
    t.index ["company_id"], name: "index_company_invitations_on_company_id"
    t.index ["invited_by_id"], name: "index_company_invitations_on_invited_by_id"
    t.index ["token_digest"], name: "index_company_invitations_on_token_digest", unique: true
  end

  create_table "company_materials", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "content_lead_form_id"
    t.string "title", null: false
    t.string "slug", null: false
    t.text "description"
    t.string "material_type", default: "catalog", null: false
    t.string "visibility", default: "public", null: false
    t.string "gate_mode", default: "none", null: false
    t.string "status", default: "draft", null: false
    t.datetime "published_at"
    t.datetime "expires_at"
    t.integer "download_count", default: 0, null: false
    t.integer "version", default: 1, null: false
    t.text "moderation_reason"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "slug"], name: "index_company_materials_on_company_id_and_slug", unique: true
    t.index ["company_id", "status", "published_at"], name: "idx_company_materials_publication"
    t.index ["company_id"], name: "index_company_materials_on_company_id"
    t.index ["content_lead_form_id"], name: "index_company_materials_on_content_lead_form_id"
  end

  create_table "company_members", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id", null: false
    t.integer "role", default: 2, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "status", default: "active", null: false
    t.index ["company_id", "user_id"], name: "index_company_members_on_company_id_and_user_id", unique: true
    t.index ["company_id"], name: "index_company_members_on_company_id"
    t.index ["status"], name: "index_company_members_on_status"
    t.index ["user_id"], name: "index_company_members_on_user_id"
  end

  create_table "company_onboarding_sessions", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "user_id"
    t.string "provider", default: "waha", null: false
    t.string "provider_session"
    t.string "provider_contact_hash", null: false
    t.text "provider_contact_ciphertext", null: false
    t.string "provider_chat_id"
    t.string "cnpj", limit: 20
    t.string "state", default: "opened", null: false
    t.string "current_step", default: "ask_cnpj", null: false
    t.string "session_token_digest", null: false
    t.jsonb "draft_payload", default: {}, null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["cnpj"], name: "idx_co_onboarding_cnpj"
    t.index ["company_id"], name: "index_company_onboarding_sessions_on_company_id"
    t.index ["provider_contact_hash"], name: "idx_co_onboarding_contact_hash"
    t.index ["session_token_digest"], name: "idx_co_onboarding_token_digest", unique: true
    t.index ["state"], name: "idx_co_onboarding_state"
    t.index ["user_id"], name: "index_company_onboarding_sessions_on_user_id"
  end

  create_table "company_products", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "product_id", null: false
    t.string "relationship_type", default: "catalog_owner", null: false
    t.string "status", default: "active", null: false
    t.boolean "authorized", default: false, null: false
    t.jsonb "territories", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "product_id"], name: "index_company_products_on_company_id_and_product_id", unique: true
    t.index ["company_id", "status"], name: "index_company_products_on_company_id_and_status"
    t.index ["company_id"], name: "index_company_products_on_company_id"
    t.index ["product_id"], name: "index_company_products_on_product_id"
  end

  create_table "company_profile_views", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "session_fingerprint", limit: 64, null: false
    t.string "ip_hash", limit: 64, null: false
    t.string "user_agent_hash", limit: 64
    t.datetime "viewed_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "session_fingerprint"], name: "idx_company_views_on_company_and_fingerprint"
    t.index ["company_id"], name: "index_company_profile_views_on_company_id"
    t.index ["viewed_at"], name: "index_company_profile_views_on_viewed_at"
  end

  create_table "company_projects", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "title", null: false
    t.string "slug", null: false
    t.text "summary"
    t.string "project_type"
    t.string "segment"
    t.string "technology"
    t.string "city"
    t.string "state", limit: 2
    t.decimal "capacity_value", precision: 12, scale: 2
    t.string "capacity_unit", default: "kWp", null: false
    t.date "completion_date"
    t.string "status", default: "draft", null: false
    t.datetime "published_at"
    t.integer "position", default: 0, null: false
    t.text "moderation_reason"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "slug"], name: "index_company_projects_on_company_id_and_slug", unique: true
    t.index ["company_id", "status", "published_at"], name: "idx_company_projects_publication"
    t.index ["company_id"], name: "index_company_projects_on_company_id"
  end

  create_table "company_proposal_settings", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "default_model", default: "modelo_1", null: false
    t.jsonb "pdf_colors", default: {"accent"=>"#F6E85A", "primary"=>"#0066FF", "secondary"=>"#0F172A"}, null: false
    t.string "cover_mode", default: "solar_ceu", null: false
    t.string "cover_image_url"
    t.jsonb "sections_config", default: [], null: false
    t.jsonb "pricing_tiers", default: [], null: false
    t.jsonb "payment_conditions", default: [], null: false
    t.jsonb "digital_sections", default: [], null: false
    t.jsonb "custom_form_fields", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_proposal_settings_on_company_id", unique: true
  end

  create_table "company_ranking_score", primary_key: "company_id", force: :cascade do |t|
    t.decimal "score", precision: 10, scale: 4, null: false
    t.datetime "computed_at", default: -> { "now()" }, null: false
    t.jsonb "breakdown", default: "{}", null: false
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
    t.index ["score"], name: "index_company_ranking_score_on_score", order: :desc
  end

  create_table "company_ranking_snapshots", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "scope_type", default: "global", null: false
    t.bigint "scope_id"
    t.string "definition_version", null: false
    t.decimal "score", precision: 10, scale: 4, null: false
    t.integer "rank_position", null: false
    t.integer "population_size", null: false
    t.decimal "percentile", precision: 5, scale: 2, null: false
    t.jsonb "breakdown", default: {}, null: false
    t.jsonb "quality_flags", default: [], null: false
    t.datetime "data_through", null: false
    t.datetime "computed_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.date "snapshot_date", null: false
    t.index "company_id, scope_type, COALESCE(scope_id, ('-1'::integer)::bigint), definition_version, snapshot_date", name: "idx_ranking_snapshots_daily", unique: true
    t.index ["company_id", "scope_type", "scope_id", "computed_at"], name: "idx_ranking_snapshots_company_scope_time"
    t.index ["company_id"], name: "index_company_ranking_snapshots_on_company_id"
    t.index ["scope_type", "scope_id", "definition_version", "computed_at", "rank_position"], name: "idx_ranking_snapshots_leaderboard"
  end

  create_table "company_sector_questions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "prompt", null: false
    t.integer "weight", default: 1, null: false
    t.integer "order", default: 0, null: false
    t.boolean "enabled", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "order"], name: "index_company_sector_questions_on_company_and_order", unique: true
    t.index ["company_id"], name: "index_company_sector_questions_on_company_id"
  end

  create_table "company_service_areas", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "coverage_type", default: "city", null: false
    t.string "state_code", limit: 2
    t.string "city_name"
    t.integer "radius_km"
    t.boolean "is_active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_service_areas_on_company_id"
    t.index ["coverage_type"], name: "index_company_service_areas_on_coverage_type"
    t.index ["state_code", "city_name", "is_active"], name: "idx_company_service_areas_lookup"
  end

  create_table "company_services", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "category_id", null: false
    t.string "name", null: false
    t.string "slug", null: false
    t.text "description"
    t.decimal "price_from", precision: 12, scale: 2
    t.jsonb "coverage", default: [], null: false
    t.string "status", default: "active", null: false
    t.jsonb "video_links", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_company_services_on_category_id"
    t.index ["company_id", "category_id", "status"], name: "idx_company_services_context"
    t.index ["company_id", "slug"], name: "index_company_services_on_company_id_and_slug", unique: true
    t.index ["company_id"], name: "index_company_services_on_company_id"
  end

  create_table "company_trust_score", primary_key: "company_id", force: :cascade do |t|
    t.decimal "score", precision: 5, scale: 2, null: false
    t.jsonb "components", null: false
    t.datetime "computed_at", default: -> { "now()" }, null: false
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
    t.index ["score"], name: "index_company_trust_score_on_score", order: :desc
    t.check_constraint "score >= 0::numeric AND score <= 100::numeric", name: "check_trust_score"
  end

  create_table "company_upload_limits", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.integer "monthly_limit_mb"
    t.integer "images_count", default: 0, null: false
    t.integer "videos_count", default: 0, null: false
    t.integer "projects_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_company_upload_limits_on_company_id", unique: true
  end

  create_table "company_utm_attributions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "utm_source", limit: 100
    t.string "utm_medium", limit: 100
    t.string "utm_campaign", limit: 200
    t.string "utm_content", limit: 200
    t.string "utm_term", limit: 200
    t.integer "total_visits", default: 0, null: false
    t.integer "total_cta_clicks", default: 0, null: false
    t.integer "total_leads", default: 0, null: false
    t.decimal "conversion_rate", precision: 5, scale: 2, default: "0.0"
    t.integer "whatsapp_clicks", default: 0, null: false
    t.integer "email_clicks", default: 0, null: false
    t.integer "phone_clicks", default: 0, null: false
    t.integer "website_clicks", default: 0, null: false
    t.decimal "attributed_revenue", precision: 10, scale: 2, default: "0.0"
    t.date "first_seen_at"
    t.date "last_seen_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "quote_clicks", default: 0, null: false
    t.index ["company_id", "utm_source", "utm_medium", "utm_campaign"], name: "index_utm_attributions_on_company_and_params", unique: true
    t.index ["company_id"], name: "index_company_utm_attributions_on_company_id"
    t.index ["last_seen_at"], name: "index_utm_attributions_on_last_seen"
    t.index ["utm_campaign", "total_leads"], name: "index_utm_attributions_on_campaign_leads"
  end

  create_table "company_videos", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "url", null: false
    t.string "provider", default: "youtube", null: false
    t.string "video_id", null: false
    t.string "title"
    t.string "thumbnail_url"
    t.string "status", default: "pending", null: false
    t.integer "position"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "provider", "video_id"], name: "idx_company_videos_unique_provider_video", unique: true
    t.index ["company_id", "status"], name: "index_company_videos_on_company_id_and_status"
    t.index ["company_id"], name: "index_company_videos_on_company_id"
    t.index ["video_id"], name: "index_company_videos_on_video_id"
  end

  create_table "company_webhooks", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "url", null: false
    t.string "secret_key"
    t.boolean "active", default: true
    t.jsonb "events", default: []
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "active"], name: "index_company_webhooks_on_company_id_and_active"
    t.index ["company_id"], name: "index_company_webhooks_on_company_id"
  end

  create_table "consent_logs", force: :cascade do |t|
    t.bigint "user_id"
    t.string "session_id", null: false
    t.string "consent_type", null: false
    t.boolean "consent_given", null: false
    t.string "policy_version", default: "v1.0", null: false
    t.string "consent_method", null: false
    t.inet "ip_address"
    t.text "user_agent"
    t.text "page_url"
    t.text "referrer"
    t.jsonb "metadata", default: {}
    t.datetime "consented_at", precision: nil, default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "expires_at", precision: nil
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["expires_at"], name: "index_consent_logs_on_expires_at", where: "(expires_at IS NOT NULL)"
    t.index ["policy_version"], name: "index_consent_logs_on_policy_version"
    t.index ["session_id", "consented_at"], name: "index_consent_logs_on_session_id_and_consented_at", order: { consented_at: :desc }
    t.index ["user_id", "consented_at"], name: "index_consent_logs_on_user_id_and_consented_at", order: { consented_at: :desc }
    t.index ["user_id"], name: "index_consent_logs_on_user_id"
    t.check_constraint "consent_type::text = ANY (ARRAY['analytics'::character varying::text, 'marketing'::character varying::text, 'functional'::character varying::text, 'all'::character varying::text, 'none'::character varying::text])", name: "consent_logs_type_check"
  end

  create_table "content", force: :cascade do |t|
    t.string "campaign_id"
    t.bigint "topic_id"
    t.string "source", limit: 20
    t.string "content_type", limit: 50
    t.string "vertical", limit: 20
    t.string "audience", limit: 20
    t.string "city"
    t.string "status", limit: 20
    t.jsonb "content_pack"
    t.jsonb "publish_urls"
    t.datetime "scheduled_for"
    t.datetime "published_at"
    t.jsonb "performance"
    t.string "created_by", limit: 100
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["campaign_id"], name: "index_content_on_campaign_id", unique: true
    t.index ["status", "scheduled_for"], name: "index_content_on_status_and_scheduled_for", where: "((status)::text = 'scheduled'::text)"
    t.index ["status"], name: "index_content_on_status"
  end

  create_table "content_lead_exports", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "actor_id", null: false
    t.jsonb "filters", default: {}, null: false
    t.integer "row_count", default: 0, null: false
    t.string "ip_hash"
    t.string "user_agent_hash"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id", "created_at"], name: "index_content_lead_exports_on_actor_id_and_created_at"
    t.index ["actor_id"], name: "index_content_lead_exports_on_actor_id"
    t.index ["company_id", "created_at"], name: "index_content_lead_exports_on_company_id_and_created_at"
    t.index ["company_id"], name: "index_content_lead_exports_on_company_id"
  end

  create_table "content_lead_forms", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "name", null: false
    t.string "status", default: "active", null: false
    t.jsonb "fields", default: [], null: false
    t.text "consent_text"
    t.string "privacy_url"
    t.integer "version", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "status"], name: "index_content_lead_forms_on_company_id_and_status"
    t.index ["company_id"], name: "index_content_lead_forms_on_company_id"
  end

  create_table "content_leads", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "email", null: false
    t.string "email_digest", null: false
    t.string "name"
    t.string "phone"
    t.string "company_name"
    t.jsonb "attributes_data", default: {}, null: false
    t.jsonb "consents", default: {}, null: false
    t.datetime "last_seen_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "email_digest"], name: "index_content_leads_on_company_id_and_email_digest", unique: true
    t.index ["company_id"], name: "index_content_leads_on_company_id"
  end

  create_table "content_moderation_decisions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "moderatable_type", null: false
    t.bigint "moderatable_id", null: false
    t.bigint "admin_user_id"
    t.string "decision", null: false
    t.text "reason"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["admin_user_id"], name: "index_content_moderation_decisions_on_admin_user_id"
    t.index ["company_id"], name: "index_content_moderation_decisions_on_company_id"
    t.index ["moderatable_type", "moderatable_id", "created_at"], name: "idx_content_moderation_decisions_target"
    t.index ["moderatable_type", "moderatable_id"], name: "index_content_moderation_decisions_on_moderatable"
  end

  create_table "content_reports", force: :cascade do |t|
    t.string "reportable_type", null: false
    t.bigint "reportable_id", null: false
    t.bigint "reporter_id", null: false
    t.bigint "group_id"
    t.string "reason", null: false
    t.string "status", default: "open", null: false
    t.bigint "resolved_by_id"
    t.datetime "resolved_at"
    t.text "details"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["group_id"], name: "index_content_reports_on_group_id"
    t.index ["reportable_type", "reportable_id"], name: "index_content_reports_on_reportable"
    t.index ["reporter_id"], name: "index_content_reports_on_reporter_id"
    t.index ["resolved_by_id"], name: "index_content_reports_on_resolved_by_id"
  end

  create_table "content_templates", force: :cascade do |t|
    t.string "vertical", limit: 20
    t.string "audience", limit: 20
    t.string "content_type", limit: 50
    t.string "template_key", limit: 100
    t.text "template_text"
    t.decimal "weight", precision: 5, scale: 2, default: "1.0"
    t.integer "impressions", default: 0
    t.integer "conversions", default: 0
    t.decimal "conversion_rate", precision: 5, scale: 4
    t.datetime "last_updated_at"
    t.datetime "created_at", null: false
    t.index ["vertical", "audience", "template_key"], name: "idx_content_tmpl_lookup"
  end

  create_table "contents", force: :cascade do |t|
    t.string "title"
    t.text "short_description"
    t.string "tags"
    t.string "landing_url"
    t.string "format"
    t.string "level"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "conversation_events", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.bigint "actor_id"
    t.string "event_type", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["actor_id"], name: "index_conversation_events_on_actor_id"
    t.index ["conversation_id"], name: "index_conversation_events_on_conversation_id"
    t.index ["event_type"], name: "index_conversation_events_on_event_type"
  end

  create_table "conversation_proposal_links", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.bigint "marketplace_proposal_id", null: false
    t.bigint "linked_by_user_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["conversation_id", "marketplace_proposal_id"], name: "index_conv_prop_links_on_conv_and_prop", unique: true
    t.index ["linked_by_user_id"], name: "index_conversation_proposal_links_on_linked_by_user_id"
    t.index ["marketplace_proposal_id"], name: "index_conv_prop_links_on_prop_id"
  end

  create_table "conversation_reports", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.bigint "reporter_id", null: false
    t.string "reason", null: false
    t.text "details"
    t.string "status", default: "open", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["conversation_id"], name: "index_conversation_reports_on_conversation_id"
    t.index ["reporter_id"], name: "index_conversation_reports_on_reporter_id"
    t.index ["status"], name: "index_conversation_reports_on_status"
  end

  create_table "conversations", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "company_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "status", default: "open", null: false
    t.datetime "last_message_at"
    t.integer "user_unread_count", default: 0, null: false
    t.integer "company_unread_count", default: 0, null: false
    t.datetime "user_last_read_at"
    t.datetime "company_last_read_at"
    t.datetime "sla_due_at"
    t.datetime "resolved_at"
    t.datetime "blocked_at"
    t.string "blocked_by_type"
    t.bigint "blocked_by_id"
    t.text "block_reason"
    t.integer "report_count", default: 0, null: false
    t.bigint "marketplace_proposal_id"
    t.index ["blocked_by_type", "blocked_by_id"], name: "index_conversations_on_blocked_by"
    t.index ["company_id"], name: "index_conversations_on_company_id"
    t.index ["last_message_at"], name: "index_conversations_on_last_message_at"
    t.index ["marketplace_proposal_id", "user_id"], name: "index_conversations_on_marketplace_proposal_id_and_user_id"
    t.index ["marketplace_proposal_id"], name: "index_conversations_on_marketplace_proposal_id"
    t.index ["sla_due_at"], name: "index_conversations_on_sla_due_at"
    t.index ["status"], name: "index_conversations_on_status"
    t.index ["user_id", "company_id"], name: "index_conversations_on_user_id_and_company_id_unique", unique: true
    t.index ["user_id"], name: "index_conversations_on_user_id"
  end

  create_table "creator_leads", force: :cascade do |t|
    t.bigint "creator_user_id", null: false
    t.bigint "publication_id"
    t.bigint "visitor_id"
    t.string "name", null: false
    t.string "email", null: false
    t.string "phone"
    t.text "message"
    t.string "intent", default: "contact_creator", null: false
    t.string "source"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.datetime "consent_at", null: false
    t.string "ip_address"
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "status", default: "new", null: false
    t.text "admin_notes"
    t.datetime "handled_at"
    t.index ["creator_user_id", "created_at"], name: "index_creator_leads_on_creator_user_id_and_created_at"
    t.index ["creator_user_id", "status", "created_at"], name: "idx_creator_leads_inbox"
    t.index ["creator_user_id"], name: "index_creator_leads_on_creator_user_id"
    t.index ["publication_id"], name: "index_creator_leads_on_publication_id"
    t.index ["status"], name: "index_creator_leads_on_status"
    t.index ["visitor_id"], name: "index_creator_leads_on_visitor_id"
  end

  create_table "creator_tree_blocks", force: :cascade do |t|
    t.bigint "reviewer_id", null: false
    t.bigint "company_id"
    t.bigint "publication_id"
    t.string "block_type", null: false
    t.string "title", null: false
    t.string "subtitle"
    t.string "url"
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.jsonb "metadata", default: {}, null: false
    t.integer "clicks_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["block_type"], name: "index_creator_tree_blocks_on_block_type"
    t.index ["company_id"], name: "index_creator_tree_blocks_on_company_id"
    t.index ["publication_id"], name: "index_creator_tree_blocks_on_publication_id"
    t.index ["reviewer_id", "active"], name: "index_creator_tree_blocks_on_reviewer_id_and_active"
    t.index ["reviewer_id", "position"], name: "index_creator_tree_blocks_on_reviewer_id_and_position"
    t.index ["reviewer_id"], name: "index_creator_tree_blocks_on_reviewer_id"
  end

  create_table "creator_tree_settings", force: :cascade do |t|
    t.bigint "reviewer_id", null: false
    t.string "theme_key", default: "solar", null: false
    t.jsonb "appearance", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "config", default: {}, null: false
    t.index ["reviewer_id"], name: "index_creator_tree_settings_on_reviewer_id", unique: true
  end

  create_table "daily_growth_snapshots", force: :cascade do |t|
    t.date "snapshot_date", null: false
    t.integer "total_page_views", default: 0
    t.integer "total_sessions", default: 0
    t.integer "roi_expands", default: 0
    t.integer "wizard_starts", default: 0
    t.integer "wizard_completions", default: 0
    t.integer "whatsapp_clicks", default: 0
    t.integer "compare_views", default: 0
    t.integer "leads_created", default: 0
    t.decimal "view_to_wizard_rate", precision: 5, scale: 4
    t.decimal "wizard_to_complete_rate", precision: 5, scale: 4
    t.decimal "wizard_to_lead_rate", precision: 5, scale: 4
    t.integer "solar_events", default: 0
    t.integer "ev_events", default: 0
    t.integer "b2b_events", default: 0
    t.integer "b2c_events", default: 0
    t.jsonb "top_cities"
    t.jsonb "top_campaigns"
    t.jsonb "top_content"
    t.integer "linkedin_followers", default: 0
    t.integer "instagram_followers", default: 0
    t.integer "x_followers", default: 0
    t.jsonb "metadata"
    t.datetime "created_at", null: false
    t.index ["snapshot_date"], name: "index_daily_growth_snapshots_on_snapshot_date", unique: true
  end

  create_table "demand_activation_audience_segments", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "created_by_id", null: false
    t.bigint "source_id"
    t.string "name", limit: 120, null: false
    t.string "status", default: "draft", null: false
    t.jsonb "filter_definition", default: {}, null: false
    t.integer "version", default: 1, null: false
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "status"], name: "idx_activation_segments_tenant_status"
    t.index ["company_id"], name: "index_demand_activation_audience_segments_on_company_id"
    t.index ["created_by_id"], name: "index_demand_activation_audience_segments_on_created_by_id"
    t.index ["source_id"], name: "index_demand_activation_audience_segments_on_source_id"
  end

  create_table "demand_activation_audit_events", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "actor_id", null: false
    t.string "action", null: false
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_demand_activation_audit_events_on_actor_id"
    t.index ["company_id", "created_at"], name: "idx_activation_audit_tenant_time"
    t.index ["company_id"], name: "index_demand_activation_audit_events_on_company_id"
  end

  create_table "demand_activation_provider_connections", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "created_by_id", null: false
    t.string "provider", null: false
    t.string "status", default: "not_connected", null: false
    t.string "provider_account_label"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "provider"], name: "idx_activation_connections_tenant_provider", unique: true
    t.index ["company_id"], name: "index_demand_activation_provider_connections_on_company_id"
    t.index ["created_by_id"], name: "index_demand_activation_provider_connections_on_created_by_id"
  end

  create_table "demand_activation_sources", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "created_by_id", null: false
    t.string "name", limit: 120, null: false
    t.string "kind", default: "company_first_party", null: false
    t.string "verification_status", default: "pending", null: false
    t.boolean "active", default: false, null: false
    t.jsonb "provenance", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_demand_activation_sources_on_company_id"
    t.index ["created_by_id"], name: "index_demand_activation_sources_on_created_by_id"
  end

  create_table "demand_activation_sync_jobs", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "audience_segment_id", null: false
    t.bigint "provider_connection_id", null: false
    t.string "status", default: "pending", null: false
    t.string "idempotency_key", null: false
    t.integer "accepted_count"
    t.integer "rejected_count"
    t.integer "matched_count"
    t.string "error_code"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["audience_segment_id"], name: "idx_activation_sync_jobs_segment"
    t.index ["company_id", "idempotency_key"], name: "idx_activation_sync_jobs_idempotency", unique: true
    t.index ["company_id"], name: "index_demand_activation_sync_jobs_on_company_id"
    t.index ["provider_connection_id"], name: "idx_activation_sync_jobs_connection"
  end

  create_table "demand_notifications", force: :cascade do |t|
    t.bigint "lead_id"
    t.bigint "intent_signal_id"
    t.string "notification_type", limit: 50
    t.string "channel", limit: 20
    t.string "status", limit: 20
    t.string "sla_window", limit: 20
    t.datetime "sla_expires_at"
    t.datetime "responded_at"
    t.datetime "created_at", null: false
    t.index ["lead_id"], name: "index_demand_notifications_on_lead_id"
    t.index ["status"], name: "index_demand_notifications_on_status"
  end

  create_table "digital_assets", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "attachable_type", null: false
    t.bigint "attachable_id", null: false
    t.string "kind", null: false
    t.string "title"
    t.string "alt_text"
    t.text "caption"
    t.string "external_url"
    t.string "provider"
    t.string "status", default: "pending", null: false
    t.string "processing_status", default: "pending", null: false
    t.string "checksum"
    t.integer "position", default: 0, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["attachable_type", "attachable_id", "position"], name: "idx_digital_assets_attachable_position"
    t.index ["attachable_type", "attachable_id"], name: "index_digital_assets_on_attachable"
    t.index ["company_id", "checksum"], name: "idx_digital_assets_company_checksum", where: "(checksum IS NOT NULL)"
    t.index ["company_id", "status"], name: "idx_digital_assets_company_status"
    t.index ["company_id"], name: "index_digital_assets_on_company_id"
  end

  create_table "direct_messages", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.text "body"
    t.string "sender_type"
    t.datetime "read_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "sender_id"
    t.string "client_message_id"
    t.datetime "delivered_at"
    t.jsonb "metadata", default: {}, null: false
    t.index ["conversation_id", "client_message_id"], name: "index_direct_messages_on_conversation_and_client_id", unique: true, where: "(client_message_id IS NOT NULL)"
    t.index ["conversation_id"], name: "index_direct_messages_on_conversation_id"
    t.index ["sender_id"], name: "index_direct_messages_on_sender_id"
  end

  create_table "domain_events", force: :cascade do |t|
    t.string "event_type", null: false
    t.string "aggregate_type", null: false
    t.bigint "aggregate_id", null: false
    t.jsonb "payload", default: {}, null: false
    t.string "status", default: "pending", null: false
    t.datetime "occurred_at", null: false
    t.datetime "processed_at"
    t.integer "attempts", default: 0, null: false
    t.text "last_error"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["aggregate_type", "aggregate_id"], name: "index_domain_events_on_aggregate_type_and_aggregate_id"
    t.index ["occurred_at"], name: "index_domain_events_on_occurred_at"
    t.index ["status"], name: "index_domain_events_on_status"
  end

  create_table "downloadables", force: :cascade do |t|
    t.string "title"
    t.text "description"
    t.string "file_url"
    t.integer "download_count"
    t.integer "article_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "event_definitions", primary_key: "event_type", id: :text, force: :cascade do |t|
    t.integer "schema_version", default: 1, null: false
    t.jsonb "required_keys", default: "[]", null: false
    t.jsonb "pii_keys", default: "[]", null: false
    t.jsonb "retention_policy", default: "{\"months\": 24}", null: false
    t.boolean "enabled", default: true, null: false
    t.text "description"
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
  end

  create_table "event_ingest_errors", force: :cascade do |t|
    t.text "event_id"
    t.text "event_type"
    t.jsonb "payload"
    t.text "error_reason"
    t.datetime "occurred_at", default: -> { "now()" }, null: false
    t.datetime "created_at", default: -> { "now()" }, null: false
    t.datetime "updated_at", default: -> { "now()" }, null: false
    t.index ["event_type"], name: "index_event_ingest_errors_on_event_type"
    t.index ["occurred_at"], name: "index_event_ingest_errors_on_occurred_at"
  end

  create_table "external_tariffs_caches", force: :cascade do |t|
    t.string "cep_prefix"
    t.string "distributor"
    t.decimal "tariff_kwh", precision: 10, scale: 6
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["cep_prefix"], name: "index_external_tariffs_caches_on_cep_prefix"
  end

  create_table "faqs", force: :cascade do |t|
    t.string "question", null: false
    t.text "answer", null: false
    t.string "category", default: "geral", null: false
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.integer "helpful_yes", default: 0, null: false
    t.integer "helpful_no", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["active"], name: "index_faqs_on_active"
    t.index ["category", "active"], name: "index_faqs_on_category_and_active"
    t.index ["category"], name: "index_faqs_on_category"
  end

  create_table "favorites", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "favoritable_type", null: false
    t.bigint "favoritable_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["favoritable_type", "favoritable_id"], name: "idx_favorites_favoritable"
    t.index ["user_id", "created_at"], name: "idx_favorites_user_created_at"
    t.index ["user_id", "favoritable_type", "favoritable_id"], name: "idx_favorites_unique_user_item", unique: true
  end

  create_table "feature_groups", force: :cascade do |t|
    t.string "name"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "feed_item_stats", force: :cascade do |t|
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.bigint "reactions_count", default: 0, null: false
    t.bigint "comments_count", default: 0, null: false
    t.bigint "saves_count", default: 0, null: false
    t.bigint "shares_count", default: 0, null: false
    t.bigint "views_count", default: 0, null: false
    t.decimal "engagement_score", precision: 12, scale: 4, default: "0.0", null: false
    t.datetime "last_engagement_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["engagement_score"], name: "index_feed_item_stats_on_engagement_score"
    t.index ["subject_type", "subject_id"], name: "index_feed_item_stats_on_subject_type_and_subject_id", unique: true
  end

  create_table "feed_items", force: :cascade do |t|
    t.string "actor_type", null: false
    t.bigint "actor_id", null: false
    t.string "subject_type", null: false
    t.bigint "subject_id", null: false
    t.string "verb", null: false
    t.string "visibility", default: "public", null: false
    t.datetime "published_at", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_type", "actor_id"], name: "index_feed_items_on_actor"
    t.index ["actor_type", "actor_id"], name: "index_feed_items_on_actor_type_and_actor_id"
    t.index ["published_at"], name: "index_feed_items_on_published_at"
    t.index ["subject_type", "subject_id"], name: "index_feed_items_on_subject"
    t.index ["subject_type", "subject_id"], name: "index_feed_items_on_subject_type_and_subject_id"
    t.index ["verb"], name: "index_feed_items_on_verb"
    t.index ["visibility"], name: "index_feed_items_on_visibility"
  end

  create_table "financial_institutions", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.string "short_name"
    t.string "official_url"
    t.boolean "active", default: true, null: false
    t.integer "display_order", default: 0, null: false
    t.boolean "featured", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["slug"], name: "index_financial_institutions_on_slug", unique: true
  end

  create_table "financing_configurations", force: :cascade do |t|
    t.string "name", null: false
    t.integer "financing_type", default: 0, null: false
    t.decimal "interest_rate_fixed", precision: 5, scale: 2, default: "0.0"
    t.decimal "interest_rate_variable", precision: 5, scale: 2, default: "0.0"
    t.integer "grace_period_days", default: 0
    t.integer "min_installments", default: 1
    t.integer "max_installments", default: 12
    t.decimal "min_amount", precision: 15, scale: 2, default: "0.0"
    t.decimal "max_amount", precision: 15, scale: 2, default: "0.0"
    t.boolean "active", default: true
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["financing_type"], name: "index_financing_configurations_on_financing_type"
  end

  create_table "financing_options", force: :cascade do |t|
    t.bigint "company_id"
    t.string "institution_name"
    t.string "credit_line", null: false
    t.string "target_audience", null: false
    t.integer "max_term_months"
    t.integer "grace_period_months"
    t.decimal "interest_rate_percent", precision: 5, scale: 2
    t.text "interest_rate_details"
    t.boolean "active", default: true, null: false
    t.text "service_filters"
    t.text "project_filters"
    t.text "category_filters"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "financial_institution_id"
    t.decimal "minimum_project_value", precision: 12, scale: 2
    t.decimal "maximum_project_value", precision: 12, scale: 2
    t.decimal "minimum_down_payment_percentage", precision: 5, scale: 2
    t.decimal "maximum_down_payment_percentage", precision: 5, scale: 2
    t.string "amortization_system"
    t.integer "display_order", default: 0
    t.date "valid_from"
    t.date "valid_until"
    t.string "terms_url"
    t.index ["company_id", "active"], name: "index_financing_options_on_company_id_and_active"
    t.index ["company_id"], name: "index_financing_options_on_company_id"
    t.index ["financial_institution_id"], name: "index_financing_options_on_financial_institution_id"
    t.index ["target_audience"], name: "index_financing_options_on_target_audience"
  end

  create_table "forum_answers", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "forum_question_id", null: false
    t.text "answer"
    t.string "status"
    t.datetime "requested_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["forum_question_id"], name: "index_forum_answers_on_forum_question_id"
    t.index ["user_id"], name: "index_forum_answers_on_user_id"
  end

  create_table "forum_questions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "product_id", null: false
    t.bigint "category_id", null: false
    t.string "subject"
    t.text "description"
    t.string "status"
    t.datetime "requested_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.index ["category_id"], name: "index_forum_questions_on_category_id"
    t.index ["company_id"], name: "index_forum_questions_on_company_id"
    t.index ["product_id"], name: "index_forum_questions_on_product_id"
    t.index ["status"], name: "index_forum_questions_on_status"
    t.index ["user_id"], name: "index_forum_questions_on_user_id"
    t.check_constraint "status IS NULL OR (status::text = ANY (ARRAY['draft'::character varying::text, 'published'::character varying::text, 'archived'::character varying::text]))", name: "forum_questions_status_allowed"
  end

  create_table "gated_downloads", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id"
    t.string "anonymous_id"
    t.string "document_type", null: false
    t.string "document_title"
    t.string "document_url"
    t.string "contact_name"
    t.string "contact_email"
    t.string "contact_phone"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["anonymous_id"], name: "index_gated_downloads_on_anonymous_id"
    t.index ["company_id", "document_type"], name: "index_gated_downloads_on_company_id_and_document_type"
    t.index ["company_id"], name: "index_gated_downloads_on_company_id"
    t.index ["created_at"], name: "index_gated_downloads_on_created_at"
    t.index ["user_id"], name: "index_gated_downloads_on_user_id"
  end

  create_table "group_memberships", force: :cascade do |t|
    t.bigint "group_id", null: false
    t.bigint "user_id", null: false
    t.string "role", default: "member", null: false
    t.string "status", default: "pending", null: false
    t.datetime "joined_at"
    t.datetime "approved_at"
    t.bigint "approved_by_id"
    t.string "notifications_level", default: "highlights", null: false
    t.datetime "muted_until"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["approved_by_id"], name: "index_group_memberships_on_approved_by_id"
    t.index ["group_id", "role"], name: "index_group_memberships_on_group_id_and_role"
    t.index ["group_id", "status"], name: "index_group_memberships_on_group_id_and_status"
    t.index ["group_id", "user_id"], name: "index_group_memberships_on_group_id_and_user_id", unique: true
    t.index ["group_id"], name: "index_group_memberships_on_group_id"
    t.index ["user_id"], name: "index_group_memberships_on_user_id"
    t.check_constraint "notifications_level::text = ANY (ARRAY['all'::character varying::text, 'highlights'::character varying::text, 'mentions'::character varying::text, 'off'::character varying::text])", name: "group_memberships_notifications_level_check"
    t.check_constraint "role::text = ANY (ARRAY['member'::character varying::text, 'moderator'::character varying::text, 'admin'::character varying::text, 'owner'::character varying::text])", name: "group_memberships_role_check"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'active'::character varying::text, 'rejected'::character varying::text, 'left'::character varying::text, 'banned'::character varying::text])", name: "group_memberships_status_check"
  end

  create_table "group_posts", force: :cascade do |t|
    t.bigint "group_id", null: false
    t.bigint "user_id", null: false
    t.bigint "group_topic_id"
    t.string "title", limit: 200
    t.text "body", null: false
    t.string "status", default: "published", null: false
    t.boolean "pinned", default: false, null: false
    t.boolean "comments_enabled", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "comments_count", default: 0, null: false
    t.integer "reactions_count", default: 0, null: false
    t.index ["group_id", "pinned", "created_at"], name: "index_group_posts_on_group_id_and_pinned_and_created_at"
    t.index ["group_id", "status", "created_at"], name: "index_group_posts_on_group_id_and_status_and_created_at"
    t.index ["group_id"], name: "index_group_posts_on_group_id"
    t.index ["group_topic_id", "status"], name: "index_group_posts_on_group_topic_id_and_status"
    t.index ["group_topic_id"], name: "index_group_posts_on_group_topic_id"
    t.index ["user_id"], name: "index_group_posts_on_user_id"
    t.check_constraint "status::text = ANY (ARRAY['published'::character varying::text, 'hidden'::character varying::text, 'removed'::character varying::text])", name: "group_posts_status_check"
  end

  create_table "group_rules", force: :cascade do |t|
    t.bigint "group_id", null: false
    t.string "title", null: false
    t.text "description", null: false
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["group_id", "active", "position"], name: "index_group_rules_on_group_id_and_active_and_position"
    t.index ["group_id"], name: "index_group_rules_on_group_id"
  end

  create_table "group_topics", force: :cascade do |t|
    t.bigint "group_id", null: false
    t.string "name", null: false
    t.string "slug", null: false
    t.text "description"
    t.integer "position", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.integer "posts_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["group_id", "active", "position"], name: "index_group_topics_on_group_id_and_active_and_position"
    t.index ["group_id", "slug"], name: "index_group_topics_on_group_id_and_slug", unique: true
    t.index ["group_id"], name: "index_group_topics_on_group_id"
  end

  create_table "groups", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.text "description"
    t.string "short_description"
    t.string "visibility", default: "public", null: false
    t.string "membership_mode", default: "open", null: false
    t.string "posting_mode", default: "members", null: false
    t.string "status", default: "draft", null: false
    t.bigint "owner_id", null: false
    t.bigint "category_id"
    t.boolean "official", default: false, null: false
    t.boolean "verified", default: false, null: false
    t.boolean "featured", default: false, null: false
    t.integer "members_count", default: 0, null: false
    t.integer "posts_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_groups_on_category_id"
    t.index ["featured"], name: "index_groups_on_featured"
    t.index ["owner_id"], name: "index_groups_on_owner_id"
    t.index ["slug"], name: "index_groups_on_slug", unique: true
    t.index ["status", "visibility"], name: "index_groups_on_status_and_visibility"
    t.index ["status"], name: "index_groups_on_status"
    t.index ["visibility"], name: "index_groups_on_visibility"
    t.check_constraint "membership_mode::text = ANY (ARRAY['open'::character varying::text, 'approval'::character varying::text, 'invite_only'::character varying::text])", name: "groups_membership_mode_check"
    t.check_constraint "posting_mode::text = ANY (ARRAY['members'::character varying::text, 'moderated'::character varying::text, 'admins_only'::character varying::text])", name: "groups_posting_mode_check"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'active'::character varying::text, 'archived'::character varying::text, 'suspended'::character varying::text])", name: "groups_status_check"
    t.check_constraint "visibility::text = ANY (ARRAY['public'::character varying::text, 'private_visible'::character varying::text, 'private_hidden'::character varying::text])", name: "groups_visibility_check"
  end

  create_table "growth_insights", force: :cascade do |t|
    t.date "period_start"
    t.date "period_end"
    t.string "insight_type", limit: 50
    t.jsonb "insight_data"
    t.decimal "confidence", precision: 3, scale: 2
    t.boolean "actioned", default: false
    t.datetime "created_at", null: false
    t.index ["insight_type"], name: "index_growth_insights_on_insight_type"
    t.index ["period_start"], name: "index_growth_insights_on_period_start"
  end

  create_table "intent_score_histories", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "intent_score_id", null: false
    t.integer "score_before", null: false
    t.integer "score_after", null: false
    t.string "level_before", null: false
    t.string "level_after", null: false
    t.string "change_reason"
    t.jsonb "score_breakdown", default: {}
    t.string "triggered_by"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_at"], name: "index_intent_score_histories_on_created_at"
    t.index ["intent_score_id", "created_at"], name: "idx_histories_score_time"
    t.index ["intent_score_id"], name: "index_intent_score_histories_on_intent_score_id"
  end

  create_table "intent_scores", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "lead_id"
    t.string "anonymous_id"
    t.string "session_id"
    t.integer "total_score", default: 0, null: false
    t.string "intent_level", default: "cold", null: false
    t.integer "micro_interaction_score", default: 0
    t.integer "financial_intent_score", default: 0
    t.integer "research_intent_score", default: 0
    t.integer "contact_intent_score", default: 0
    t.integer "total_signals_count", default: 0
    t.integer "hot_signals_count", default: 0
    t.integer "unique_sessions_count", default: 1
    t.integer "unique_pages_count", default: 0
    t.datetime "first_interaction_at"
    t.datetime "last_interaction_at"
    t.datetime "last_hot_signal_at"
    t.integer "days_active", default: 0
    t.float "decay_factor", default: 1.0
    t.float "position_bias_correction", default: 0.0
    t.float "confidence_score", default: 0.0
    t.string "scoring_version", default: "v1"
    t.jsonb "score_breakdown", default: {}
    t.jsonb "top_signals", default: []
    t.string "recommended_action"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["anonymous_id"], name: "index_intent_scores_on_anonymous_id"
    t.index ["company_id", "anonymous_id"], name: "idx_scores_company_anon_unique", unique: true, where: "(anonymous_id IS NOT NULL)"
    t.index ["company_id", "lead_id"], name: "idx_scores_company_lead_unique", unique: true, where: "(lead_id IS NOT NULL)"
    t.index ["company_id"], name: "index_intent_scores_on_company_id"
    t.index ["intent_level", "total_score"], name: "idx_scores_level_score"
    t.index ["intent_level"], name: "index_intent_scores_on_intent_level"
    t.index ["last_interaction_at"], name: "index_intent_scores_on_last_interaction_at"
    t.index ["lead_id"], name: "index_intent_scores_on_lead_id"
    t.index ["score_breakdown"], name: "index_intent_scores_on_score_breakdown", using: :gin
    t.index ["total_score"], name: "index_intent_scores_on_total_score"
  end

  create_table "knowledge_articles", force: :cascade do |t|
    t.string "title", null: false
    t.string "slug", null: false
    t.text "content", null: false
    t.bigint "category_id", null: false
    t.string "status", default: "published", null: false
    t.datetime "published_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_knowledge_articles_on_category_id"
    t.index ["slug"], name: "index_knowledge_articles_on_slug", unique: true
    t.index ["status"], name: "index_knowledge_articles_on_status"
  end

  create_table "lead_distributions", force: :cascade do |t|
    t.bigint "lead_id", null: false
    t.bigint "company_id", null: false
    t.string "status", default: "queued"
    t.datetime "assigned_at"
    t.json "payload"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "match_score"
    t.jsonb "match_reasons", default: {}, null: false
    t.datetime "sent_at"
    t.datetime "viewed_at"
    t.datetime "accepted_at"
    t.datetime "rejected_at"
    t.datetime "expired_at"
    t.datetime "converted_at"
    t.string "rejection_reason"
    t.index ["company_id", "status", "sent_at"], name: "index_lead_distributions_on_company_status_sent"
    t.index ["company_id"], name: "index_lead_distributions_on_company_id"
    t.index ["lead_id", "company_id"], name: "index_lead_distributions_on_lead_and_company", unique: true
    t.index ["lead_id"], name: "index_lead_distributions_on_lead_id"
  end

  create_table "lead_wizard_field_options", force: :cascade do |t|
    t.bigint "lead_wizard_field_id", null: false
    t.string "label", null: false
    t.string "value", null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["lead_wizard_field_id", "position"], name: "index_lead_wizard_field_options_on_field_and_position"
    t.index ["lead_wizard_field_id", "value"], name: "index_lead_wizard_field_options_on_field_and_value", unique: true
    t.index ["lead_wizard_field_id"], name: "index_lead_wizard_field_options_on_lead_wizard_field_id"
  end

  create_table "lead_wizard_fields", force: :cascade do |t|
    t.bigint "lead_wizard_section_id", null: false
    t.string "key", null: false
    t.string "field_type", null: false
    t.string "label", null: false
    t.string "target", default: "wizard_answers", null: false
    t.string "placeholder"
    t.text "help_text"
    t.boolean "required", default: false, null: false
    t.integer "position", default: 0, null: false
    t.decimal "min_value", precision: 12, scale: 2
    t.decimal "max_value", precision: 12, scale: 2
    t.decimal "step_value", precision: 12, scale: 2
    t.string "error_message"
    t.string "depends_on_field_key"
    t.string "depends_on_operator"
    t.string "depends_on_value"
    t.string "default_value"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["lead_wizard_section_id", "key"], name: "index_lead_wizard_fields_on_section_and_key", unique: true
    t.index ["lead_wizard_section_id", "position"], name: "index_lead_wizard_fields_on_section_and_position"
    t.index ["lead_wizard_section_id"], name: "index_lead_wizard_fields_on_lead_wizard_section_id"
  end

  create_table "lead_wizard_sections", force: :cascade do |t|
    t.bigint "lead_wizard_version_id", null: false
    t.string "key", null: false
    t.string "title", null: false
    t.text "description"
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["lead_wizard_version_id", "key"], name: "index_lead_wizard_sections_on_version_and_key", unique: true
    t.index ["lead_wizard_version_id", "position"], name: "index_lead_wizard_sections_on_version_and_position"
    t.index ["lead_wizard_version_id"], name: "index_lead_wizard_sections_on_lead_wizard_version_id"
  end

  create_table "lead_wizard_versions", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "category_id"
    t.string "template_key", null: false
    t.integer "template_version", default: 1, null: false
    t.integer "version_number", default: 1, null: false
    t.string "status", default: "draft", null: false
    t.string "ui_theme", default: "auto", null: false
    t.string "ui_primary_color"
    t.string "ui_logo_url"
    t.boolean "show_progress_bar", default: true, null: false
    t.string "thank_you_title"
    t.text "thank_you_message"
    t.string "thank_you_redirect_url"
    t.datetime "published_at"
    t.datetime "archived_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "status"], name: "index_lead_wizard_versions_on_published_category", unique: true, where: "((category_id IS NOT NULL) AND ((status)::text = 'published'::text))"
    t.index ["category_id", "version_number"], name: "index_lead_wizard_versions_on_category_and_version", unique: true, where: "(category_id IS NOT NULL)"
    t.index ["category_id"], name: "index_lead_wizard_versions_on_category_id"
    t.index ["company_id", "status"], name: "index_lead_wizard_versions_on_published_company", unique: true, where: "((company_id IS NOT NULL) AND ((status)::text = 'published'::text))"
    t.index ["company_id", "version_number"], name: "index_lead_wizard_versions_on_company_and_version", unique: true, where: "(company_id IS NOT NULL)"
    t.index ["company_id"], name: "index_lead_wizard_versions_on_company_id"
    t.index ["status"], name: "index_lead_wizard_versions_on_published_global", unique: true, where: "((company_id IS NULL) AND (category_id IS NULL) AND ((status)::text = 'published'::text))"
    t.index ["version_number"], name: "index_lead_wizard_versions_on_global_version", unique: true, where: "((company_id IS NULL) AND (category_id IS NULL))"
  end

  create_table "leads", force: :cascade do |t|
    t.string "name"
    t.string "email"
    t.string "phone"
    t.string "company"
    t.text "message"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "project_type"
    t.string "estimated_budget"
    t.string "location"
    t.bigint "company_id"
    t.string "product_vertical"
    t.string "project_profile"
    t.string "quote_type"
    t.string "system_size_band"
    t.decimal "bill_value", precision: 15, scale: 2
    t.decimal "monthly_kwh", precision: 15, scale: 2
    t.string "decision_timeline"
    t.string "address_full"
    t.string "city"
    t.string "state"
    t.string "zipcode"
    t.datetime "consent_at"
    t.string "consent_ip"
    t.datetime "otp_sent_at"
    t.datetime "otp_verified_at"
    t.string "otp_code_digest"
    t.integer "otp_attempts", default: 0
    t.string "wizard_status", default: "draft"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.string "utm_content"
    t.string "utm_term"
    t.string "gclid"
    t.string "fbclid"
    t.string "msclkid"
    t.string "landing_path"
    t.string "referrer_host"
    t.json "attribution_json", default: {}
    t.jsonb "wizard_answers", default: {}
    t.string "template_key"
    t.integer "template_version"
    t.bigint "category_id"
    t.integer "cached_score", default: 0
    t.string "score_band"
    t.bigint "chat_lead_id"
    t.bigint "chat_session_id"
    t.string "source", default: "portal", null: false
    t.jsonb "recommended_company_ids", default: [], null: false
    t.bigint "clicked_company_id"
    t.bigint "quote_requested_company_id"
    t.bigint "whatsapp_clicked_company_id"
    t.jsonb "comparison_company_ids", default: [], null: false
    t.string "intent_type"
    t.string "vertical"
    t.string "qualification_level"
    t.integer "lead_score"
    t.text "ai_summary"
    t.string "next_best_action"
    t.text "initial_question"
    t.text "last_user_message"
    t.string "source_page_url"
    t.string "lgpd_consent_version"
    t.datetime "lgpd_consent_at"
    t.text "lgpd_consent_text"
    t.string "idempotency_key"
    t.bigint "lead_wizard_version_id"
    t.index ["category_id"], name: "index_leads_on_category_id"
    t.index ["chat_lead_id"], name: "index_leads_on_chat_lead_id"
    t.index ["chat_session_id"], name: "index_leads_on_chat_session_id"
    t.index ["clicked_company_id"], name: "index_leads_on_clicked_company_id"
    t.index ["company_id", "created_at"], name: "index_leads_on_company_id_and_created_at", order: { created_at: :desc }
    t.index ["company_id", "utm_campaign"], name: "index_leads_on_company_id_and_utm_campaign"
    t.index ["company_id", "wizard_status", "created_at"], name: "index_leads_on_company_id_and_wizard_status_and_created_at"
    t.index ["company_id"], name: "index_leads_on_company_id"
    t.index ["created_at"], name: "index_leads_on_created_at"
    t.index ["email"], name: "index_leads_on_email"
    t.index ["idempotency_key"], name: "index_leads_on_idempotency_key", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["lead_wizard_version_id"], name: "index_leads_on_lead_wizard_version_id"
    t.index ["quote_requested_company_id"], name: "index_leads_on_quote_requested_company_id"
    t.index ["recommended_company_ids"], name: "index_leads_on_recommended_company_ids", using: :gin
    t.index ["score_band"], name: "index_leads_on_score_band"
    t.index ["source"], name: "index_leads_on_source"
    t.index ["utm_campaign"], name: "index_leads_on_utm_campaign"
    t.index ["utm_medium"], name: "index_leads_on_utm_medium"
    t.index ["utm_source"], name: "index_leads_on_utm_source"
    t.check_constraint "wizard_status::text = ANY (ARRAY['draft'::text, 'routing'::text, 'pending_otp'::text, 'verified'::text, 'matched'::text, 'open'::text, 'in_progress'::text, 'distributed'::text, 'unmatched'::text, 'converted'::text, 'closed'::text, 'proposal_submitted'::text, 'proposal_processing'::text, 'proposal_sent'::text, 'proposal_failed'::text])", name: "ck_leads_valid_status"
  end

  create_table "localized_content_attempts", force: :cascade do |t|
    t.date "attempted_on", null: false
    t.string "entity_type", null: false
    t.bigint "entity_id", null: false
    t.string "field", null: false
    t.string "locale", null: false
    t.string "source_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "reserved_usd_micros"
    t.bigint "reported_tokens"
    t.string "reported_model"
    t.string "outcome", default: "unknown", null: false
    t.index ["attempted_on", "entity_type", "entity_id", "field", "locale", "source_digest"], name: "idx_localized_content_attempt_per_day", unique: true
    t.check_constraint "outcome::text = ANY (ARRAY['unknown'::character varying::text, 'reserved'::character varying::text, 'success'::character varying::text, 'failed'::character varying::text])", name: "localized_attempt_outcome"
    t.check_constraint "reported_tokens IS NULL OR reported_tokens >= 0", name: "localized_attempt_tokens_positive"
    t.check_constraint "reserved_usd_micros IS NULL OR reserved_usd_micros > 0", name: "localized_attempt_cost_positive"
  end

  create_table "localized_content_entries", force: :cascade do |t|
    t.string "entity_type", null: false
    t.bigint "entity_id", null: false
    t.string "field", null: false
    t.string "locale", null: false
    t.string "source_digest", null: false
    t.text "translated_text", null: false
    t.string "status", default: "draft", null: false
    t.string "provider", default: "manual", null: false
    t.string "reviewed_by"
    t.datetime "reviewed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["entity_type", "entity_id", "field", "locale", "source_digest"], name: "idx_localized_content_source", unique: true
    t.index ["entity_type", "field", "locale", "source_digest"], name: "idx_localized_content_memory", where: "((status)::text = 'published'::text)"
    t.index ["locale", "status", "entity_type"], name: "idx_localized_content_review"
    t.check_constraint "locale::text = ANY (ARRAY['en'::character varying::text, 'es'::character varying::text, 'pt-PT'::character varying::text, 'zh-CN'::character varying::text])", name: "localized_content_locale"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'published'::character varying::text, 'revoked'::character varying::text])", name: "localized_content_status"
  end

  create_table "localized_content_events", force: :cascade do |t|
    t.bigint "localized_content_entry_id", null: false
    t.string "action", null: false
    t.string "actor", null: false
    t.string "reason", limit: 300
    t.string "before_status"
    t.string "after_status", null: false
    t.string "before_text_digest"
    t.string "after_text_digest", null: false
    t.datetime "created_at", null: false
    t.index ["action", "created_at"], name: "index_localized_content_events_on_action_and_created_at"
    t.index ["localized_content_entry_id"], name: "idx_localized_events_entry"
    t.check_constraint "action::text = ANY (ARRAY['stage'::character varying::text, 'revise'::character varying::text, 'publish'::character varying::text, 'revoke'::character varying::text])", name: "localized_content_event_action"
  end

  create_table "market_company_presences", force: :cascade do |t|
    t.bigint "company_id"
    t.string "market_code", default: "US", null: false
    t.string "state_code", null: false
    t.string "city", null: false
    t.string "evidence_url", null: false
    t.string "status", default: "draft", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "business_name"
    t.string "business_slug"
    t.index ["company_id", "market_code"], name: "idx_market_company_presence", unique: true
    t.index ["company_id"], name: "index_market_company_presences_on_company_id"
    t.index ["market_code", "business_slug"], name: "idx_market_presence_slug", unique: true, where: "(business_slug IS NOT NULL)"
    t.index ["market_code", "status", "state_code"], name: "idx_market_presence_discovery"
    t.check_constraint "company_id IS NOT NULL OR business_name IS NOT NULL AND business_slug IS NOT NULL", name: "market_presence_identity"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'published'::character varying::text, 'suspended'::character varying::text])", name: "market_presence_status"
  end

  create_table "marketplace_project_milestones", force: :cascade do |t|
    t.bigint "project_id", null: false
    t.string "key", null: false
    t.string "title", null: false
    t.string "status", default: "pending", null: false
    t.integer "position", default: 0, null: false
    t.datetime "scheduled_at"
    t.datetime "completed_at"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["project_id", "key"], name: "index_marketplace_project_milestones_on_project_id_and_key", unique: true
    t.index ["project_id"], name: "index_marketplace_project_milestones_on_project_id"
  end

  create_table "marketplace_projects", force: :cascade do |t|
    t.bigint "proposal_id", null: false
    t.bigint "lead_id", null: false
    t.bigint "company_id", null: false
    t.bigint "buyer_user_id"
    t.string "status", default: "not_started", null: false
    t.datetime "started_at"
    t.datetime "completed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["buyer_user_id"], name: "index_marketplace_projects_on_buyer_user_id"
    t.index ["company_id"], name: "index_marketplace_projects_on_company_id"
    t.index ["lead_id"], name: "index_marketplace_projects_on_lead_id"
    t.index ["proposal_id"], name: "index_marketplace_projects_on_proposal_id", unique: true
  end

  create_table "marketplace_proposal_decisions", force: :cascade do |t|
    t.bigint "proposal_id", null: false
    t.bigint "buyer_user_id"
    t.string "kind", null: false
    t.text "reason"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["buyer_user_id"], name: "index_marketplace_proposal_decisions_on_buyer_user_id"
    t.index ["proposal_id"], name: "index_marketplace_proposal_decisions_on_proposal_id"
  end

  create_table "marketplace_proposal_events", force: :cascade do |t|
    t.bigint "proposal_id", null: false
    t.bigint "actor_id"
    t.string "event_type", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "occurred_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_marketplace_proposal_events_on_actor_id"
    t.index ["proposal_id", "occurred_at"], name: "idx_marketplace_events_proposal_time"
    t.index ["proposal_id"], name: "index_marketplace_proposal_events_on_proposal_id"
  end

  create_table "marketplace_proposal_items", force: :cascade do |t|
    t.bigint "version_id", null: false
    t.string "kind", default: "service", null: false
    t.string "name", null: false
    t.text "description"
    t.decimal "quantity", precision: 12, scale: 3, default: "1.0", null: false
    t.string "unit", default: "un", null: false
    t.integer "unit_price_cents", default: 0, null: false
    t.integer "total_cents", default: 0, null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["version_id"], name: "index_marketplace_proposal_items_on_version_id"
  end

  create_table "marketplace_proposal_meetings", force: :cascade do |t|
    t.bigint "proposal_id", null: false
    t.bigint "buyer_user_id"
    t.bigint "company_id", null: false
    t.string "meeting_type", default: "video", null: false
    t.string "status", default: "requested", null: false
    t.datetime "scheduled_at"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["buyer_user_id"], name: "index_marketplace_proposal_meetings_on_buyer_user_id"
    t.index ["company_id"], name: "index_marketplace_proposal_meetings_on_company_id"
    t.index ["proposal_id"], name: "index_marketplace_proposal_meetings_on_proposal_id"
  end

  create_table "marketplace_proposal_terms", force: :cascade do |t|
    t.bigint "version_id", null: false
    t.string "key", null: false
    t.string "label", null: false
    t.text "value", null: false
    t.integer "position", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["version_id"], name: "index_marketplace_proposal_terms_on_version_id"
  end

  create_table "marketplace_proposal_versions", force: :cascade do |t|
    t.bigint "proposal_id", null: false
    t.integer "number", null: false
    t.string "status", default: "draft", null: false
    t.string "title", null: false
    t.text "summary"
    t.integer "total_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.date "valid_until"
    t.datetime "published_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["proposal_id", "number"], name: "index_marketplace_proposal_versions_on_proposal_id_and_number", unique: true
    t.index ["proposal_id"], name: "index_marketplace_proposal_versions_on_proposal_id"
  end

  create_table "marketplace_proposals", force: :cascade do |t|
    t.bigint "lead_id", null: false
    t.bigint "lead_distribution_id", null: false
    t.bigint "company_id", null: false
    t.bigint "buyer_user_id"
    t.bigint "created_by_id"
    t.string "reference", null: false
    t.string "status", default: "draft", null: false
    t.string "currency", default: "BRL", null: false
    t.integer "total_cents", default: 0, null: false
    t.datetime "expires_at"
    t.datetime "published_at"
    t.datetime "viewed_at"
    t.datetime "accepted_at"
    t.datetime "declined_at"
    t.datetime "withdrawn_at"
    t.integer "current_version_number", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["buyer_user_id", "status"], name: "index_marketplace_proposals_on_buyer_user_id_and_status"
    t.index ["buyer_user_id"], name: "index_marketplace_proposals_on_buyer_user_id"
    t.index ["company_id"], name: "index_marketplace_proposals_on_company_id"
    t.index ["created_by_id"], name: "index_marketplace_proposals_on_created_by_id"
    t.index ["lead_distribution_id"], name: "index_marketplace_proposals_on_lead_distribution_id"
    t.index ["lead_id", "company_id"], name: "index_marketplace_proposals_on_lead_id_and_company_id", unique: true
    t.index ["lead_id"], name: "index_marketplace_proposals_on_lead_id"
    t.index ["reference"], name: "index_marketplace_proposals_on_reference", unique: true
  end

  create_table "material_downloads", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "company_material_id", null: false
    t.bigint "content_lead_id"
    t.bigint "content_lead_form_id"
    t.string "anonymous_id"
    t.string "authorization_token_digest", null: false
    t.datetime "authorized_at", null: false
    t.datetime "expires_at", null: false
    t.datetime "delivered_at"
    t.string "delivery_status", default: "authorized", null: false
    t.string "idempotency_key"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.string "referrer_host"
    t.jsonb "form_submission", default: {}, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["authorization_token_digest"], name: "index_material_downloads_on_authorization_token_digest", unique: true
    t.index ["company_id", "idempotency_key"], name: "idx_material_downloads_idempotency", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["company_id"], name: "index_material_downloads_on_company_id"
    t.index ["company_material_id", "delivery_status", "created_at"], name: "idx_material_downloads_material_status_time"
    t.index ["company_material_id"], name: "index_material_downloads_on_company_material_id"
    t.index ["content_lead_form_id"], name: "index_material_downloads_on_content_lead_form_id"
    t.index ["content_lead_id"], name: "index_material_downloads_on_content_lead_id"
  end

  create_table "mcp_agent_credentials", force: :cascade do |t|
    t.string "agent_identity_id", null: false
    t.string "key_id", null: false
    t.string "secret_digest", null: false
    t.string "status", default: "active", null: false
    t.datetime "last_used_at"
    t.datetime "expires_at"
    t.datetime "revoked_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["agent_identity_id", "status"], name: "index_mcp_agent_credentials_on_agent_identity_id_and_status"
    t.index ["agent_identity_id"], name: "index_mcp_agent_credentials_on_agent_identity_id"
    t.index ["key_id"], name: "index_mcp_agent_credentials_on_key_id", unique: true
    t.check_constraint "status::text = ANY (ARRAY['active'::character varying::text, 'revoked'::character varying::text, 'expired'::character varying::text])", name: "chk_mcp_agent_credentials_status"
  end

  create_table "mcp_approval_requests", force: :cascade do |t|
    t.string "request_uuid", null: false
    t.string "agent_id", null: false
    t.bigint "tenant_id"
    t.string "tool_name", null: false
    t.jsonb "parameters_payload", default: {}, null: false
    t.string "risk_tier", null: false
    t.string "status", default: "pending", null: false
    t.bigint "requested_by_user_id"
    t.bigint "approved_by_user_id"
    t.text "rejection_reason"
    t.datetime "requested_at", null: false
    t.datetime "expires_at", null: false
    t.datetime "executed_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "payload_digest", null: false
    t.datetime "snoozed_until"
    t.string "execution_id"
    t.index ["agent_id"], name: "index_mcp_approval_requests_on_agent_id"
    t.index ["approved_by_user_id"], name: "index_mcp_approval_requests_on_approved_by_user_id"
    t.index ["execution_id"], name: "index_mcp_approval_requests_on_execution_id"
    t.index ["expires_at"], name: "index_mcp_approval_requests_on_expires_at"
    t.index ["payload_digest"], name: "index_mcp_approval_requests_on_payload_digest"
    t.index ["request_uuid"], name: "index_mcp_approval_requests_on_request_uuid", unique: true
    t.index ["requested_by_user_id"], name: "index_mcp_approval_requests_on_requested_by_user_id"
    t.index ["risk_tier", "status"], name: "index_mcp_approval_requests_on_risk_tier_and_status"
    t.index ["snoozed_until"], name: "index_mcp_approval_requests_on_snoozed_until"
    t.index ["status", "expires_at"], name: "index_mcp_approval_requests_on_status_and_expires_at"
    t.index ["status"], name: "index_mcp_approval_requests_on_status"
    t.index ["tenant_id"], name: "index_mcp_approval_requests_on_tenant_id"
    t.check_constraint "risk_tier::text = ANY (ARRAY['r0'::character varying::text, 'r1'::character varying::text, 'r2'::character varying::text, 'r3'::character varying::text, 'r4'::character varying::text])", name: "chk_mcp_approval_requests_risk_tier"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'approved'::character varying::text, 'rejected'::character varying::text, 'executed'::character varying::text, 'expired'::character varying::text])", name: "chk_mcp_approval_requests_status"
  end

  create_table "milestones", force: :cascade do |t|
    t.bigint "transaction_id", null: false
    t.string "title", null: false
    t.integer "percentage", null: false
    t.decimal "amount", precision: 10, scale: 2, null: false
    t.string "status", default: "locked", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["transaction_id"], name: "index_milestones_on_transaction_id"
  end

  create_table "mission_control_agent_runs", force: :cascade do |t|
    t.bigint "mission_control_agent_id", null: false
    t.bigint "mission_control_task_id"
    t.bigint "mission_control_assignment_id"
    t.string "status", limit: 30, default: "queued", null: false
    t.integer "cost_cents", default: 0, null: false
    t.integer "tokens_used", default: 0, null: false
    t.integer "duration_ms"
    t.text "logs_excerpt"
    t.text "error_message"
    t.datetime "started_at"
    t.datetime "finished_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["mission_control_agent_id", "status"], name: "idx_mc_agent_runs_agent_status"
    t.index ["mission_control_agent_id"], name: "idx_mc_agent_runs_agent"
    t.index ["mission_control_assignment_id"], name: "idx_mc_agent_runs_assign"
    t.index ["mission_control_task_id"], name: "idx_mc_agent_runs_task"
    t.check_constraint "status::text = ANY (ARRAY['queued'::character varying::text, 'running'::character varying::text, 'succeeded'::character varying::text, 'failed'::character varying::text, 'cancelled'::character varying::text, 'timed_out'::character varying::text])", name: "chk_mc_agent_runs_status"
  end

  create_table "mission_control_agents", force: :cascade do |t|
    t.string "slug", limit: 80, null: false
    t.string "name", limit: 120, null: false
    t.string "executor", limit: 40, null: false
    t.string "department", limit: 60, null: false
    t.jsonb "capabilities", default: [], null: false
    t.jsonb "access_scope", default: {}, null: false
    t.jsonb "tool_policy", default: {}, null: false
    t.string "status", limit: 30, default: "active", null: false
    t.string "version", limit: 40, default: "1.0.0", null: false
    t.datetime "last_heartbeat_at"
    t.integer "max_concurrency", default: 1, null: false
    t.integer "budget_cents", default: 10000, null: false
    t.integer "spent_cents", default: 0, null: false
    t.integer "daily_quota", default: 100, null: false
    t.integer "used_quota", default: 0, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["department", "status"], name: "index_mission_control_agents_on_department_and_status"
    t.index ["slug"], name: "index_mission_control_agents_on_slug", unique: true
    t.check_constraint "executor::text = ANY (ARRAY['claude-code'::character varying::text, 'antigravity'::character varying::text, 'internal'::character varying::text])", name: "chk_mc_agents_executor"
    t.check_constraint "max_concurrency > 0 AND budget_cents >= 0 AND spent_cents >= 0 AND daily_quota >= 0 AND used_quota >= 0", name: "chk_mc_agents_limits"
    t.check_constraint "status::text = ANY (ARRAY['active'::character varying::text, 'paused'::character varying::text, 'revoked'::character varying::text])", name: "chk_mc_agents_status"
  end

  create_table "mission_control_assignments", force: :cascade do |t|
    t.bigint "mission_control_task_id", null: false
    t.bigint "assigned_by_id", null: false
    t.string "executor", null: false
    t.string "agent_name", limit: 80, null: false
    t.integer "task_version", null: false
    t.string "token_digest", null: false
    t.string "status", default: "assigned", null: false
    t.datetime "expires_at", null: false
    t.datetime "lease_until"
    t.datetime "claimed_at"
    t.datetime "submitted_at"
    t.datetime "revoked_at"
    t.text "proposal"
    t.string "proposal_digest"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["assigned_by_id"], name: "index_mission_control_assignments_on_assigned_by_id"
    t.index ["mission_control_task_id"], name: "index_mission_control_assignments_on_mission_control_task_id", unique: true
    t.index ["token_digest"], name: "index_mission_control_assignments_on_token_digest", unique: true
    t.check_constraint "executor::text = ANY (ARRAY['claude-code'::character varying::text, 'antigravity'::character varying::text, 'internal'::character varying::text])", name: "mission_assignment_executor"
    t.check_constraint "status::text = ANY (ARRAY['assigned'::character varying::text, 'claimed'::character varying::text, 'submitted'::character varying::text, 'revoked'::character varying::text])", name: "mission_assignment_status"
  end

  create_table "mission_control_audit_logs", force: :cascade do |t|
    t.string "correlation_id", limit: 64, null: false
    t.string "actor_type", limit: 40, null: false
    t.bigint "actor_id"
    t.string "action", limit: 120, null: false
    t.string "resource_type", limit: 80
    t.bigint "resource_id"
    t.string "risk_tier", limit: 10, default: "R0", null: false
    t.string "status", limit: 30, default: "ok", null: false
    t.jsonb "details", default: {}, null: false
    t.string "ip_address", limit: 45
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["action", "created_at"], name: "idx_mc_audit_action_at"
    t.index ["correlation_id"], name: "idx_mc_audit_correlation"
    t.index ["resource_type", "resource_id"], name: "idx_mc_audit_resource"
  end

  create_table "mission_control_bulk_batches", force: :cascade do |t|
    t.bigint "created_by_id", null: false
    t.bigint "approved_by_id"
    t.string "operation", limit: 120, null: false
    t.string "source_format", limit: 10, null: false
    t.string "status", limit: 30, default: "validated", null: false
    t.string "batch_digest", limit: 64, null: false
    t.integer "total_items", default: 0, null: false
    t.integer "processed_items", default: 0, null: false
    t.integer "succeeded_items", default: 0, null: false
    t.integer "failed_items", default: 0, null: false
    t.integer "duplicate_items", default: 0, null: false
    t.integer "chunk_size", default: 50, null: false
    t.integer "max_concurrency", default: 2, null: false
    t.string "approval_reason", limit: 500
    t.datetime "approved_at"
    t.datetime "started_at"
    t.datetime "finished_at"
    t.jsonb "report", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["approved_by_id"], name: "index_mission_control_bulk_batches_on_approved_by_id"
    t.index ["batch_digest"], name: "index_mission_control_bulk_batches_on_batch_digest", unique: true
    t.index ["created_by_id"], name: "index_mission_control_bulk_batches_on_created_by_id"
    t.index ["status"], name: "index_mission_control_bulk_batches_on_status"
    t.check_constraint "source_format::text = ANY (ARRAY['csv'::character varying::text, 'json'::character varying::text])", name: "chk_mc_bulk_format"
    t.check_constraint "status::text = ANY (ARRAY['validated'::character varying::text, 'previewed'::character varying::text, 'approved'::character varying::text, 'queued'::character varying::text, 'running'::character varying::text, 'paused'::character varying::text, 'completed'::character varying::text, 'completed_with_errors'::character varying::text, 'cancelled'::character varying::text, 'failed'::character varying::text, 'rolled_back'::character varying::text])", name: "chk_mc_bulk_status"
  end

  create_table "mission_control_bulk_items", force: :cascade do |t|
    t.bigint "mission_control_bulk_batch_id", null: false
    t.integer "row_number", null: false
    t.string "idempotency_key", limit: 128, null: false
    t.bigint "target_id"
    t.jsonb "payload", default: {}, null: false
    t.jsonb "diff_preview", default: [], null: false
    t.string "status", limit: 20, default: "pending", null: false
    t.string "error_code", limit: 60
    t.text "error_message"
    t.jsonb "before_state", default: {}, null: false
    t.jsonb "after_state", default: {}, null: false
    t.datetime "processed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["mission_control_bulk_batch_id", "idempotency_key"], name: "idx_mc_bulk_items_idempotency", unique: true
    t.index ["mission_control_bulk_batch_id", "status"], name: "idx_mc_bulk_items_status"
    t.index ["mission_control_bulk_batch_id"], name: "idx_mc_bulk_items_batch"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'duplicate'::character varying::text, 'invalid'::character varying::text, 'succeeded'::character varying::text, 'failed'::character varying::text, 'skipped'::character varying::text, 'compensated'::character varying::text])", name: "chk_mc_bulk_items_status"
  end

  create_table "mission_control_change_plans", force: :cascade do |t|
    t.bigint "mission_control_assignment_id", null: false
    t.bigint "mission_control_proposal_review_id", null: false
    t.bigint "created_by_id", null: false
    t.jsonb "payload", null: false
    t.string "digest", limit: 64, null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.string "risk_tier", limit: 10, default: "R2", null: false
    t.boolean "mfa_required", default: true, null: false
    t.string "reversibility", limit: 30, default: "compensatable", null: false
    t.jsonb "side_effects", default: [], null: false
    t.index ["created_by_id"], name: "index_mission_control_change_plans_on_created_by_id"
    t.index ["mission_control_assignment_id"], name: "idx_mission_plan_assignment", unique: true
    t.index ["mission_control_proposal_review_id"], name: "idx_mission_plan_review", unique: true
  end

  create_table "mission_control_compensation_plans", force: :cascade do |t|
    t.bigint "mission_control_execution_id", null: false
    t.bigint "mission_control_snapshot_id", null: false
    t.bigint "created_by_id", null: false
    t.bigint "approved_by_id"
    t.bigint "admin_user_id"
    t.string "status", limit: 30, default: "pending", null: false
    t.boolean "stale_record_detected", default: false, null: false
    t.jsonb "compensation_changes", default: [], null: false
    t.string "digest", limit: 64, null: false
    t.string "reason", limit: 500
    t.string "receipt_digest", limit: 64
    t.datetime "applied_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "approved_at"
    t.index ["admin_user_id"], name: "index_mission_control_compensation_plans_on_admin_user_id"
    t.index ["approved_by_id"], name: "index_mission_control_compensation_plans_on_approved_by_id"
    t.index ["created_by_id"], name: "index_mission_control_compensation_plans_on_created_by_id"
    t.index ["digest"], name: "index_mission_control_compensation_plans_on_digest"
    t.index ["mission_control_execution_id"], name: "idx_mc_comp_exec"
    t.index ["mission_control_snapshot_id"], name: "idx_mc_comp_snap"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'approved'::character varying::text, 'applied'::character varying::text, 'rejected'::character varying::text, 'blocked_irreversible'::character varying::text])", name: "chk_mc_comp_plans_status"
  end

  create_table "mission_control_cron_jobs", force: :cascade do |t|
    t.string "name", limit: 120, null: false
    t.string "cron_expression", limit: 80, null: false
    t.string "timezone", limit: 60, default: "America/Sao_Paulo", null: false
    t.bigint "mission_control_workflow_id"
    t.string "operation", limit: 120
    t.boolean "enabled", default: false, null: false
    t.boolean "kill_switch", default: false, null: false
    t.string "misfire_policy", limit: 20, default: "skip", null: false
    t.integer "max_concurrency", default: 1, null: false
    t.string "lock_key", limit: 120, null: false
    t.datetime "last_run_at"
    t.datetime "next_run_at"
    t.integer "budget_limit_cents", default: 5000, null: false
    t.integer "spent_cents", default: 0, null: false
    t.bigint "created_by_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_id"], name: "index_mission_control_cron_jobs_on_created_by_id"
    t.index ["lock_key"], name: "index_mission_control_cron_jobs_on_lock_key", unique: true
    t.index ["mission_control_workflow_id"], name: "idx_mc_cron_jobs_wf"
    t.index ["name"], name: "index_mission_control_cron_jobs_on_name", unique: true
    t.check_constraint "misfire_policy::text = ANY (ARRAY['skip'::character varying::text, 'run_once'::character varying::text])", name: "chk_mc_cron_misfire"
  end

  create_table "mission_control_cron_runs", force: :cascade do |t|
    t.bigint "mission_control_cron_job_id", null: false
    t.bigint "mission_control_workflow_run_id"
    t.string "status", limit: 30, default: "queued", null: false
    t.datetime "scheduled_for", null: false
    t.datetime "started_at"
    t.datetime "finished_at"
    t.text "error_message"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["mission_control_cron_job_id", "scheduled_for"], name: "idx_mc_cron_runs_schedule"
    t.index ["mission_control_cron_job_id"], name: "idx_mc_cron_runs_job"
    t.index ["mission_control_workflow_run_id"], name: "idx_mc_cron_runs_wf_run"
    t.check_constraint "status::text = ANY (ARRAY['queued'::character varying::text, 'running'::character varying::text, 'succeeded'::character varying::text, 'failed'::character varying::text, 'skipped_misfire'::character varying::text, 'killed'::character varying::text])", name: "chk_mc_cron_runs_status"
  end

  create_table "mission_control_dead_letters", force: :cascade do |t|
    t.string "source_type", limit: 40, null: false
    t.bigint "source_id", null: false
    t.string "idempotency_key", limit: 128, null: false
    t.string "operation", limit: 120, null: false
    t.jsonb "payload", default: {}, null: false
    t.string "error_class", limit: 120
    t.text "error_message"
    t.integer "retry_count", default: 0, null: false
    t.integer "max_retries", default: 3, null: false
    t.datetime "next_retry_at"
    t.string "status", limit: 20, default: "pending", null: false
    t.bigint "resolved_by_id"
    t.datetime "resolved_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["idempotency_key"], name: "index_mission_control_dead_letters_on_idempotency_key", unique: true
    t.index ["resolved_by_id"], name: "index_mission_control_dead_letters_on_resolved_by_id"
    t.index ["status"], name: "index_mission_control_dead_letters_on_status"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'retrying'::character varying::text, 'resolved'::character varying::text, 'exhausted'::character varying::text, 'cancelled'::character varying::text])", name: "chk_mc_dlq_status"
  end

  create_table "mission_control_executions", force: :cascade do |t|
    t.bigint "mission_control_change_plan_id", null: false
    t.bigint "actor_id", null: false
    t.bigint "admin_user_id", null: false
    t.string "digest", limit: 64, null: false
    t.string "reason", limit: 500, null: false
    t.datetime "created_at", null: false
    t.string "risk_tier", limit: 10, default: "R2", null: false
    t.string "correlation_id", limit: 64
    t.string "reversibility", limit: 30, default: "compensatable", null: false
    t.jsonb "side_effects_summary", default: {}, null: false
    t.index ["actor_id"], name: "index_mission_control_executions_on_actor_id"
    t.index ["admin_user_id"], name: "index_mission_control_executions_on_admin_user_id"
    t.index ["mission_control_change_plan_id"], name: "idx_mission_execution_plan", unique: true
  end

  create_table "mission_control_media_uploads", force: :cascade do |t|
    t.bigint "uploaded_by_id", null: false
    t.bigint "blob_id"
    t.string "filename", limit: 255, null: false
    t.string "content_type", limit: 120, null: false
    t.bigint "byte_size", null: false
    t.string "checksum_sha256", limit: 64, null: false
    t.integer "width"
    t.integer "height"
    t.string "target_type", limit: 80
    t.bigint "target_id"
    t.string "attachment_name", limit: 80
    t.string "status", limit: 30, default: "staged", null: false
    t.string "quarantine_reason", limit: 255
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["blob_id"], name: "index_mission_control_media_uploads_on_blob_id"
    t.index ["checksum_sha256"], name: "index_mission_control_media_uploads_on_checksum_sha256"
    t.index ["status"], name: "index_mission_control_media_uploads_on_status"
    t.index ["target_type", "target_id"], name: "idx_mc_media_target"
    t.index ["uploaded_by_id"], name: "index_mission_control_media_uploads_on_uploaded_by_id"
    t.check_constraint "status::text = ANY (ARRAY['staged'::character varying::text, 'validated'::character varying::text, 'quarantined'::character varying::text, 'attached'::character varying::text, 'deleted'::character varying::text])", name: "chk_mc_media_status"
  end

  create_table "mission_control_proposal_reviews", force: :cascade do |t|
    t.bigint "mission_control_assignment_id", null: false
    t.bigint "reviewed_by_id", null: false
    t.integer "task_version", null: false
    t.string "proposal_digest", limit: 64, null: false
    t.string "decision", null: false
    t.string "reason", limit: 500, null: false
    t.datetime "created_at", null: false
    t.index ["mission_control_assignment_id"], name: "idx_mission_review_assignment", unique: true
    t.index ["reviewed_by_id"], name: "index_mission_control_proposal_reviews_on_reviewed_by_id"
    t.check_constraint "decision::text = ANY (ARRAY['accepted'::character varying::text, 'rejected'::character varying::text])", name: "mission_review_decision"
  end

  create_table "mission_control_snapshots", force: :cascade do |t|
    t.bigint "mission_control_execution_id"
    t.bigint "mission_control_bulk_item_id"
    t.string "record_type", limit: 80, null: false
    t.bigint "record_id", null: false
    t.string "reversibility", limit: 30, default: "compensatable", null: false
    t.jsonb "before_state", default: {}, null: false
    t.jsonb "after_state", default: {}, null: false
    t.datetime "recorded_updated_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["mission_control_bulk_item_id"], name: "idx_mc_snap_bulk_item"
    t.index ["mission_control_execution_id"], name: "idx_mc_snap_exec"
    t.index ["record_type", "record_id"], name: "idx_mc_snapshots_record"
    t.check_constraint "reversibility::text = ANY (ARRAY['transactional'::character varying::text, 'compensatable'::character varying::text, 'irreversible_external'::character varying::text])", name: "chk_mc_snapshots_reversibility"
  end

  create_table "mission_control_task_dependencies", force: :cascade do |t|
    t.bigint "task_id", null: false
    t.bigint "depends_on_task_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["depends_on_task_id"], name: "index_mission_control_task_dependencies_on_depends_on_task_id"
    t.index ["task_id", "depends_on_task_id"], name: "idx_mc_task_dependencies_unique", unique: true
    t.index ["task_id"], name: "index_mission_control_task_dependencies_on_task_id"
    t.check_constraint "task_id <> depends_on_task_id", name: "chk_mc_task_dependencies_no_self"
  end

  create_table "mission_control_task_events", force: :cascade do |t|
    t.bigint "mission_control_task_id", null: false
    t.bigint "actor_id", null: false
    t.integer "task_version", null: false
    t.string "from_status", null: false
    t.string "to_status", null: false
    t.string "reason", limit: 500, null: false
    t.datetime "created_at", null: false
    t.index ["actor_id"], name: "index_mission_control_task_events_on_actor_id"
    t.index ["mission_control_task_id", "task_version"], name: "idx_mission_task_event_version", unique: true
  end

  create_table "mission_control_tasks", force: :cascade do |t|
    t.bigint "created_by_id", null: false
    t.string "request_id", limit: 36, null: false
    t.string "title", limit: 160, null: false
    t.text "description", default: "", null: false
    t.string "department", limit: 32, null: false
    t.string "priority", default: "p2", null: false
    t.string "status", default: "backlog", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "lock_version", default: 0, null: false
    t.bigint "parent_task_id"
    t.bigint "owner_id"
    t.datetime "due_at"
    t.integer "sla_minutes"
    t.integer "retry_count", default: 0, null: false
    t.integer "max_retries", default: 3, null: false
    t.string "locked_by", limit: 120
    t.datetime "locked_at"
    t.jsonb "metadata", default: {}, null: false
    t.index ["created_by_id", "request_id"], name: "idx_mission_task_request", unique: true
    t.index ["created_by_id"], name: "index_mission_control_tasks_on_created_by_id"
    t.index ["owner_id"], name: "index_mission_control_tasks_on_owner_id"
    t.index ["parent_task_id"], name: "index_mission_control_tasks_on_parent_task_id"
    t.index ["status", "created_at"], name: "index_mission_control_tasks_on_status_and_created_at"
    t.check_constraint "priority::text = ANY (ARRAY['p0'::character varying::text, 'p1'::character varying::text, 'p2'::character varying::text, 'p3'::character varying::text])", name: "mission_task_priority"
    t.check_constraint "status::text = ANY (ARRAY['backlog'::character varying::text, 'planning'::character varying::text, 'ready'::character varying::text, 'assigned'::character varying::text, 'in_progress'::character varying::text, 'proposal_ready'::character varying::text, 'under_review'::character varying::text, 'approval_required'::character varying::text, 'approved'::character varying::text, 'queued'::character varying::text, 'executing'::character varying::text, 'done'::character varying::text, 'failed'::character varying::text, 'blocked'::character varying::text, 'cancelled'::character varying::text, 'compensation_required'::character varying::text, 'compensated'::character varying::text])", name: "mission_task_status"
  end

  create_table "mission_control_workflow_runs", force: :cascade do |t|
    t.bigint "mission_control_workflow_id", null: false
    t.bigint "triggered_by_id"
    t.string "status", limit: 20, default: "pending", null: false
    t.string "trigger_source", limit: 40, default: "manual", null: false
    t.jsonb "step_states", default: {}, null: false
    t.datetime "started_at"
    t.datetime "finished_at"
    t.text "error_message"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["mission_control_workflow_id", "status"], name: "idx_mc_workflow_runs_status"
    t.index ["mission_control_workflow_id"], name: "idx_mc_wf_runs_wf"
    t.index ["triggered_by_id"], name: "idx_mc_wf_runs_user"
    t.check_constraint "status::text = ANY (ARRAY['pending'::character varying::text, 'running'::character varying::text, 'paused'::character varying::text, 'completed'::character varying::text, 'failed'::character varying::text, 'cancelled'::character varying::text])", name: "chk_mc_workflow_runs_status"
  end

  create_table "mission_control_workflows", force: :cascade do |t|
    t.string "name", limit: 120, null: false
    t.integer "version", default: 1, null: false
    t.boolean "enabled", default: false, null: false
    t.string "trigger_type", limit: 30, default: "manual", null: false
    t.jsonb "trigger_config", default: {}, null: false
    t.jsonb "steps_schema", default: [], null: false
    t.bigint "created_by_id", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_id"], name: "index_mission_control_workflows_on_created_by_id"
    t.index ["name", "version"], name: "index_mission_control_workflows_on_name_and_version", unique: true
    t.check_constraint "trigger_type::text = ANY (ARRAY['manual'::character varying::text, 'schedule'::character varying::text, 'event'::character varying::text])", name: "chk_mc_workflows_trigger"
  end

  create_table "news_articles", force: :cascade do |t|
    t.string "title"
    t.string "url", null: false
    t.string "source"
    t.datetime "published_at"
    t.datetime "fetched_at"
    t.string "category", limit: 50
    t.string "vertical", limit: 20
    t.string "audience", limit: 20
    t.string "sentiment", limit: 20
    t.string "urgency", limit: 20
    t.decimal "relevance_score", precision: 3, scale: 2
    t.text "summary_pt"
    t.jsonb "content_angles"
    t.jsonb "suggested_channels"
    t.string "suggested_cta", limit: 50
    t.boolean "used_in_content", default: false
    t.datetime "created_at", null: false
    t.index ["relevance_score"], name: "index_news_articles_on_relevance_score"
    t.index ["urgency"], name: "index_news_articles_on_urgency"
    t.index ["url"], name: "index_news_articles_on_url", unique: true
    t.index ["used_in_content", "relevance_score"], name: "index_news_articles_on_used_in_content_and_relevance_score", where: "(used_in_content = false)"
  end

  create_table "news_items", force: :cascade do |t|
    t.string "title", null: false
    t.text "summary", null: false
    t.string "source_name", null: false
    t.string "source_url"
    t.string "category"
    t.integer "reading_time_minutes", default: 3, null: false
    t.datetime "published_at", null: false
    t.boolean "published", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "actor_type"
    t.bigint "actor_id"
    t.string "status", default: "draft", null: false
    t.index ["actor_type", "actor_id"], name: "index_news_items_on_actor"
    t.index ["published", "published_at"], name: "index_news_items_on_published_and_published_at"
    t.index ["status"], name: "index_news_items_on_status"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'published'::character varying::text, 'archived'::character varying::text])", name: "news_items_status_valid"
  end

  create_table "newsletters", force: :cascade do |t|
    t.integer "issue_number"
    t.string "subject", limit: 300
    t.text "content_html"
    t.string "status", limit: 20
    t.datetime "sent_at"
    t.integer "recipients_count"
    t.decimal "open_rate", precision: 5, scale: 2
    t.decimal "click_rate", precision: 5, scale: 2
    t.datetime "created_at", null: false
  end

  create_table "noticed_events", force: :cascade do |t|
    t.string "type"
    t.string "record_type"
    t.bigint "record_id"
    t.jsonb "params"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "notifications_count"
    t.index ["record_type", "record_id"], name: "index_noticed_events_on_record"
  end

  create_table "noticed_notifications", force: :cascade do |t|
    t.string "type"
    t.bigint "event_id", null: false
    t.string "recipient_type", null: false
    t.bigint "recipient_id", null: false
    t.datetime "read_at", precision: nil
    t.datetime "seen_at", precision: nil
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["event_id"], name: "index_noticed_notifications_on_event_id"
    t.index ["recipient_type", "recipient_id"], name: "index_noticed_notifications_on_recipient"
  end

  create_table "notification_preferences", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "event_type", null: false
    t.boolean "in_app_enabled", default: true, null: false
    t.boolean "email_enabled", default: true, null: false
    t.boolean "push_enabled", default: true, null: false
    t.boolean "whatsapp_enabled", default: false, null: false
    t.string "frequency", default: "immediately", null: false
    t.string "consent_version"
    t.datetime "consented_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "event_type"], name: "index_notification_preferences_on_user_id_and_event_type", unique: true
    t.index ["user_id"], name: "index_notification_preferences_on_user_id"
  end

  create_table "notifications", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "notification_type", null: false
    t.string "title", null: false
    t.text "message"
    t.json "data"
    t.string "notifiable_type"
    t.bigint "notifiable_id"
    t.datetime "read_at"
    t.datetime "sent_at"
    t.string "delivery_channels", default: ["in_app"], array: true
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "archived_at"
    t.string "category", default: "system"
    t.string "actionable_type"
    t.bigint "actionable_id"
    t.bigint "company_id"
    t.bigint "quote_request_id"
    t.bigint "conversation_id"
    t.bigint "review_id"
    t.jsonb "metadata_json", default: {}
    t.index ["archived_at"], name: "index_notifications_on_archived_at"
    t.index ["category"], name: "index_notifications_on_category"
    t.index ["created_at"], name: "index_notifications_on_created_at"
    t.index ["notifiable_type", "notifiable_id"], name: "index_notifications_on_notifiable"
    t.index ["notification_type"], name: "index_notifications_on_notification_type"
    t.index ["read_at"], name: "index_notifications_on_read_at"
    t.index ["user_id", "archived_at"], name: "index_notifications_on_user_id_and_archived_at"
    t.index ["user_id", "category"], name: "index_notifications_on_user_id_and_category"
    t.index ["user_id", "read_at"], name: "index_notifications_on_user_id_and_read_at"
    t.index ["user_id"], name: "index_notifications_on_user_id"
  end

  create_table "oauth_access_grants", force: :cascade do |t|
    t.bigint "resource_owner_id", null: false
    t.bigint "application_id", null: false
    t.string "token", null: false
    t.integer "expires_in", null: false
    t.text "redirect_uri", null: false
    t.string "scopes", default: "", null: false
    t.datetime "created_at", null: false
    t.datetime "revoked_at"
    t.string "code_challenge"
    t.string "code_challenge_method"
    t.string "resource"
    t.index ["application_id"], name: "index_oauth_access_grants_on_application_id"
    t.index ["resource_owner_id"], name: "index_oauth_access_grants_on_resource_owner_id"
    t.index ["token"], name: "index_oauth_access_grants_on_token", unique: true
  end

  create_table "oauth_access_tokens", force: :cascade do |t|
    t.bigint "resource_owner_id"
    t.bigint "application_id", null: false
    t.string "token", null: false
    t.string "refresh_token"
    t.integer "expires_in"
    t.string "scopes"
    t.datetime "created_at", null: false
    t.datetime "revoked_at"
    t.string "previous_refresh_token", default: "", null: false
    t.string "resource"
    t.index ["application_id"], name: "index_oauth_access_tokens_on_application_id"
    t.index ["refresh_token"], name: "index_oauth_access_tokens_on_refresh_token", unique: true
    t.index ["resource_owner_id"], name: "index_oauth_access_tokens_on_resource_owner_id"
    t.index ["token"], name: "index_oauth_access_tokens_on_token", unique: true
  end

  create_table "oauth_applications", force: :cascade do |t|
    t.string "name", null: false
    t.string "uid", null: false
    t.string "secret"
    t.text "redirect_uri", null: false
    t.string "scopes", default: "", null: false
    t.boolean "confidential", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["uid"], name: "index_oauth_applications_on_uid", unique: true
  end

  create_table "optimization_log", force: :cascade do |t|
    t.string "workflow_id", limit: 20
    t.string "optimization_type", limit: 50
    t.jsonb "details"
    t.datetime "created_at", null: false
    t.index ["created_at"], name: "index_optimization_log_on_created_at"
    t.index ["workflow_id"], name: "index_optimization_log_on_workflow_id"
  end

  create_table "outbound_clicks", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.uuid "anonymous_session_id"
    t.string "source_context", limit: 50, default: "profile", null: false
    t.string "destination_type", limit: 50, default: "website", null: false
    t.string "target_url", limit: 2048, null: false
    t.string "click_token_signature", limit: 128, null: false
    t.string "ip_hash", limit: 64
    t.string "user_agent_hash", limit: 64
    t.string "idempotency_key", limit: 128
    t.datetime "clicked_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["anonymous_session_id"], name: "index_outbound_clicks_on_anonymous_session_id"
    t.index ["click_token_signature"], name: "index_outbound_clicks_on_click_token_signature"
    t.index ["clicked_at"], name: "index_outbound_clicks_on_clicked_at"
    t.index ["company_id", "clicked_at"], name: "index_outbound_clicks_on_company_id_and_clicked_at"
    t.index ["company_id"], name: "index_outbound_clicks_on_company_id"
    t.index ["idempotency_key"], name: "index_outbound_clicks_on_idempotency_key", unique: true
  end

  create_table "payment_webhook_events", force: :cascade do |t|
    t.string "provider", null: false
    t.string "provider_event_id", null: false
    t.string "event_type", null: false
    t.string "status", default: "pending", null: false
    t.jsonb "payload", default: {}, null: false
    t.text "error_message"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["provider", "provider_event_id"], name: "index_payment_webhook_events_on_provider_and_provider_event_id", unique: true
    t.index ["status"], name: "index_payment_webhook_events_on_status"
  end

  create_table "pending_changes", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id"
    t.bigint "approved_by_id"
    t.string "change_type", null: false
    t.jsonb "data", default: {}
    t.string "status", default: "pending"
    t.text "rejection_reason"
    t.datetime "approved_at"
    t.datetime "rejected_at"
    t.datetime "applied_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "approved_ip"
    t.string "approved_user_agent"
    t.string "rejected_ip"
    t.string "rejected_user_agent"
    t.string "idempotency_key"
    t.index ["approved_by_id"], name: "index_pending_changes_on_approved_by_id"
    t.index ["change_type"], name: "index_pending_changes_on_change_type"
    t.index ["company_id", "idempotency_key"], name: "idx_pending_changes_idempotency_active", unique: true, where: "((status)::text = 'pending'::text)"
    t.index ["company_id", "status"], name: "index_pending_changes_on_company_id_and_status"
    t.index ["company_id"], name: "index_pending_changes_on_company_id"
    t.index ["idempotency_key"], name: "idx_pending_changes_idempotency_key"
    t.index ["status"], name: "index_pending_changes_on_status"
    t.index ["user_id"], name: "index_pending_changes_on_user_id"
  end

  create_table "plan_configuration_audits", force: :cascade do |t|
    t.bigint "plan_id"
    t.bigint "admin_user_id"
    t.json "before_state", default: {}, null: false
    t.json "after_state", default: {}, null: false
    t.string "change_reason", limit: 300
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["admin_user_id"], name: "index_plan_configuration_audits_on_admin_user_id"
    t.index ["created_at"], name: "index_plan_configuration_audits_on_created_at"
    t.index ["plan_id"], name: "index_plan_configuration_audits_on_plan_id"
  end

  create_table "plans", force: :cascade do |t|
    t.string "name"
    t.text "description"
    t.decimal "price", precision: 12, scale: 2
    t.text "features"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "features_json", default: {}
    t.string "stripe_product_id", comment: "Stripe Product ID (prod_XXXX)"
    t.string "stripe_price_id_monthly", comment: "Stripe Price ID mensal (price_XXXX)"
    t.string "stripe_price_id_yearly", comment: "Stripe Price ID anual — reservado para v2"
    t.boolean "is_public", default: true, null: false, comment: "Exibir no /pricing público"
    t.integer "display_order", default: 0, null: false, comment: "Ordem de exibição nos cards"
    t.index ["display_order"], name: "index_plans_on_display_order"
    t.index ["is_public"], name: "index_plans_on_is_public"
    t.index ["stripe_price_id_monthly"], name: "index_plans_on_stripe_price_id_monthly", unique: true, where: "(stripe_price_id_monthly IS NOT NULL)"
    t.check_constraint "price >= 0::numeric", name: "ck_plans_valid_price"
  end

  create_table "platform_events", id: false, force: :cascade do |t|
    t.bigserial "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.text "correlation_id"
    t.text "occurrence_key"
    t.text "producer"
    t.text "environment"
    t.text "surface"
    t.text "consent_analytics"
    t.text "event_origin"
    t.index ["company_id", "event_type", "occurred_at"], name: "idx_platform_events_company_type_time"
    t.index ["context"], name: "idx_platform_events_context_gin", using: :gin
    t.index ["event_id"], name: "idx_platform_events_event_id"
    t.index ["event_type", "occurred_at"], name: "idx_platform_events_type_time", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "idx_platform_events_brin_time", using: :brin
  end

  create_table "platform_events_y2026m07", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m07_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m07_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m07_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m07_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2026m08", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m08_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m08_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m08_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m08_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2026m09", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m09_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m09_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m09_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m09_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2026m10", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m10_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m10_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m10_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m10_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2026m11", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m11_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m11_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m11_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m11_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2026m12", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2026m12_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2026m12_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2026m12_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2026m12_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2027m01", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2027m01_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2027m01_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2027m01_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2027m01_occurred_at_idx", using: :brin
  end

  create_table "platform_events_y2027m02", id: false, force: :cascade do |t|
    t.bigint "id", null: false
    t.text "event_id", null: false
    t.text "event_type", null: false
    t.integer "schema_version", default: 1
    t.text "source"
    t.text "anonymous_id"
    t.text "session_id"
    t.bigint "user_id"
    t.bigint "company_id"
    t.text "subject_type"
    t.bigint "subject_id"
    t.jsonb "payload", default: {}
    t.jsonb "context", default: {}
    t.timestamptz "occurred_at", null: false
    t.timestamptz "created_at", default: -> { "now()" }, null: false
    t.index ["context"], name: "platform_events_y2027m02_context_idx", using: :gin
    t.index ["event_id"], name: "platform_events_y2027m02_event_id_idx"
    t.index ["event_type", "occurred_at"], name: "platform_events_y2027m02_event_type_occurred_at_idx", order: { occurred_at: :desc }
    t.index ["occurred_at"], name: "platform_events_y2027m02_occurred_at_idx", using: :brin
  end

  create_table "poll_options", force: :cascade do |t|
    t.bigint "poll_id", null: false
    t.string "label", null: false
    t.integer "votes_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["poll_id"], name: "index_poll_options_on_poll_id"
  end

  create_table "poll_votes", force: :cascade do |t|
    t.bigint "poll_id", null: false
    t.bigint "poll_option_id", null: false
    t.bigint "user_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["poll_id", "user_id"], name: "index_poll_votes_on_poll_id_and_user_id", unique: true
    t.index ["poll_id"], name: "index_poll_votes_on_poll_id"
    t.index ["poll_option_id"], name: "index_poll_votes_on_poll_option_id"
    t.index ["user_id"], name: "index_poll_votes_on_user_id"
  end

  create_table "polls", force: :cascade do |t|
    t.string "question", null: false
    t.datetime "ends_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "actor_type"
    t.bigint "actor_id"
    t.string "status", default: "draft", null: false
    t.index ["actor_type", "actor_id"], name: "index_polls_on_actor"
    t.check_constraint "status::text = ANY (ARRAY['draft'::character varying::text, 'published'::character varying::text, 'closed'::character varying::text])", name: "polls_status_valid"
  end

  create_table "posts", force: :cascade do |t|
    t.string "title"
    t.text "body"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "views", default: 0
    t.bigint "user_id", null: false
    t.datetime "published_at"
    t.index ["user_id"], name: "index_posts_on_user_id"
  end

  create_table "pricings", force: :cascade do |t|
    t.bigint "product_id", null: false
    t.string "title"
    t.string "currency"
    t.decimal "value", precision: 12, scale: 2
    t.string "charge_type"
    t.string "frequency"
    t.string "payment_methods"
    t.integer "display_order"
    t.integer "discount"
    t.string "state"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_id"], name: "index_pricings_on_product_id"
  end

  create_table "product_accesses", force: :cascade do |t|
    t.bigint "product_id", null: false
    t.bigint "user_id", null: false
    t.string "status"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_id"], name: "index_product_accesses_on_product_id"
    t.index ["user_id"], name: "index_product_accesses_on_user_id"
  end

  create_table "product_offers", force: :cascade do |t|
    t.bigint "company_product_id", null: false
    t.decimal "price", precision: 12, scale: 2
    t.integer "stock"
    t.integer "lead_time_days"
    t.boolean "installation_available", default: false, null: false
    t.jsonb "coverage", default: [], null: false
    t.text "commercial_terms"
    t.string "status", default: "active", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_product_id", "status"], name: "index_product_offers_on_company_product_id_and_status"
    t.index ["company_product_id"], name: "index_product_offers_on_company_product_id"
  end

  create_table "product_price_histories", force: :cascade do |t|
    t.bigint "product_id", null: false
    t.decimal "price", precision: 12, scale: 2, null: false
    t.datetime "recorded_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.json "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_id", "recorded_at"], name: "idx_product_price_histories_product_time"
    t.index ["product_id"], name: "index_product_price_histories_on_product_id"
  end

  create_table "product_specification_evidences", force: :cascade do |t|
    t.bigint "product_specification_id", null: false
    t.string "source_url", limit: 2048, null: false
    t.string "source_locator", null: false
    t.string "document_revision", null: false
    t.string "rights_reference", null: false
    t.text "raw_value", null: false
    t.string "value_fingerprint", limit: 64, null: false
    t.string "measurement_condition", null: false
    t.string "verification_status", default: "source_reported", null: false
    t.datetime "observed_at", null: false
    t.datetime "verified_at"
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_specification_id", "value_fingerprint"], name: "idx_product_spec_evidence_fingerprint"
    t.index ["product_specification_id"], name: "idx_product_spec_evidence_spec"
  end

  create_table "product_specifications", force: :cascade do |t|
    t.bigint "product_id", null: false
    t.bigint "spec_template_id", null: false
    t.string "value_string"
    t.decimal "value_number", precision: 20, scale: 6
    t.boolean "value_boolean"
    t.json "value_json"
    t.string "value_unit"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_id", "spec_template_id"], name: "idx_product_specifications_product_template", unique: true
    t.index ["product_id"], name: "index_product_specifications_on_product_id"
    t.index ["spec_template_id"], name: "index_product_specifications_on_spec_template_id"
    t.index ["value_number"], name: "idx_product_specifications_value_number"
  end

  create_table "products", force: :cascade do |t|
    t.string "name", null: false
    t.text "description"
    t.decimal "price", precision: 12, scale: 2
    t.bigint "company_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "short_description"
    t.string "sku", null: false
    t.integer "stock"
    t.string "status"
    t.boolean "featured", default: false
    t.string "seo_title"
    t.text "seo_description"
    t.string "image_url"
    t.text "meta_description"
    t.bigint "brand_id"
    t.string "price_mode", default: "fixed", null: false
    t.index ["brand_id"], name: "index_products_on_brand_id"
    t.index ["company_id"], name: "index_products_on_company_id"
    t.index ["sku"], name: "index_products_on_sku", unique: true
    t.index ["status"], name: "index_products_on_status"
    t.check_constraint "status IS NULL OR (status::text = ANY (ARRAY['draft'::character varying::text, 'active'::character varying::text, 'archived'::character varying::text, 'disabled'::character varying::text]))", name: "products_status_allowed"
  end

  create_table "publication_entities", force: :cascade do |t|
    t.bigint "publication_id", null: false
    t.string "entity_type", null: false
    t.bigint "entity_id", null: false
    t.string "relation_type", default: "mentioned", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["entity_type", "entity_id"], name: "index_publication_entities_on_entity"
    t.index ["publication_id", "entity_type", "entity_id"], name: "idx_pub_entities_unique", unique: true
    t.index ["publication_id"], name: "index_publication_entities_on_publication_id"
    t.index ["relation_type"], name: "index_publication_entities_on_relation_type"
  end

  create_table "push_subscriptions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "endpoint", null: false
    t.string "p256dh", null: false
    t.string "auth", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["endpoint"], name: "index_push_subscriptions_on_endpoint", unique: true
    t.index ["user_id"], name: "index_push_subscriptions_on_user_id"
  end

  create_table "push_tokens", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "token", null: false
    t.string "platform", null: false
    t.string "device_id"
    t.boolean "active", default: true, null: false
    t.datetime "last_seen_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token"], name: "index_push_tokens_on_token", unique: true
    t.index ["user_id", "platform"], name: "index_push_tokens_on_user_id_and_platform"
    t.index ["user_id"], name: "index_push_tokens_on_user_id"
  end

  create_table "rating_criteria", force: :cascade do |t|
    t.bigint "category_id"
    t.string "slug", null: false
    t.string "title", null: false
    t.text "help_text"
    t.integer "position", default: 0
    t.boolean "required", default: true
    t.boolean "allow_na", default: false
    t.boolean "active", default: true
    t.decimal "weight", precision: 3, scale: 2, default: "1.0"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id", "slug"], name: "index_rating_criteria_on_category_id_and_slug", unique: true
    t.index ["category_id"], name: "index_rating_criteria_on_category_id"
    t.index ["slug"], name: "index_rating_criteria_on_slug"
  end

  create_table "reactions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "reactable_type", null: false
    t.bigint "reactable_id", null: false
    t.string "reaction_type", default: "useful", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reactable_type", "reactable_id"], name: "index_reactions_on_reactable"
    t.index ["reaction_type"], name: "index_reactions_on_reaction_type"
    t.index ["user_id", "reactable_type", "reactable_id"], name: "idx_reactions_unique_user_reactable", unique: true
    t.index ["user_id"], name: "index_reactions_on_user_id"
  end

  create_table "recommendation_placements", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "category_id"
    t.string "placement_type", default: "sponsored", null: false
    t.string "state_code", limit: 2
    t.integer "slot_position", default: 1, null: false
    t.datetime "starts_at", null: false
    t.datetime "ends_at", null: false
    t.integer "max_impressions"
    t.integer "current_impressions", default: 0, null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["active", "state_code", "category_id", "starts_at", "ends_at"], name: "idx_rec_placements_lookup"
    t.index ["category_id"], name: "index_recommendation_placements_on_category_id"
    t.index ["company_id"], name: "index_recommendation_placements_on_company_id"
    t.index ["placement_type"], name: "index_recommendation_placements_on_placement_type"
  end

  create_table "review_aggregates", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "category_id"
    t.decimal "average_rating", precision: 3, scale: 2, default: "0.0", null: false
    t.integer "total_reviews", default: 0, null: false
    t.jsonb "scores_distribution", default: {}, null: false
    t.jsonb "criteria_breakdown", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.decimal "nps_score", precision: 4, scale: 2
    t.integer "nps_responses", default: 0, null: false
    t.decimal "recommendation_rate", precision: 4, scale: 2
    t.jsonb "rating_classification_distribution", default: {}, null: false
    t.index ["category_id"], name: "index_review_aggregates_on_category_id"
    t.index ["company_id", "category_id"], name: "idx_rev_agg_company_category", unique: true
    t.index ["company_id"], name: "index_review_aggregates_on_company_id"
  end

  create_table "review_audit_events", force: :cascade do |t|
    t.bigint "review_id", null: false
    t.string "actor_type"
    t.bigint "actor_id"
    t.string "event_type", null: false
    t.jsonb "previous_value", default: {}, null: false
    t.jsonb "new_value", default: {}, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_type", "actor_id"], name: "index_review_audit_events_on_actor_type_and_actor_id"
    t.index ["event_type"], name: "index_review_audit_events_on_event_type"
    t.index ["review_id", "created_at"], name: "index_review_audit_events_on_review_id_and_created_at"
    t.index ["review_id"], name: "index_review_audit_events_on_review_id"
  end

  create_table "review_criterion_scores", force: :cascade do |t|
    t.bigint "review_id", null: false
    t.bigint "rating_criterion_id", null: false
    t.decimal "score", precision: 2, scale: 1
    t.boolean "not_applicable", default: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "title_snapshot"
    t.decimal "weight_snapshot", precision: 3, scale: 2
    t.index ["rating_criterion_id"], name: "index_review_criterion_scores_on_rating_criterion_id"
    t.index ["review_id", "rating_criterion_id"], name: "idx_review_criterion_unique", unique: true
    t.index ["review_id"], name: "index_review_criterion_scores_on_review_id"
    t.check_constraint "score >= 1::numeric AND score <= 5::numeric", name: "ck_review_criterion_valid_score"
  end

  create_table "review_decision_logs", force: :cascade do |t|
    t.bigint "review_id", null: false
    t.bigint "admin_user_id", null: false
    t.string "action", null: false
    t.string "previous_status"
    t.string "new_status"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["admin_user_id"], name: "index_review_decision_logs_on_admin_user_id"
    t.index ["review_id"], name: "index_review_decision_logs_on_review_id"
  end

  create_table "review_form_events", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "review_form_id", null: false
    t.string "event_type", null: false
    t.string "source", default: "link", null: false
    t.string "ip_hash"
    t.string "referrer"
    t.string "user_agent"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_review_form_events_on_company_id"
    t.index ["review_form_id", "event_type", "created_at"], name: "idx_review_form_events_type_time"
    t.index ["review_form_id"], name: "index_review_form_events_on_review_form_id"
  end

  create_table "review_forms", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "name", null: false
    t.string "public_title", null: false
    t.text "public_description"
    t.string "form_type", default: "general", null: false
    t.string "slug", null: false
    t.string "token", null: false
    t.string "status", default: "active", null: false
    t.boolean "is_default", default: false, null: false
    t.jsonb "settings", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "slug"], name: "index_review_forms_on_company_id_and_slug", unique: true
    t.index ["company_id", "status"], name: "index_review_forms_on_company_id_and_status"
    t.index ["company_id"], name: "index_review_forms_on_company_id"
    t.index ["token"], name: "index_review_forms_on_token", unique: true
  end

  create_table "review_media", force: :cascade do |t|
    t.bigint "review_id"
    t.bigint "upload_session_id", null: false
    t.bigint "user_id", null: false
    t.string "media_type", default: "image", null: false
    t.string "status", default: "pending", null: false
    t.integer "sort_order", default: 0, null: false
    t.string "content_type"
    t.bigint "byte_size"
    t.integer "width"
    t.integer "height"
    t.string "moderation_status", default: "pending", null: false
    t.text "rejected_reason"
    t.string "moderated_by_type"
    t.bigint "moderated_by_id"
    t.datetime "moderated_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["moderated_by_type", "moderated_by_id"], name: "index_review_media_on_moderated_by_type_and_moderated_by_id"
    t.index ["moderation_status"], name: "index_review_media_on_moderation_status"
    t.index ["review_id", "sort_order"], name: "index_review_media_on_review_id_and_sort_order"
    t.index ["review_id"], name: "index_review_media_on_review_id"
    t.index ["status"], name: "index_review_media_on_status"
    t.index ["upload_session_id"], name: "index_review_media_on_upload_session_id"
    t.index ["user_id"], name: "index_review_media_on_user_id"
  end

  create_table "review_upload_sessions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.uuid "uuid", default: -> { "gen_random_uuid()" }, null: false
    t.string "status", default: "active", null: false
    t.datetime "expires_at", null: false
    t.datetime "finalized_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "status", "expires_at"], name: "idx_review_upload_sessions_availability"
    t.index ["user_id"], name: "index_review_upload_sessions_on_user_id"
    t.index ["uuid"], name: "index_review_upload_sessions_on_uuid", unique: true
  end

  create_table "review_votes", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "review_id", null: false
    t.string "vote_type"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["review_id"], name: "index_review_votes_on_review_id"
    t.index ["user_id", "review_id"], name: "index_review_votes_on_user_id_and_review_id", unique: true
    t.index ["user_id"], name: "index_review_votes_on_user_id"
  end

  create_table "reviewer_brand_usage_events", force: :cascade do |t|
    t.bigint "reviewer_brand_usage_id", null: false
    t.bigint "actor_id"
    t.string "action", null: false
    t.string "old_status"
    t.string "new_status"
    t.jsonb "metadata", default: {}, null: false
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_reviewer_brand_usage_events_on_actor_id"
    t.index ["reviewer_brand_usage_id", "created_at"], name: "idx_rbue_timeline"
    t.index ["reviewer_brand_usage_id"], name: "index_reviewer_brand_usage_events_on_reviewer_brand_usage_id"
  end

  create_table "reviewer_brand_usages", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "brand_id", null: false
    t.string "usage_context", limit: 40, null: false
    t.string "source", limit: 32, default: "manual", null: false
    t.bigint "source_review_id"
    t.date "experience_since"
    t.text "description"
    t.string "visibility", limit: 16, default: "private", null: false
    t.string "consent_version", limit: 32
    t.datetime "opted_in_at"
    t.string "verification_status", limit: 32, default: "self_declared", null: false
    t.string "status", limit: 16, default: "active", null: false
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["brand_id", "visibility", "status"], name: "idx_rbu_public", where: "(((visibility)::text = 'public'::text) AND ((status)::text = 'active'::text))"
    t.index ["brand_id"], name: "index_reviewer_brand_usages_on_brand_id"
    t.index ["source_review_id"], name: "index_reviewer_brand_usages_on_source_review_id"
    t.index ["user_id", "brand_id", "usage_context"], name: "uq_reviewer_brand_context", unique: true
    t.index ["user_id", "status"], name: "idx_rbu_user_status"
    t.index ["user_id"], name: "index_reviewer_brand_usages_on_user_id"
  end

  create_table "reviewer_portfolio_project_brands", force: :cascade do |t|
    t.bigint "reviewer_portfolio_project_id", null: false
    t.bigint "reviewer_brand_usage_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reviewer_brand_usage_id"], name: "idx_port_proj_brands_on_usage_id"
    t.index ["reviewer_portfolio_project_id", "reviewer_brand_usage_id"], name: "idx_uniq_port_proj_brand", unique: true
    t.index ["reviewer_portfolio_project_id"], name: "idx_port_proj_brands_on_proj_id"
  end

  create_table "reviewer_portfolio_project_events", force: :cascade do |t|
    t.bigint "reviewer_portfolio_project_id", null: false
    t.bigint "actor_id", null: false
    t.string "action", limit: 40, null: false
    t.string "old_status", limit: 30
    t.string "new_status", limit: 30
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["actor_id"], name: "index_reviewer_portfolio_project_events_on_actor_id"
    t.index ["reviewer_portfolio_project_id", "created_at"], name: "idx_port_proj_events_created_at"
    t.index ["reviewer_portfolio_project_id"], name: "idx_port_proj_events_on_proj_id"
  end

  create_table "reviewer_portfolio_projects", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", limit: 160, null: false
    t.string "project_type", limit: 32, null: false
    t.string "city", limit: 100
    t.string "state", limit: 2
    t.date "started_at"
    t.date "completed_at"
    t.decimal "capacity_kwp", precision: 12, scale: 3
    t.string "visibility", limit: 20, default: "private", null: false
    t.string "consent_version", limit: 50
    t.datetime "opted_in_at"
    t.string "verification_status", limit: 30, default: "self_declared", null: false
    t.string "status", limit: 20, default: "active", null: false
    t.text "description"
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "created_at"], name: "index_reviewer_portfolio_projects_on_user_id_and_created_at"
    t.index ["user_id", "status"], name: "index_reviewer_portfolio_projects_on_user_id_and_status"
    t.index ["user_id"], name: "index_reviewer_portfolio_projects_on_user_id"
    t.index ["visibility"], name: "index_reviewer_portfolio_projects_on_visibility"
  end

  create_table "reviewer_profiles", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "profession"
    t.string "company_name"
    t.text "bio"
    t.date "birth_date"
    t.string "linkedin_url"
    t.string "instagram_url"
    t.string "website_url"
    t.boolean "public_profile", default: false, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "public_slug"
    t.boolean "creator_enabled", default: false, null: false
    t.string "public_headline"
    t.text "public_bio"
    t.string "youtube_url"
    t.boolean "public_email_enabled", default: false, null: false
    t.boolean "lead_capture_enabled", default: true, null: false
    t.string "whatsapp_url", limit: 500
    t.integer "tree_views_count", default: 0, null: false
    t.index ["public_slug"], name: "index_reviewer_profiles_on_public_slug", unique: true, where: "(public_slug IS NOT NULL)"
    t.index ["user_id"], name: "index_reviewer_profiles_on_user_id", unique: true
  end

  create_table "reviewer_publication_comments", force: :cascade do |t|
    t.bigint "reviewer_publication_id", null: false
    t.bigint "user_id"
    t.string "name", null: false
    t.string "email", null: false
    t.text "body", null: false
    t.string "status", default: "active", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "ip_address"
    t.index ["ip_address", "created_at"], name: "idx_publication_comments_ip_created"
    t.index ["reviewer_publication_id", "status", "created_at"], name: "idx_creator_comments_feed"
    t.index ["reviewer_publication_id"], name: "index_reviewer_publication_comments_on_reviewer_publication_id"
    t.index ["user_id"], name: "index_reviewer_publication_comments_on_user_id"
  end

  create_table "reviewer_publication_events", force: :cascade do |t|
    t.bigint "reviewer_publication_id", null: false
    t.bigint "user_id"
    t.string "event_name", null: false
    t.string "session_id"
    t.string "channel"
    t.string "referrer"
    t.jsonb "metadata", default: {}, null: false
    t.string "ip_address"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reviewer_publication_id", "event_name", "created_at"], name: "idx_publication_events_lookup"
    t.index ["reviewer_publication_id"], name: "index_reviewer_publication_events_on_reviewer_publication_id"
    t.index ["user_id"], name: "index_reviewer_publication_events_on_user_id"
  end

  create_table "reviewer_publication_likes", force: :cascade do |t|
    t.bigint "reviewer_publication_id", null: false
    t.bigint "user_id"
    t.string "visitor_key"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reviewer_publication_id", "user_id"], name: "idx_publication_likes_user", unique: true
    t.index ["reviewer_publication_id", "visitor_key"], name: "idx_publication_likes_visitor", unique: true, where: "(visitor_key IS NOT NULL)"
    t.index ["reviewer_publication_id"], name: "index_reviewer_publication_likes_on_reviewer_publication_id"
    t.index ["user_id"], name: "index_reviewer_publication_likes_on_user_id"
  end

  create_table "reviewer_publications", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "title", null: false
    t.string "slug", null: false
    t.text "excerpt"
    t.text "body", null: false
    t.string "status", default: "draft", null: false
    t.string "publication_type", default: "article", null: false
    t.string "category"
    t.datetime "published_at"
    t.boolean "comments_enabled", default: true, null: false
    t.boolean "lead_capture_enabled", default: false, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "moderation_status", default: "approved", null: false
    t.bigint "views_count", default: 0, null: false
    t.integer "likes_count", default: 0, null: false
    t.bigint "shares_count", default: 0, null: false
    t.index ["status", "published_at"], name: "index_reviewer_publications_on_status_and_published_at"
    t.index ["user_id", "published_at"], name: "idx_reviewer_publications_user_published", where: "((status)::text = 'published'::text)"
    t.index ["user_id", "slug"], name: "index_reviewer_publications_on_user_id_and_slug", unique: true
    t.index ["user_id", "status", "published_at"], name: "idx_reviewer_publications_public_feed"
    t.index ["user_id", "status"], name: "index_reviewer_publications_on_user_id_and_status"
    t.index ["user_id"], name: "index_reviewer_publications_on_user_id"
  end

  create_table "reviewer_solution_events", force: :cascade do |t|
    t.bigint "reviewer_solution_id", null: false
    t.bigint "actor_id"
    t.string "action", null: false
    t.string "old_status"
    t.string "new_status"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_reviewer_solution_events_on_actor_id"
    t.index ["reviewer_solution_id", "created_at"], name: "idx_reviewer_solution_events_timeline"
    t.index ["reviewer_solution_id"], name: "index_reviewer_solution_events_on_reviewer_solution_id"
  end

  create_table "reviewer_solutions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "name", null: false
    t.string "solution_type", null: false
    t.string "category", null: false
    t.boolean "verified", default: false, null: false
    t.string "company_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "status", default: "active", null: false
    t.bigint "brand_id"
    t.bigint "product_id"
    t.string "usage_context", limit: 40
    t.index ["brand_id"], name: "index_reviewer_solutions_on_brand_id"
    t.index ["product_id"], name: "index_reviewer_solutions_on_product_id"
    t.index ["solution_type"], name: "index_reviewer_solutions_on_solution_type"
    t.index ["status"], name: "index_reviewer_solutions_on_status"
    t.index ["user_id", "brand_id"], name: "idx_rs_user_brand"
    t.index ["user_id", "name"], name: "index_reviewer_solutions_on_user_id_and_name", unique: true
    t.index ["user_id"], name: "index_reviewer_solutions_on_user_id"
  end

  create_table "reviews", force: :cascade do |t|
    t.decimal "rating", precision: 2, scale: 1, null: false
    t.text "comment"
    t.bigint "user_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.boolean "verified", default: false
    t.boolean "featured", default: false
    t.integer "status", default: 0
    t.text "reply"
    t.datetime "replied_at"
    t.integer "display_order", default: 0, null: false
    t.integer "lock_version", default: 0, null: false
    t.string "headline"
    t.integer "project_type"
    t.integer "installation_status"
    t.decimal "estimated_power", precision: 10, scale: 2
    t.boolean "is_legacy", default: true, null: false
    t.jsonb "content_metadata", default: {}, null: false
    t.jsonb "metadata", default: {}, null: false
    t.bigint "category_id"
    t.jsonb "pros", default: [], null: false
    t.jsonb "cons", default: [], null: false
    t.text "buyer_tip"
    t.jsonb "project_context", default: {}, null: false
    t.jsonb "granular_scores_snapshot", default: {}, null: false
    t.string "capture_flow_source"
    t.integer "helpful_count", default: 0, null: false
    t.integer "read_count", default: 0, null: false
    t.string "reviewable_type"
    t.bigint "reviewable_id"
    t.bigint "review_form_id"
    t.jsonb "form_answers", default: {}, null: false
    t.string "verification_status", default: "pending", null: false
    t.integer "nps_score"
    t.string "sentiment", default: "unknown", null: false
    t.datetime "reply_deleted_at"
    t.text "moderation_notes"
    t.datetime "moderated_at"
    t.string "moderated_by_type"
    t.bigint "moderated_by_id"
    t.text "verification_notes"
    t.datetime "verified_at"
    t.string "verified_by_type"
    t.bigint "verified_by_id"
    t.datetime "approved_at"
    t.index ["category_id"], name: "index_reviews_on_category_id"
    t.index ["company_id", "created_at"], name: "index_reviews_on_company_id_and_created_at"
    t.index ["company_id", "nps_score"], name: "idx_reviews_analytics_nps", where: "(nps_score IS NOT NULL)"
    t.index ["company_id", "rating"], name: "index_reviews_on_company_id_and_rating", order: { rating: :desc }
    t.index ["company_id", "sentiment"], name: "idx_reviews_analytics_sentiment"
    t.index ["company_id", "status", "created_at"], name: "idx_reviews_analytics_base"
    t.index ["company_id", "status", "created_at"], name: "idx_reviews_company_status_time", order: { created_at: :desc }
    t.index ["company_id", "status", "featured", "display_order"], name: "idx_reviews_social_proof"
    t.index ["company_id", "user_id"], name: "index_reviews_on_company_id_and_user_id", unique: true
    t.index ["company_id"], name: "index_reviews_on_company_id"
    t.index ["content_metadata"], name: "index_reviews_on_content_metadata", using: :gin
    t.index ["created_at"], name: "index_reviews_on_created_at"
    t.index ["granular_scores_snapshot"], name: "index_reviews_on_granular_scores_snapshot", using: :gin
    t.index ["installation_status"], name: "index_reviews_on_installation_status"
    t.index ["metadata"], name: "index_reviews_on_metadata", using: :gin
    t.index ["moderated_by_type", "moderated_by_id"], name: "index_reviews_on_moderated_by_type_and_moderated_by_id"
    t.index ["project_context"], name: "index_reviews_on_project_context", using: :gin
    t.index ["project_type"], name: "index_reviews_on_project_type"
    t.index ["reply_deleted_at"], name: "index_reviews_on_reply_deleted_at"
    t.index ["review_form_id", "created_at"], name: "index_reviews_on_review_form_id_and_created_at"
    t.index ["review_form_id"], name: "index_reviews_on_review_form_id"
    t.index ["reviewable_type", "reviewable_id"], name: "index_reviews_on_reviewable_type_and_reviewable_id"
    t.index ["status", "approved_at"], name: "index_reviews_on_status_and_approved_at"
    t.index ["user_id", "company_id", "category_id"], name: "idx_reviews_user_company_category", unique: true
    t.index ["user_id"], name: "index_reviews_on_user_id"
    t.index ["verified_by_type", "verified_by_id"], name: "index_reviews_on_verified_by_type_and_verified_by_id"
    t.check_constraint "nps_score >= 0 AND nps_score <= 10", name: "ck_reviews_nps_score_range"
    t.check_constraint "rating >= 0::numeric AND rating <= 5::numeric", name: "chk_reviews_rating_range"
    t.check_constraint "rating >= 1::numeric AND rating <= 5::numeric", name: "ck_reviews_valid_rating"
  end

  create_table "sales_accounts", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "owner_id", null: false
    t.string "name", null: false
    t.string "domain"
    t.string "website"
    t.string "phone"
    t.string "email"
    t.string "city"
    t.string "state"
    t.string "country", default: "BR", null: false
    t.string "segment"
    t.string "company_size"
    t.string "source"
    t.string "source_detail"
    t.string "status", default: "prospecting", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "last_activity_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "lower((name)::text) gin_trgm_ops", name: "index_sales_accounts_on_lower_name_trgm", using: :gin
    t.index ["company_id"], name: "index_sales_accounts_on_company_id"
    t.index ["domain"], name: "index_sales_accounts_on_domain"
    t.index ["owner_id"], name: "index_sales_accounts_on_owner_id"
    t.index ["status"], name: "index_sales_accounts_on_status"
  end

  create_table "sales_activities", force: :cascade do |t|
    t.bigint "sales_account_id", null: false
    t.bigint "sales_opportunity_id"
    t.bigint "sales_contact_id"
    t.bigint "actor_id", null: false
    t.string "activity_type", null: false
    t.string "direction"
    t.string "subject"
    t.text "body"
    t.datetime "occurred_at", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_sales_activities_on_actor_id"
    t.index ["sales_account_id"], name: "index_sales_activities_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_activities_on_sales_contact_id"
    t.index ["sales_opportunity_id"], name: "index_sales_activities_on_sales_opportunity_id"
  end

  create_table "sales_ai_generations", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id", null: false
    t.string "feature", null: false
    t.string "action_name", null: false
    t.string "provider", default: "openrouter", null: false
    t.string "requested_model", null: false
    t.string "resolved_model"
    t.string "fallback_model_used"
    t.string "prompt_version", default: "crm-ai-v1", null: false
    t.string "status", default: "completed", null: false
    t.string "idempotency_key"
    t.jsonb "context_refs", default: {}, null: false
    t.jsonb "sources_used", default: [], null: false
    t.jsonb "missing_fields", default: [], null: false
    t.jsonb "warnings", default: [], null: false
    t.jsonb "output_json", default: {}, null: false
    t.integer "prompt_tokens", default: 0, null: false
    t.integer "completion_tokens", default: 0, null: false
    t.decimal "estimated_cost_usd", precision: 12, scale: 6, default: "0.0", null: false
    t.integer "latency_ms", default: 0, null: false
    t.string "error_code"
    t.string "error_message"
    t.string "user_decision"
    t.string "user_feedback_notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "user_id", "created_at"], name: "idx_sales_ai_generations_audit"
    t.index ["company_id", "user_id", "idempotency_key"], name: "idx_sales_ai_generations_idempotency", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["company_id"], name: "index_sales_ai_generations_on_company_id"
    t.index ["user_id"], name: "index_sales_ai_generations_on_user_id"
  end

  create_table "sales_ai_model_profiles", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "feature", null: false
    t.string "primary_model_id", null: false
    t.string "fallback_model_id"
    t.decimal "temperature", precision: 3, scale: 2, default: "0.3", null: false
    t.integer "max_tokens", default: 1200, null: false
    t.boolean "enabled", default: true, null: false
    t.integer "quota_daily", default: 200, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "feature"], name: "idx_sales_ai_profiles_company_feature", unique: true
    t.index ["company_id"], name: "index_sales_ai_model_profiles_on_company_id"
  end

  create_table "sales_ai_settings", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "provider", default: "openrouter", null: false
    t.boolean "enabled", default: true, null: false
    t.text "openrouter_api_key_ciphertext"
    t.string "openrouter_masked_key"
    t.string "openrouter_key_status", default: "unconfigured", null: false
    t.datetime "openrouter_key_rotated_at"
    t.datetime "openrouter_last_tested_at"
    t.integer "openrouter_last_latency_ms"
    t.string "openrouter_last_error"
    t.decimal "monthly_budget_usd", precision: 10, scale: 4, default: "50.0", null: false
    t.integer "daily_user_limit", default: 100, null: false
    t.boolean "fallback_enabled", default: true, null: false
    t.boolean "require_zdr", default: false, null: false
    t.jsonb "allowed_models", default: [], null: false
    t.jsonb "allowed_context_fields", default: [], null: false
    t.jsonb "policies", default: {}, null: false
    t.bigint "updated_by_user_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "idx_sales_ai_settings_company_unique", unique: true
  end

  create_table "sales_api_keys", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "company_id"
    t.string "name", null: false
    t.string "key_prefix", null: false
    t.string "key_digest", null: false
    t.jsonb "scopes", default: [], null: false
    t.datetime "last_used_at"
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "expires_at"
    t.index ["company_id"], name: "index_sales_api_keys_on_company_id"
    t.index ["key_digest"], name: "index_sales_api_keys_on_key_digest", unique: true
    t.index ["user_id"], name: "index_sales_api_keys_on_user_id"
  end

  create_table "sales_audiences", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "created_by_id", null: false
    t.string "name", null: false
    t.text "description"
    t.string "kind", default: "dynamic", null: false
    t.jsonb "filter_definition", default: {}, null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "active", "updated_at"], name: "index_sales_audiences_on_company_id_and_active_and_updated_at"
    t.index ["company_id"], name: "index_sales_audiences_on_company_id"
    t.index ["created_by_id"], name: "index_sales_audiences_on_created_by_id"
    t.check_constraint "kind::text = 'dynamic'::text", name: "sales_audiences_kind"
  end

  create_table "sales_audit_logs", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "actor_id"
    t.string "action", null: false
    t.string "auditable_type", null: false
    t.bigint "auditable_id", null: false
    t.jsonb "changeset", default: {}, null: false
    t.string "request_id"
    t.inet "ip"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_sales_audit_logs_on_actor_id"
    t.index ["auditable_type", "auditable_id"], name: "index_sales_audit_logs_on_auditable_type_and_auditable_id"
    t.index ["company_id"], name: "index_sales_audit_logs_on_company_id"
  end

  create_table "sales_campaign_daily_metrics", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_campaign_id", null: false
    t.date "metric_date", null: false
    t.integer "sent_count", default: 0, null: false
    t.integer "delivered_count", default: 0, null: false
    t.integer "open_count", default: 0, null: false
    t.integer "click_count", default: 0, null: false
    t.integer "bounce_count", default: 0, null: false
    t.integer "unsubscribe_count", default: 0, null: false
    t.bigint "revenue_cents", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "metric_date"], name: "idx_campaign_daily_metrics_company_date"
    t.index ["sales_campaign_id", "metric_date"], name: "idx_campaign_daily_metrics_uniq", unique: true
  end

  create_table "sales_campaign_recipients", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_campaign_id", null: false
    t.bigint "sales_contact_id"
    t.bigint "sales_account_id"
    t.bigint "sales_email_message_id"
    t.string "email", null: false
    t.string "first_name"
    t.string "status", default: "pending", null: false
    t.text "error_message"
    t.datetime "sent_at"
    t.datetime "delivered_at"
    t.datetime "opened_at"
    t.datetime "clicked_at"
    t.datetime "bounced_at"
    t.datetime "unsubscribed_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "sales_campaign_id", "status"], name: "idx_campaign_recipients_status"
    t.index ["sales_campaign_id", "email"], name: "idx_campaign_recipients_campaign_email", unique: true
    t.index ["sales_contact_id"], name: "idx_campaign_recipients_contact"
    t.index ["sales_email_message_id"], name: "idx_campaign_recipients_email_msg"
  end

  create_table "sales_campaigns", force: :cascade do |t|
    t.bigint "company_id"
    t.string "name", null: false
    t.string "source"
    t.string "medium"
    t.string "campaign_key", null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "status", default: "draft", null: false
    t.string "campaign_type", default: "email_broadcast", null: false
    t.jsonb "audience_filter", default: {}, null: false
    t.datetime "scheduled_at"
    t.datetime "started_at"
    t.datetime "completed_at"
    t.integer "total_recipients", default: 0, null: false
    t.integer "processed_recipients", default: 0, null: false
    t.integer "sent_count", default: 0, null: false
    t.integer "delivered_count", default: 0, null: false
    t.integer "opened_count", default: 0, null: false
    t.integer "clicked_count", default: 0, null: false
    t.integer "bounced_count", default: 0, null: false
    t.integer "unsubscribed_count", default: 0, null: false
    t.bigint "revenue_attributed_cents", default: 0, null: false
    t.bigint "email_template_id"
    t.bigint "user_id"
    t.bigint "audience_id"
    t.jsonb "template_snapshot", default: {}, null: false
    t.datetime "template_snapshot_at"
    t.index ["audience_id"], name: "index_sales_campaigns_on_audience_id"
    t.index ["company_id", "campaign_key"], name: "index_sales_campaigns_on_company_id_and_campaign_key", unique: true
    t.index ["company_id", "campaign_type"], name: "idx_sales_campaigns_company_type"
    t.index ["company_id", "created_at"], name: "index_sales_campaigns_on_company_id_and_created_at", order: { created_at: :desc }
    t.index ["company_id", "status"], name: "idx_sales_campaigns_company_status"
    t.index ["company_id"], name: "index_sales_campaigns_on_company_id"
    t.index ["email_template_id"], name: "idx_sales_campaigns_email_template_id"
    t.index ["template_snapshot_at"], name: "index_sales_campaigns_on_template_snapshot_at"
    t.index ["user_id"], name: "idx_sales_campaigns_user_id"
  end

  create_table "sales_competitors", force: :cascade do |t|
    t.string "name", null: false
    t.string "normalized_name", null: false
    t.string "website"
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["normalized_name"], name: "index_sales_competitors_on_normalized_name", unique: true
  end

  create_table "sales_consents", force: :cascade do |t|
    t.bigint "contact_id", null: false
    t.string "purpose", null: false
    t.string "lawful_basis", null: false
    t.boolean "granted", default: false, null: false
    t.datetime "granted_at"
    t.datetime "revoked_at"
    t.datetime "expires_at"
    t.string "source"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["contact_id", "purpose"], name: "index_sales_consents_on_contact_id_and_purpose", unique: true
    t.index ["contact_id"], name: "index_sales_consents_on_contact_id"
  end

  create_table "sales_contact_employments", force: :cascade do |t|
    t.bigint "sales_contact_id", null: false
    t.bigint "sales_account_id", null: false
    t.string "job_title"
    t.string "department"
    t.string "seniority"
    t.string "relationship_type", default: "employee", null: false
    t.boolean "is_current", default: true, null: false
    t.boolean "is_primary", default: true, null: false
    t.datetime "started_at"
    t.datetime "ended_at"
    t.string "source"
    t.string "source_url"
    t.float "confidence"
    t.datetime "verified_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["is_current"], name: "index_sales_contact_employments_on_is_current"
    t.index ["is_primary"], name: "index_sales_contact_employments_on_is_primary"
    t.index ["sales_account_id"], name: "index_sales_contact_employments_on_sales_account_id"
    t.index ["sales_contact_id", "sales_account_id"], name: "idx_sales_contact_employments_contact_account"
    t.index ["sales_contact_id"], name: "index_sales_contact_employments_on_sales_contact_id"
  end

  create_table "sales_contact_imports", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id", null: false
    t.string "filename", null: false
    t.string "status", default: "uploaded", null: false
    t.integer "total_rows", default: 0
    t.integer "valid_rows", default: 0
    t.integer "invalid_rows", default: 0
    t.integer "duplicate_rows", default: 0
    t.integer "imported_rows", default: 0
    t.integer "failed_rows", default: 0
    t.jsonb "mapping_jsonb", default: {}
    t.jsonb "options_jsonb", default: {}
    t.jsonb "error_summary_jsonb", default: {}
    t.datetime "started_at"
    t.datetime "completed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "status"], name: "index_sales_contact_imports_on_company_id_and_status"
    t.index ["company_id"], name: "index_sales_contact_imports_on_company_id"
    t.index ["user_id"], name: "index_sales_contact_imports_on_user_id"
  end

  create_table "sales_contact_list_memberships", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_contact_list_id", null: false
    t.bigint "sales_contact_id", null: false
    t.string "source", default: "manual"
    t.datetime "created_at", null: false
    t.index ["company_id"], name: "index_sales_contact_list_memberships_on_company_id"
    t.index ["sales_contact_id"], name: "index_sales_contact_list_memberships_on_sales_contact_id"
    t.index ["sales_contact_list_id", "sales_contact_id"], name: "idx_sales_contact_list_memberships_unique", unique: true
    t.index ["sales_contact_list_id"], name: "index_sales_contact_list_memberships_on_sales_contact_list_id"
  end

  create_table "sales_contact_lists", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "created_by_id"
    t.string "name", null: false
    t.text "description"
    t.string "kind", default: "static", null: false
    t.boolean "active", default: true, null: false
    t.integer "contacts_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "active"], name: "index_sales_contact_lists_on_company_id_and_active"
    t.index ["company_id"], name: "index_sales_contact_lists_on_company_id"
  end

  create_table "sales_contact_methods", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "sales_contact_id", null: false
    t.string "kind", null: false
    t.text "value", null: false
    t.text "normalized_value", null: false
    t.string "label", default: "Trabalho"
    t.boolean "is_primary", default: false, null: false
    t.integer "position", default: 0, null: false
    t.string "source", default: "manual", null: false
    t.bigint "created_by_id"
    t.bigint "updated_by_id"
    t.datetime "archived_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "sales_contact_id", "kind"], name: "idx_contact_methods_tenant_contact_kind"
    t.index ["company_id"], name: "index_sales_contact_methods_on_company_id"
    t.index ["created_by_id"], name: "index_sales_contact_methods_on_created_by_id"
    t.index ["sales_contact_id", "kind", "normalized_value"], name: "idx_contact_methods_unique_active", unique: true, where: "(archived_at IS NULL)"
    t.index ["sales_contact_id", "kind"], name: "idx_contact_methods_single_primary", unique: true, where: "((is_primary = true) AND (archived_at IS NULL))"
    t.index ["sales_contact_id"], name: "index_sales_contact_methods_on_sales_contact_id"
    t.index ["updated_by_id"], name: "index_sales_contact_methods_on_updated_by_id"
  end

  create_table "sales_contacts", force: :cascade do |t|
    t.bigint "sales_account_id", null: false
    t.bigint "user_id"
    t.string "first_name", null: false
    t.string "last_name"
    t.string "email"
    t.string "phone"
    t.string "whatsapp"
    t.string "job_title"
    t.string "linkedin_url"
    t.string "decision_role"
    t.boolean "is_primary", default: false, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "lower((first_name)::text) gin_trgm_ops", name: "index_sales_contacts_on_lower_first_name_trgm", using: :gin
    t.index "sales_account_id, lower((email)::text)", name: "index_sales_contacts_on_account_and_normalized_email", unique: true, where: "((email IS NOT NULL) AND (btrim((email)::text) <> ''::text))"
    t.index ["email"], name: "index_sales_contacts_on_email"
    t.index ["sales_account_id"], name: "index_sales_contacts_on_sales_account_id"
    t.index ["user_id"], name: "index_sales_contacts_on_user_id"
  end

  create_table "sales_custom_field_definitions", force: :cascade do |t|
    t.bigint "company_id"
    t.string "entity_type", null: false
    t.string "key", null: false
    t.string "label", null: false
    t.string "field_type", null: false
    t.boolean "required", default: false, null: false
    t.integer "position", default: 0, null: false
    t.jsonb "options", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "entity_type", "key"], name: "idx_sales_custom_fields_key", unique: true
    t.index ["company_id"], name: "index_sales_custom_field_definitions_on_company_id"
  end

  create_table "sales_custom_field_values", force: :cascade do |t|
    t.bigint "definition_id", null: false
    t.string "entity_type", null: false
    t.bigint "entity_id", null: false
    t.text "value"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["definition_id", "entity_type", "entity_id"], name: "idx_sales_custom_field_values_unique", unique: true
    t.index ["definition_id"], name: "index_sales_custom_field_values_on_definition_id"
  end

  create_table "sales_email_accounts", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "email", null: false
    t.string "provider", default: "ses", null: false
    t.text "access_token_encrypted"
    t.text "refresh_token_encrypted"
    t.string "sync_status", default: "idle", null: false
    t.datetime "last_synced_at"
    t.integer "messages_imported", default: 0, null: false
    t.integer "messages_failed", default: 0, null: false
    t.text "sync_error"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.string "provider_account_id"
    t.string "provider_region", default: "us"
    t.string "connection_status", default: "pending", null: false
    t.datetime "access_token_expires_at"
    t.jsonb "granted_scopes", default: []
    t.index ["company_id", "provider", "email"], name: "idx_email_accounts_company_provider_email", unique: true
    t.index ["company_id", "provider", "provider_account_id"], name: "idx_crm_mailbox_provider_identity", unique: true, where: "(provider_account_id IS NOT NULL)"
    t.index ["company_id"], name: "index_sales_email_accounts_on_company_id"
    t.index ["user_id", "email"], name: "index_sales_email_accounts_on_user_id_and_email", unique: true
    t.index ["user_id"], name: "index_sales_email_accounts_on_user_id"
  end

  create_table "sales_email_assets", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "uploaded_by_id", null: false
    t.string "name", null: false
    t.string "kind", default: "other", null: false
    t.string "status", default: "pending", null: false
    t.string "alt_text"
    t.integer "width_px"
    t.integer "height_px"
    t.string "mime_type", null: false
    t.bigint "byte_size", null: false
    t.string "checksum_sha256"
    t.string "public_url"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "deleted_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "checksum_sha256"], name: "index_sales_email_assets_on_tenant_checksum"
    t.index ["company_id", "kind"], name: "index_sales_email_assets_on_tenant_kind"
    t.index ["company_id", "status", "created_at"], name: "index_sales_email_assets_on_tenant_status_date"
    t.index ["company_id"], name: "index_sales_email_assets_on_company_id"
    t.index ["uploaded_by_id"], name: "index_sales_email_assets_on_uploaded_by_id"
  end

  create_table "sales_email_attachments", force: :cascade do |t|
    t.bigint "sales_email_message_id", null: false
    t.string "file_name", null: false
    t.string "content_type", null: false
    t.bigint "file_size", default: 0, null: false
    t.boolean "inline", default: false, null: false
    t.string "content_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.index ["company_id"], name: "index_sales_email_attachments_on_company_id"
    t.index ["sales_email_message_id"], name: "index_sales_email_attachments_on_sales_email_message_id"
  end

  create_table "sales_email_events", force: :cascade do |t|
    t.bigint "sales_email_message_id", null: false
    t.string "provider_event_id"
    t.string "event_type", null: false
    t.string "url"
    t.string "user_agent"
    t.datetime "occurred_at", null: false
    t.jsonb "payload", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.string "source", default: "legacy", null: false
    t.datetime "received_at", null: false
    t.string "dedupe_key"
    t.string "signal_class", default: "unknown", null: false
    t.jsonb "classification_reasons", default: [], null: false
    t.integer "schema_version", default: 1, null: false
    t.bigint "timeline_sequence"
    t.index ["company_id", "dedupe_key"], name: "idx_sales_email_events_company_dedupe", unique: true, where: "(dedupe_key IS NOT NULL)"
    t.index ["company_id"], name: "index_sales_email_events_on_company_id"
    t.index ["provider_event_id"], name: "index_sales_email_events_on_provider_event_id", unique: true, where: "(provider_event_id IS NOT NULL)"
    t.index ["sales_email_message_id", "event_type"], name: "idx_sales_email_events_msg_event"
    t.index ["sales_email_message_id", "timeline_sequence"], name: "idx_sales_email_events_message_timeline_sequence"
    t.index ["sales_email_message_id"], name: "index_sales_email_events_on_sales_email_message_id"
  end

  create_table "sales_email_links", force: :cascade do |t|
    t.bigint "email_message_id", null: false
    t.string "token", null: false
    t.text "original_url", null: false
    t.integer "click_count", default: 0, null: false
    t.datetime "first_clicked_at"
    t.datetime "last_clicked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["email_message_id"], name: "index_sales_email_links_on_email_message_id"
    t.index ["token"], name: "index_sales_email_links_on_token", unique: true
  end

  create_table "sales_email_messages", force: :cascade do |t|
    t.bigint "sales_account_id"
    t.bigint "sales_contact_id"
    t.bigint "sales_opportunity_id"
    t.bigint "sender_user_id"
    t.string "provider", default: "aws_ses", null: false
    t.string "provider_message_id"
    t.string "from_email", null: false
    t.string "to_email", null: false
    t.string "cc"
    t.string "bcc"
    t.string "subject", null: false
    t.text "body_text"
    t.text "body_html"
    t.string "status", default: "queued", null: false
    t.datetime "sent_at"
    t.datetime "delivered_at"
    t.datetime "bounced_at"
    t.datetime "first_opened_at"
    t.datetime "last_opened_at"
    t.integer "open_count", default: 0, null: false
    t.datetime "first_clicked_at"
    t.datetime "last_clicked_at"
    t.integer "click_count", default: 0, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "sales_email_account_id"
    t.bigint "sales_email_thread_id"
    t.jsonb "body_json", default: {}
    t.string "in_reply_to"
    t.text "references_header"
    t.string "tracking_token"
    t.boolean "open_tracking_enabled", default: true, null: false
    t.boolean "click_tracking_enabled", default: true, null: false
    t.bigint "company_id", null: false
    t.string "message_id"
    t.bigint "sales_campaign_id"
    t.bigint "sales_campaign_recipient_id"
    t.bigint "sales_email_sequence_enrollment_step_id"
    t.string "direction", default: "outbound", null: false
    t.string "delivery_status", default: "queued", null: false
    t.string "engagement_status", default: "none", null: false
    t.integer "raw_open_signals", default: 0, null: false
    t.integer "unique_open_signals", default: 0, null: false
    t.integer "human_likely_open_signals", default: 0, null: false
    t.integer "proxy_open_signals", default: 0, null: false
    t.integer "bot_open_signals", default: 0, null: false
    t.integer "scanner_open_signals", default: 0, null: false
    t.integer "raw_clicks", default: 0, null: false
    t.integer "unique_clicks", default: 0, null: false
    t.integer "bot_clicks", default: 0, null: false
    t.integer "scanner_clicks", default: 0, null: false
    t.datetime "delayed_at"
    t.datetime "rejected_at"
    t.datetime "replied_at"
    t.string "provider_folder_id"
    t.datetime "provider_received_at"
    t.jsonb "raw_headers", default: {}
    t.bigint "parent_email_message_id"
    t.bigint "reply_mailbox_id"
    t.string "reply_to_email"
    t.string "transport_provider"
    t.string "rfc_message_id"
    t.string "in_reply_to_header"
    t.string "inbound_classification", default: "human_reply"
    t.jsonb "classification_reason", default: {}
    t.boolean "is_read", default: false, null: false
    t.datetime "read_at"
    t.index ["company_id", "in_reply_to_header"], name: "idx_sales_email_messages_company_in_reply_to"
    t.index ["company_id", "message_id"], name: "idx_sales_email_messages_company_message_id", unique: true, where: "(message_id IS NOT NULL)"
    t.index ["company_id", "rfc_message_id"], name: "idx_sales_email_messages_company_rfc_id"
    t.index ["company_id"], name: "index_sales_email_messages_on_company_id"
    t.index ["parent_email_message_id"], name: "index_sales_email_messages_on_parent_email_message_id"
    t.index ["provider_message_id"], name: "index_sales_email_messages_on_provider_message_id"
    t.index ["reply_mailbox_id"], name: "index_sales_email_messages_on_reply_mailbox_id"
    t.index ["sales_account_id"], name: "index_sales_email_messages_on_sales_account_id"
    t.index ["sales_campaign_id"], name: "idx_sales_email_messages_campaign"
    t.index ["sales_campaign_recipient_id"], name: "idx_sales_email_messages_recipient_unique", unique: true, where: "(sales_campaign_recipient_id IS NOT NULL)"
    t.index ["sales_contact_id"], name: "index_sales_email_messages_on_sales_contact_id"
    t.index ["sales_email_account_id", "is_read"], name: "idx_sales_email_messages_account_is_read"
    t.index ["sales_email_account_id", "provider_message_id"], name: "idx_crm_mailbox_message_identity", unique: true, where: "((sales_email_account_id IS NOT NULL) AND (provider_message_id IS NOT NULL))"
    t.index ["sales_email_account_id"], name: "index_sales_email_messages_on_sales_email_account_id"
    t.index ["sales_email_sequence_enrollment_step_id"], name: "idx_sales_email_messages_sequence_step_unique", unique: true, where: "(sales_email_sequence_enrollment_step_id IS NOT NULL)"
    t.index ["sales_email_thread_id"], name: "index_sales_email_messages_on_sales_email_thread_id"
    t.index ["sales_opportunity_id"], name: "index_sales_email_messages_on_sales_opportunity_id"
    t.index ["sender_user_id"], name: "index_sales_email_messages_on_sender_user_id"
    t.index ["sent_at"], name: "index_sales_email_messages_on_sent_at"
    t.index ["status"], name: "index_sales_email_messages_on_status"
    t.index ["tracking_token"], name: "index_sales_email_messages_on_tracking_token", unique: true
  end

  create_table "sales_email_participants", force: :cascade do |t|
    t.bigint "sales_email_message_id", null: false
    t.bigint "sales_contact_id"
    t.string "participant_type", null: false
    t.string "name"
    t.string "email", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.index ["company_id"], name: "index_sales_email_participants_on_company_id"
    t.index ["sales_contact_id"], name: "index_sales_email_participants_on_sales_contact_id"
    t.index ["sales_email_message_id", "participant_type"], name: "idx_email_participants_type"
    t.index ["sales_email_message_id"], name: "index_sales_email_participants_on_sales_email_message_id"
  end

  create_table "sales_email_sequence_enrollment_steps", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_email_sequence_enrollment_id", null: false
    t.bigint "sales_email_sequence_step_id", null: false
    t.integer "position", null: false
    t.string "status", default: "queued", null: false
    t.integer "attempt_count", default: 0, null: false
    t.datetime "next_attempt_at"
    t.datetime "completed_at"
    t.string "error_code"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "status", "next_attempt_at"], name: "idx_sales_sequence_enrollment_steps_pending"
    t.index ["company_id"], name: "idx_sales_seq_enrollment_steps_company"
    t.index ["sales_email_sequence_enrollment_id", "sales_email_sequence_step_id"], name: "idx_sales_sequence_enrollment_step_unique", unique: true
    t.index ["sales_email_sequence_enrollment_id"], name: "idx_sales_seq_enrollment_steps_enrollment"
    t.index ["sales_email_sequence_step_id"], name: "idx_sales_seq_enrollment_steps_definition"
  end

  create_table "sales_email_sequence_enrollments", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_email_sequence_id", null: false
    t.bigint "sales_contact_id", null: false
    t.bigint "sales_account_id", null: false
    t.bigint "sales_opportunity_id"
    t.bigint "owner_id", null: false
    t.string "status", default: "active", null: false
    t.integer "current_step", default: 0, null: false
    t.datetime "enrolled_at", null: false
    t.datetime "next_action_at"
    t.datetime "paused_at"
    t.datetime "stopped_at"
    t.string "stop_reason"
    t.datetime "completed_at"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "status", "next_action_at"], name: "idx_sales_sequence_enrollments_due"
    t.index ["company_id"], name: "idx_sales_seq_enroll_company"
    t.index ["owner_id"], name: "idx_sales_seq_enroll_owner"
    t.index ["sales_account_id"], name: "idx_sales_seq_enroll_account"
    t.index ["sales_contact_id"], name: "idx_sales_seq_enroll_contact"
    t.index ["sales_email_sequence_id", "sales_contact_id"], name: "idx_sales_sequence_enrollments_active_contact", unique: true, where: "((status)::text = ANY (ARRAY[('active'::character varying)::text, ('paused'::character varying)::text]))"
    t.index ["sales_email_sequence_id"], name: "idx_sales_seq_enroll_sequence"
    t.index ["sales_opportunity_id"], name: "idx_sales_seq_enroll_opportunity"
  end

  create_table "sales_email_sequence_steps", force: :cascade do |t|
    t.bigint "email_sequence_id", null: false
    t.bigint "email_template_id"
    t.integer "position", null: false
    t.integer "delay_days", default: 0, null: false
    t.string "step_type", default: "email", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["email_sequence_id", "position"], name: "idx_sequence_steps_position", unique: true
    t.index ["email_sequence_id"], name: "index_sales_email_sequence_steps_on_email_sequence_id"
    t.index ["email_template_id"], name: "index_sales_email_sequence_steps_on_email_template_id"
  end

  create_table "sales_email_sequences", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id"
    t.string "name", null: false
    t.text "description"
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_sales_email_sequences_on_company_id"
    t.index ["user_id"], name: "index_sales_email_sequences_on_user_id"
  end

  create_table "sales_email_signatures", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "sales_email_account_id"
    t.string "name", null: false
    t.text "body_html", null: false
    t.boolean "is_default", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.jsonb "settings", default: {}, null: false
    t.index ["company_id"], name: "index_sales_email_signatures_on_company_id"
    t.index ["sales_email_account_id"], name: "index_sales_email_signatures_on_sales_email_account_id"
    t.index ["user_id"], name: "index_sales_email_signatures_on_user_id"
  end

  create_table "sales_email_suppressions", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "email", null: false
    t.string "reason", null: false
    t.datetime "suppressed_at", default: -> { "CURRENT_TIMESTAMP" }, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "email"], name: "index_sales_email_suppressions_on_company_id_and_email", unique: true
    t.index ["company_id"], name: "index_sales_email_suppressions_on_company_id"
  end

  create_table "sales_email_sync_states", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_email_account_id", null: false
    t.string "provider_folder_id", null: false
    t.string "cursor"
    t.datetime "high_watermark_at"
    t.datetime "last_started_at"
    t.datetime "last_succeeded_at"
    t.string "last_error_code"
    t.integer "retry_count", default: 0, null: false
    t.datetime "lease_until"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_sales_email_sync_states_on_company_id"
    t.index ["sales_email_account_id", "provider_folder_id"], name: "idx_email_sync_states_account_folder", unique: true
    t.index ["sales_email_account_id"], name: "index_sales_email_sync_states_on_sales_email_account_id"
  end

  create_table "sales_email_templates", force: :cascade do |t|
    t.string "name", null: false
    t.string "subject_template", null: false
    t.jsonb "body_json", default: {}, null: false
    t.text "body_html"
    t.string "category", default: "outreach", null: false
    t.bigint "user_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.string "preheader"
    t.string "status", default: "active", null: false
    t.integer "schema_version", default: 1, null: false
    t.index ["company_id", "category"], name: "index_sales_email_templates_on_company_id_and_category"
    t.index ["company_id", "status"], name: "index_sales_email_templates_on_company_id_and_status"
    t.index ["company_id", "updated_at"], name: "index_sales_email_templates_on_company_id_and_updated_at"
    t.index ["company_id"], name: "index_sales_email_templates_on_company_id"
    t.index ["user_id"], name: "index_sales_email_templates_on_user_id"
  end

  create_table "sales_email_threads", force: :cascade do |t|
    t.string "provider_thread_id"
    t.string "subject_normalized"
    t.datetime "first_message_at"
    t.datetime "last_message_at"
    t.integer "message_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id", null: false
    t.bigint "sales_account_id"
    t.bigint "sales_contact_id"
    t.bigint "sales_email_account_id"
    t.bigint "assigned_user_id"
    t.string "status", default: "open", null: false
    t.bigint "sales_opportunity_id"
    t.index ["assigned_user_id"], name: "index_sales_email_threads_on_assigned_user_id"
    t.index ["company_id", "provider_thread_id"], name: "idx_email_threads_company_provider_id", unique: true
    t.index ["company_id", "sales_account_id", "sales_contact_id"], name: "idx_email_threads_tenant_account_contact"
    t.index ["company_id"], name: "index_sales_email_threads_on_company_id"
    t.index ["sales_account_id"], name: "index_sales_email_threads_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_email_threads_on_sales_contact_id"
    t.index ["sales_email_account_id", "status"], name: "idx_email_threads_account_status"
    t.index ["sales_email_account_id"], name: "index_sales_email_threads_on_sales_email_account_id"
    t.index ["sales_opportunity_id"], name: "index_sales_email_threads_on_sales_opportunity_id"
  end

  create_table "sales_energy_profiles", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.decimal "monthly_consumption_kwh", precision: 12, scale: 2
    t.decimal "tariff_brl_per_kwh", precision: 10, scale: 4
    t.string "utility"
    t.string "connection_type"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_sales_energy_profiles_on_account_id"
  end

  create_table "sales_form_submissions", force: :cascade do |t|
    t.bigint "form_id", null: false
    t.bigint "account_id"
    t.bigint "contact_id"
    t.bigint "campaign_id"
    t.string "idempotency_key", null: false
    t.jsonb "payload", default: {}, null: false
    t.string "status", default: "received", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_sales_form_submissions_on_account_id"
    t.index ["campaign_id"], name: "index_sales_form_submissions_on_campaign_id"
    t.index ["contact_id"], name: "index_sales_form_submissions_on_contact_id"
    t.index ["form_id"], name: "index_sales_form_submissions_on_form_id"
    t.index ["idempotency_key"], name: "index_sales_form_submissions_on_idempotency_key", unique: true
  end

  create_table "sales_forms", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "campaign_id"
    t.string "name", null: false
    t.string "slug", null: false
    t.boolean "active", default: true, null: false
    t.jsonb "fields", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "public_key", null: false
    t.index ["campaign_id"], name: "index_sales_forms_on_campaign_id"
    t.index ["company_id", "slug"], name: "index_sales_forms_on_company_id_and_slug", unique: true
    t.index ["company_id"], name: "index_sales_forms_on_company_id"
    t.index ["public_key"], name: "index_sales_forms_on_public_key", unique: true
  end

  create_table "sales_founder_inbox_items", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_account_id"
    t.bigint "sales_opportunity_id"
    t.bigint "mcp_approval_request_id"
    t.string "agent_id"
    t.string "kind", null: false
    t.string "status", default: "open", null: false
    t.string "title", null: false
    t.text "why", null: false
    t.jsonb "evidence", default: [], null: false
    t.string "recommended_action", null: false
    t.string "risk_tier", default: "r0", null: false
    t.boolean "approval_required", default: false, null: false
    t.string "dedupe_key", null: false
    t.jsonb "action_payload", default: {}, null: false
    t.datetime "observed_at", null: false
    t.datetime "resolved_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["agent_id"], name: "index_sales_founder_inbox_items_on_agent_id"
    t.index ["company_id", "dedupe_key"], name: "idx_sales_founder_inbox_items_dedupe", unique: true
    t.index ["company_id", "status", "observed_at"], name: "idx_sales_founder_inbox_items_queue"
    t.index ["company_id"], name: "index_sales_founder_inbox_items_on_company_id"
    t.index ["mcp_approval_request_id"], name: "index_sales_founder_inbox_items_on_mcp_approval_request_id"
    t.index ["sales_account_id"], name: "index_sales_founder_inbox_items_on_sales_account_id"
    t.index ["sales_opportunity_id"], name: "index_sales_founder_inbox_items_on_sales_opportunity_id"
  end

  create_table "sales_import_rows", force: :cascade do |t|
    t.uuid "sales_import_id", null: false
    t.integer "row_number", null: false
    t.jsonb "raw_data", default: {}
    t.jsonb "normalized_data", default: {}
    t.string "status", default: "pending", null: false
    t.string "fingerprint"
    t.jsonb "errors_json", default: []
    t.jsonb "warnings_json", default: []
    t.string "duplicate_type"
    t.string "duplicate_record_type"
    t.bigint "duplicate_record_id"
    t.string "result_record_type"
    t.bigint "result_record_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_import_id", "fingerprint"], name: "index_sales_import_rows_on_sales_import_id_and_fingerprint"
    t.index ["sales_import_id", "row_number"], name: "index_sales_import_rows_on_sales_import_id_and_row_number", unique: true
    t.index ["sales_import_id", "status"], name: "index_sales_import_rows_on_sales_import_id_and_status"
    t.index ["sales_import_id"], name: "index_sales_import_rows_on_sales_import_id"
  end

  create_table "sales_imports", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id", null: false
    t.string "entity_type", default: "lead", null: false
    t.string "filename", null: false
    t.string "status", default: "uploaded", null: false
    t.integer "total_rows", default: 0
    t.integer "processed_rows", default: 0
    t.integer "valid_rows", default: 0
    t.integer "invalid_rows", default: 0
    t.integer "duplicate_rows", default: 0
    t.integer "created_rows", default: 0
    t.integer "updated_rows", default: 0
    t.integer "skipped_rows", default: 0
    t.jsonb "mapping", default: {}
    t.jsonb "options", default: {}
    t.jsonb "error_summary", default: {}
    t.datetime "started_at"
    t.datetime "completed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "csv_headers", default: [], null: false
    t.index ["company_id", "created_at"], name: "index_sales_imports_on_company_id_and_created_at"
    t.index ["company_id", "status"], name: "index_sales_imports_on_company_id_and_status"
    t.index ["company_id"], name: "index_sales_imports_on_company_id"
    t.index ["user_id"], name: "index_sales_imports_on_user_id"
  end

  create_table "sales_integrations", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "created_by_id"
    t.string "provider", null: false
    t.string "name", null: false
    t.string "status", default: "active", null: false
    t.jsonb "settings", default: {}, null: false
    t.datetime "last_synced_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_sales_integrations_on_company_id"
    t.index ["created_by_id"], name: "index_sales_integrations_on_created_by_id"
  end

  create_table "sales_intelligence_signals", force: :cascade do |t|
    t.bigint "sales_account_id", null: false
    t.bigint "sales_contact_id"
    t.bigint "sales_opportunity_id"
    t.string "signal_type", null: false
    t.string "severity", default: "info", null: false
    t.float "confidence", default: 1.0, null: false
    t.string "title", null: false
    t.text "description"
    t.string "source_type"
    t.bigint "source_id"
    t.datetime "detected_at", null: false
    t.datetime "expires_at"
    t.datetime "acknowledged_at"
    t.bigint "acknowledged_by_id"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["acknowledged_at"], name: "index_sales_intelligence_signals_on_acknowledged_at"
    t.index ["acknowledged_by_id"], name: "index_sales_intelligence_signals_on_acknowledged_by_id"
    t.index ["detected_at"], name: "index_sales_intelligence_signals_on_detected_at"
    t.index ["sales_account_id", "signal_type"], name: "index_sales_signals_account_type_active", where: "(acknowledged_at IS NULL)"
    t.index ["sales_account_id"], name: "index_sales_intelligence_signals_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_intelligence_signals_on_sales_contact_id"
    t.index ["sales_opportunity_id"], name: "index_sales_intelligence_signals_on_sales_opportunity_id"
  end

  create_table "sales_message_templates", force: :cascade do |t|
    t.string "name", null: false
    t.string "channel", default: "email", null: false
    t.string "subject"
    t.text "body", null: false
    t.string "category", default: "first_contact", null: false
    t.boolean "active", default: true, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["channel", "category"], name: "index_sales_message_templates_on_channel_and_category"
  end

  create_table "sales_notes", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "account_id"
    t.bigint "opportunity_id"
    t.bigint "contact_id"
    t.bigint "author_id", null: false
    t.string "title"
    t.text "body", null: false
    t.boolean "pinned", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id", "created_at"], name: "index_sales_notes_on_account_id_and_created_at"
    t.index ["account_id"], name: "index_sales_notes_on_account_id"
    t.index ["author_id"], name: "index_sales_notes_on_author_id"
    t.index ["company_id"], name: "index_sales_notes_on_company_id"
    t.index ["contact_id"], name: "index_sales_notes_on_contact_id"
    t.index ["opportunity_id"], name: "index_sales_notes_on_opportunity_id"
  end

  create_table "sales_opportunities", force: :cascade do |t|
    t.bigint "sales_account_id", null: false
    t.bigint "primary_contact_id"
    t.bigint "sales_pipeline_id", null: false
    t.bigint "sales_stage_id", null: false
    t.bigint "owner_id", null: false
    t.string "name", null: false
    t.bigint "value_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.integer "probability", default: 0, null: false
    t.boolean "probability_overridden", default: false, null: false
    t.string "priority", default: "medium", null: false
    t.string "source"
    t.string "status", default: "open", null: false
    t.date "expected_close_date"
    t.datetime "next_activity_at"
    t.datetime "last_activity_at"
    t.datetime "stage_entered_at"
    t.datetime "won_at"
    t.datetime "lost_at"
    t.string "lost_reason"
    t.text "lost_notes"
    t.jsonb "metadata", default: {}, null: false
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "temperature", default: "cold", null: false
    t.bigint "source_id"
    t.bigint "sales_timeline_sequence", default: 0, null: false
    t.index "lower((name)::text) gin_trgm_ops", name: "index_sales_opportunities_on_lower_name_trgm", using: :gin
    t.index ["next_activity_at"], name: "index_sales_opportunities_on_next_activity_at"
    t.index ["owner_id"], name: "index_sales_opportunities_on_owner_id"
    t.index ["primary_contact_id"], name: "index_sales_opportunities_on_primary_contact_id"
    t.index ["sales_account_id"], name: "index_sales_opportunities_on_sales_account_id"
    t.index ["sales_pipeline_id"], name: "index_sales_opportunities_on_sales_pipeline_id"
    t.index ["sales_stage_id"], name: "index_sales_opportunities_on_sales_stage_id"
    t.index ["source_id"], name: "index_sales_opportunities_on_source_id"
    t.index ["status"], name: "index_sales_opportunities_on_status"
  end

  create_table "sales_opportunity_competitors", force: :cascade do |t|
    t.bigint "sales_opportunity_id", null: false
    t.bigint "sales_competitor_id", null: false
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_competitor_id"], name: "index_sales_opportunity_competitors_on_sales_competitor_id"
    t.index ["sales_opportunity_id", "sales_competitor_id"], name: "idx_opp_competitors_unique", unique: true
    t.index ["sales_opportunity_id"], name: "index_sales_opportunity_competitors_on_sales_opportunity_id"
  end

  create_table "sales_opportunity_contacts", force: :cascade do |t|
    t.bigint "sales_opportunity_id", null: false
    t.bigint "sales_contact_id", null: false
    t.string "role", default: "decision_maker", null: false
    t.string "influence", default: "medium", null: false
    t.string "support_level", default: "neutral", null: false
    t.boolean "is_primary", default: false, null: false
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_contact_id"], name: "index_sales_opportunity_contacts_on_sales_contact_id"
    t.index ["sales_opportunity_id", "sales_contact_id"], name: "idx_opp_contacts_unique", unique: true
    t.index ["sales_opportunity_id", "sales_contact_id"], name: "index_sales_opp_contacts_unique", unique: true
    t.index ["sales_opportunity_id"], name: "index_sales_opportunity_contacts_on_sales_opportunity_id"
  end

  create_table "sales_opportunity_installments", force: :cascade do |t|
    t.bigint "sales_opportunity_id", null: false
    t.integer "installment_number", default: 1, null: false
    t.date "due_date", null: false
    t.bigint "amount_cents", default: 0, null: false
    t.string "status", default: "planned", null: false
    t.datetime "paid_at"
    t.text "notes"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["due_date"], name: "index_sales_opportunity_installments_on_due_date"
    t.index ["sales_opportunity_id", "installment_number"], name: "idx_sales_opp_installments_unique_number", unique: true
    t.index ["sales_opportunity_id"], name: "idx_sales_opp_installments_on_opp_id"
    t.index ["status"], name: "index_sales_opportunity_installments_on_status"
  end

  create_table "sales_opportunity_line_items", force: :cascade do |t|
    t.bigint "opportunity_id", null: false
    t.bigint "product_id", null: false
    t.decimal "quantity", precision: 12, scale: 3, default: "1.0", null: false
    t.integer "unit_price_cents", null: false
    t.integer "discount_cents", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["opportunity_id"], name: "index_sales_opportunity_line_items_on_opportunity_id"
    t.index ["product_id"], name: "index_sales_opportunity_line_items_on_product_id"
  end

  create_table "sales_permissions", force: :cascade do |t|
    t.string "resource", null: false
    t.string "action", null: false
    t.string "description"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["resource", "action"], name: "index_sales_permissions_on_resource_and_action", unique: true
  end

  create_table "sales_pipeline_daily_snapshots", force: :cascade do |t|
    t.bigint "sales_pipeline_id", null: false
    t.bigint "company_id"
    t.bigint "owner_id"
    t.bigint "source_id"
    t.date "snapshot_date", null: false
    t.datetime "captured_at", null: false
    t.integer "open_count", default: 0, null: false
    t.bigint "open_value_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.integer "definition_version", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index "sales_pipeline_id, COALESCE(company_id, (0)::bigint), COALESCE(owner_id, (0)::bigint), COALESCE(source_id, (0)::bigint), snapshot_date", name: "idx_pipeline_snapshots_canonical_unique", unique: true
    t.index ["company_id", "snapshot_date"], name: "idx_pipe_snapshots_on_company_and_date"
    t.index ["company_id"], name: "index_sales_pipeline_daily_snapshots_on_company_id"
    t.index ["owner_id"], name: "index_sales_pipeline_daily_snapshots_on_owner_id"
    t.index ["sales_pipeline_id", "snapshot_date"], name: "idx_pipe_snapshots_on_pipeline_and_date"
    t.index ["sales_pipeline_id"], name: "index_sales_pipeline_daily_snapshots_on_sales_pipeline_id"
    t.index ["source_id"], name: "index_sales_pipeline_daily_snapshots_on_source_id"
  end

  create_table "sales_pipeline_stage_automations", force: :cascade do |t|
    t.bigint "sales_stage_id", null: false
    t.bigint "sales_email_sequence_id", null: false
    t.bigint "company_id", null: false
    t.boolean "active", default: true, null: false
    t.string "trigger_type", default: "on_enter", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "idx_stage_automations_on_company"
    t.index ["sales_email_sequence_id"], name: "idx_stage_automations_on_seq"
    t.index ["sales_stage_id", "sales_email_sequence_id", "company_id"], name: "idx_sales_stage_automations_unique_rule", unique: true
    t.index ["sales_stage_id"], name: "idx_stage_automations_on_stage"
  end

  create_table "sales_pipelines", force: :cascade do |t|
    t.string "name", null: false
    t.string "key", null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["key"], name: "index_sales_pipelines_on_key", unique: true
  end

  create_table "sales_products", force: :cascade do |t|
    t.bigint "company_id"
    t.string "sku", null: false
    t.string "name", null: false
    t.text "description"
    t.integer "unit_price_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "sku"], name: "index_sales_products_on_company_id_and_sku", unique: true
    t.index ["company_id"], name: "index_sales_products_on_company_id"
  end

  create_table "sales_qualifications", force: :cascade do |t|
    t.bigint "sales_opportunity_id", null: false
    t.text "situation"
    t.text "problem"
    t.text "implication"
    t.text "need_payoff"
    t.text "budget"
    t.text "authority"
    t.text "need"
    t.text "timeline"
    t.integer "spin_completion", default: 0, null: false
    t.integer "bant_completion", default: 0, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_opportunity_id"], name: "index_sales_qualifications_on_sales_opportunity_id", unique: true
  end

  create_table "sales_quotas", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "user_id", null: false
    t.bigint "sales_pipeline_id"
    t.string "period_type", default: "monthly", null: false
    t.date "starts_on", null: false
    t.date "ends_on", null: false
    t.bigint "target_revenue_cents", default: 0, null: false
    t.integer "target_deals_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_sales_quotas_on_company_id"
    t.index ["sales_pipeline_id"], name: "index_sales_quotas_on_sales_pipeline_id"
    t.index ["user_id", "starts_on", "ends_on", "sales_pipeline_id"], name: "idx_sales_quotas_user_period_pipeline", unique: true
    t.index ["user_id"], name: "index_sales_quotas_on_user_id"
  end

  create_table "sales_quote_events", force: :cascade do |t|
    t.bigint "quote_id", null: false
    t.bigint "actor_id"
    t.string "event_type", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_sales_quote_events_on_actor_id"
    t.index ["quote_id"], name: "index_sales_quote_events_on_quote_id"
  end

  create_table "sales_quote_items", force: :cascade do |t|
    t.bigint "quote_id", null: false
    t.bigint "product_id"
    t.string "description", null: false
    t.decimal "quantity", precision: 12, scale: 3, default: "1.0", null: false
    t.integer "unit_price_cents", null: false
    t.integer "total_cents", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["product_id"], name: "index_sales_quote_items_on_product_id"
    t.index ["quote_id"], name: "index_sales_quote_items_on_quote_id"
  end

  create_table "sales_quotes", force: :cascade do |t|
    t.bigint "opportunity_id", null: false
    t.bigint "created_by_id"
    t.string "number", null: false
    t.string "status", default: "draft", null: false
    t.date "expires_on"
    t.integer "total_cents", default: 0, null: false
    t.string "currency", default: "BRL", null: false
    t.datetime "sent_at"
    t.datetime "accepted_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "solar_project_id"
    t.index ["created_by_id"], name: "index_sales_quotes_on_created_by_id"
    t.index ["number"], name: "index_sales_quotes_on_number", unique: true
    t.index ["opportunity_id"], name: "index_sales_quotes_on_opportunity_id"
    t.index ["solar_project_id"], name: "index_sales_quotes_on_solar_project_id"
  end

  create_table "sales_research_records", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_account_id"
    t.bigint "sales_contact_id"
    t.bigint "sales_opportunity_id"
    t.string "agent_id"
    t.bigint "created_by_id"
    t.string "kind", null: false
    t.string "certainty", default: "unverified", null: false
    t.string "source", null: false
    t.string "source_identifier"
    t.string "source_url"
    t.datetime "collected_at", null: false
    t.datetime "verified_at"
    t.decimal "confidence", precision: 5, scale: 4
    t.string "raw_reference_version"
    t.string "raw_reference_digest"
    t.string "idempotency_key"
    t.jsonb "content", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["agent_id"], name: "index_sales_research_records_on_agent_id"
    t.index ["company_id", "idempotency_key"], name: "idx_sales_research_records_idempotency", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["company_id", "kind", "collected_at"], name: "idx_sales_research_kind_time"
    t.index ["company_id"], name: "index_sales_research_records_on_company_id"
    t.index ["sales_account_id"], name: "index_sales_research_records_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_research_records_on_sales_contact_id"
    t.index ["sales_opportunity_id"], name: "index_sales_research_records_on_sales_opportunity_id"
  end

  create_table "sales_role_permissions", force: :cascade do |t|
    t.bigint "role_id", null: false
    t.bigint "permission_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["permission_id"], name: "index_sales_role_permissions_on_permission_id"
    t.index ["role_id", "permission_id"], name: "index_sales_role_permissions_on_role_id_and_permission_id", unique: true
    t.index ["role_id"], name: "index_sales_role_permissions_on_role_id"
  end

  create_table "sales_roles", force: :cascade do |t|
    t.bigint "company_id"
    t.string "name", null: false
    t.string "slug", null: false
    t.boolean "system", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "slug"], name: "index_sales_roles_on_company_id_and_slug", unique: true
    t.index ["company_id"], name: "index_sales_roles_on_company_id"
  end

  create_table "sales_saved_views", force: :cascade do |t|
    t.bigint "user_id"
    t.string "name", null: false
    t.string "resource_type", default: "account", null: false
    t.jsonb "filters", default: {}, null: false
    t.jsonb "sort", default: {}, null: false
    t.jsonb "columns", default: [], null: false
    t.boolean "is_default", default: false, null: false
    t.boolean "is_shared", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "is_pinned", default: false, null: false
    t.integer "position", default: 0, null: false
    t.bigint "company_id"
    t.index ["company_id", "resource_type"], name: "idx_sales_saved_views_company_resource"
    t.index ["user_id", "resource_type", "is_pinned", "position"], name: "idx_sales_saved_views_navigation"
    t.index ["user_id", "resource_type"], name: "idx_sales_saved_views_user_resource"
    t.index ["user_id"], name: "index_sales_saved_views_on_user_id"
  end

  create_table "sales_solar_projects", force: :cascade do |t|
    t.bigint "account_id", null: false
    t.bigint "opportunity_id"
    t.string "status", default: "qualification", null: false
    t.decimal "system_kwp", precision: 12, scale: 3
    t.decimal "estimated_generation_kwh", precision: 14, scale: 2
    t.integer "estimated_cost_cents"
    t.integer "version", default: 1, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["account_id"], name: "index_sales_solar_projects_on_account_id"
    t.index ["opportunity_id"], name: "index_sales_solar_projects_on_opportunity_id"
  end

  create_table "sales_solar_site_surveys", force: :cascade do |t|
    t.bigint "solar_project_id", null: false
    t.bigint "inspector_id"
    t.string "status", default: "draft", null: false
    t.datetime "visited_at"
    t.decimal "roof_area_m2", precision: 12, scale: 2
    t.decimal "roof_pitch_degrees", precision: 6, scale: 2
    t.string "roof_material"
    t.string "shading_level"
    t.string "connection_voltage"
    t.text "observations"
    t.jsonb "photos", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["inspector_id"], name: "index_sales_solar_site_surveys_on_inspector_id"
    t.index ["solar_project_id", "status"], name: "index_sales_solar_site_surveys_on_solar_project_id_and_status"
    t.index ["solar_project_id"], name: "index_sales_solar_site_surveys_on_solar_project_id"
  end

  create_table "sales_sources", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["slug"], name: "index_sales_sources_on_slug", unique: true
  end

  create_table "sales_stage_histories", force: :cascade do |t|
    t.bigint "sales_opportunity_id", null: false
    t.bigint "from_stage_id"
    t.bigint "to_stage_id", null: false
    t.bigint "actor_id"
    t.datetime "entered_at", null: false
    t.datetime "left_at"
    t.integer "duration_seconds"
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["actor_id"], name: "index_sales_stage_histories_on_actor_id"
    t.index ["from_stage_id"], name: "index_sales_stage_histories_on_from_stage_id"
    t.index ["to_stage_id"], name: "index_sales_stage_histories_on_to_stage_id"
  end

  create_table "sales_stages", force: :cascade do |t|
    t.bigint "sales_pipeline_id", null: false
    t.string "name", null: false
    t.string "key", null: false
    t.integer "position", null: false
    t.integer "probability", default: 0, null: false
    t.string "terminal_type"
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_pipeline_id", "key"], name: "index_sales_stages_on_sales_pipeline_id_and_key", unique: true
    t.index ["sales_pipeline_id", "position"], name: "index_sales_stages_on_sales_pipeline_id_and_position", unique: true
    t.index ["sales_pipeline_id"], name: "index_sales_stages_on_sales_pipeline_id"
  end

  create_table "sales_taggings", force: :cascade do |t|
    t.bigint "sales_tag_id", null: false
    t.string "taggable_type", null: false
    t.bigint "taggable_id", null: false
    t.bigint "created_by_id"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_id"], name: "index_sales_taggings_on_created_by_id"
    t.index ["sales_tag_id", "taggable_type", "taggable_id"], name: "idx_sales_taggings_unique", unique: true
    t.index ["sales_tag_id"], name: "index_sales_taggings_on_sales_tag_id"
    t.index ["taggable_type", "taggable_id"], name: "index_sales_taggings_on_taggable"
  end

  create_table "sales_tags", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "created_by_id"
    t.string "name", null: false
    t.string "normalized_name", null: false
    t.string "slug", null: false
    t.string "color", default: "#2563eb", null: false
    t.text "description"
    t.string "entity_type", default: "Opportunity", null: false
    t.datetime "archived_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "entity_type", "archived_at"], name: "idx_sales_tags_scope"
    t.index ["company_id", "entity_type", "normalized_name"], name: "idx_sales_tags_unique_name", unique: true
    t.index ["company_id"], name: "index_sales_tags_on_company_id"
    t.index ["created_by_id"], name: "index_sales_tags_on_created_by_id"
  end

  create_table "sales_tasks", force: :cascade do |t|
    t.bigint "sales_account_id", null: false
    t.bigint "sales_opportunity_id"
    t.bigint "sales_contact_id"
    t.bigint "owner_id", null: false
    t.string "task_type", null: false
    t.string "title", null: false
    t.text "description"
    t.string "status", default: "pending", null: false
    t.string "priority", default: "medium", null: false
    t.datetime "due_at"
    t.datetime "completed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "idempotency_key"
    t.bigint "sales_email_sequence_enrollment_step_id"
    t.index ["owner_id"], name: "index_sales_tasks_on_owner_id"
    t.index ["sales_account_id", "idempotency_key"], name: "idx_sales_tasks_idempotency", unique: true, where: "(idempotency_key IS NOT NULL)"
    t.index ["sales_account_id"], name: "index_sales_tasks_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_tasks_on_sales_contact_id"
    t.index ["sales_email_sequence_enrollment_step_id"], name: "idx_sales_tasks_sequence_step_unique", unique: true, where: "(sales_email_sequence_enrollment_step_id IS NOT NULL)"
    t.index ["sales_opportunity_id"], name: "index_sales_tasks_on_sales_opportunity_id"
  end

  create_table "sales_taxonomies", force: :cascade do |t|
    t.bigint "company_id"
    t.string "kind", null: false
    t.string "name", null: false
    t.string "slug", null: false
    t.boolean "active", default: true, null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "kind", "slug"], name: "index_sales_taxonomies_on_company_id_and_kind_and_slug", unique: true
    t.index ["company_id"], name: "index_sales_taxonomies_on_company_id"
  end

  create_table "sales_tracking_events", force: :cascade do |t|
    t.bigint "account_id"
    t.bigint "contact_id"
    t.string "session_id", null: false
    t.string "event_name", null: false
    t.string "path"
    t.jsonb "properties", default: {}, null: false
    t.datetime "occurred_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.string "event_uuid"
    t.index ["account_id"], name: "index_sales_tracking_events_on_account_id"
    t.index ["company_id", "occurred_at"], name: "index_sales_tracking_events_on_company_id_and_occurred_at"
    t.index ["company_id", "session_id", "event_uuid"], name: "index_sales_tracking_events_on_public_event_idempotency", unique: true, where: "(event_uuid IS NOT NULL)"
    t.index ["company_id"], name: "index_sales_tracking_events_on_company_id"
    t.index ["contact_id"], name: "index_sales_tracking_events_on_contact_id"
    t.index ["session_id", "occurred_at"], name: "index_sales_tracking_events_on_session_id_and_occurred_at"
  end

  create_table "sales_tracking_sessions", force: :cascade do |t|
    t.bigint "account_id"
    t.bigint "contact_id"
    t.string "session_id", null: false
    t.string "anonymous_id"
    t.string "utm_source"
    t.string "utm_medium"
    t.string "utm_campaign"
    t.datetime "started_at", null: false
    t.datetime "ended_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "company_id"
    t.string "referrer_host"
    t.string "landing_path"
    t.string "traffic_class", default: "commercial", null: false
    t.uuid "outbound_click_id"
    t.string "consent_state", limit: 20, default: "unknown", null: false
    t.string "as_click_id_hash", limit: 64
    t.index ["account_id"], name: "index_sales_tracking_sessions_on_account_id"
    t.index ["company_id", "started_at"], name: "index_sales_tracking_sessions_on_company_and_started"
    t.index ["company_id"], name: "index_sales_tracking_sessions_on_company_id"
    t.index ["consent_state"], name: "index_sales_tracking_sessions_on_consent_state"
    t.index ["contact_id"], name: "index_sales_tracking_sessions_on_contact_id"
    t.index ["outbound_click_id"], name: "index_sales_tracking_sessions_on_outbound_click_id"
    t.index ["session_id"], name: "index_sales_tracking_sessions_on_session_id", unique: true
  end

  create_table "sales_tracking_sites", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.string "public_key", null: false
    t.jsonb "allowed_origins", default: [], null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "settings", default: {}, null: false
    t.index ["company_id"], name: "index_sales_tracking_sites_on_company_id", unique: true
    t.index ["public_key"], name: "index_sales_tracking_sites_on_public_key", unique: true
  end

  create_table "sales_user_roles", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "role_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["role_id"], name: "index_sales_user_roles_on_role_id"
    t.index ["user_id", "role_id"], name: "index_sales_user_roles_on_user_id_and_role_id", unique: true
    t.index ["user_id"], name: "index_sales_user_roles_on_user_id"
  end

  create_table "sales_webhook_deliveries", force: :cascade do |t|
    t.bigint "endpoint_id", null: false
    t.string "event_type", null: false
    t.string "idempotency_key", null: false
    t.integer "status_code"
    t.integer "attempts", default: 0, null: false
    t.string "status", default: "pending", null: false
    t.text "response_body"
    t.datetime "delivered_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["endpoint_id"], name: "index_sales_webhook_deliveries_on_endpoint_id"
    t.index ["idempotency_key"], name: "index_sales_webhook_deliveries_on_idempotency_key", unique: true
  end

  create_table "sales_webhook_endpoints", force: :cascade do |t|
    t.bigint "company_id"
    t.bigint "created_by_id"
    t.string "url", null: false
    t.string "secret_digest", null: false
    t.jsonb "events", default: [], null: false
    t.boolean "active", default: true, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "secret_ciphertext"
    t.index ["company_id"], name: "index_sales_webhook_endpoints_on_company_id"
    t.index ["created_by_id"], name: "index_sales_webhook_endpoints_on_created_by_id"
  end

  create_table "sales_whatsapp_messages", force: :cascade do |t|
    t.bigint "sales_whatsapp_thread_id", null: false
    t.string "provider_message_id", null: false
    t.string "direction", default: "inbound", null: false
    t.string "message_type", null: false
    t.string "intent", null: false
    t.datetime "occurred_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["sales_whatsapp_thread_id", "provider_message_id"], name: "idx_sales_whatsapp_messages_dedupe", unique: true
    t.index ["sales_whatsapp_thread_id"], name: "idx_sales_whatsapp_messages_thread"
  end

  create_table "sales_whatsapp_threads", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "sales_account_id"
    t.bigint "sales_contact_id"
    t.string "provider", default: "waha", null: false
    t.string "provider_session", default: "", null: false
    t.string "contact_hash", limit: 64, null: false
    t.string "status", default: "open", null: false
    t.string "last_intent"
    t.datetime "last_message_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "last_message_at"], name: "idx_sales_whatsapp_thread_recent"
    t.index ["company_id", "provider", "provider_session", "contact_hash"], name: "idx_sales_whatsapp_thread_identity", unique: true
    t.index ["company_id"], name: "index_sales_whatsapp_threads_on_company_id"
    t.index ["sales_account_id"], name: "index_sales_whatsapp_threads_on_sales_account_id"
    t.index ["sales_contact_id"], name: "index_sales_whatsapp_threads_on_sales_contact_id"
  end

  create_table "saved_items", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "saveable_type", null: false
    t.bigint "saveable_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["saveable_type", "saveable_id"], name: "index_saved_items_on_saveable"
    t.index ["user_id", "saveable_type", "saveable_id"], name: "idx_saved_items_unique_user_saveable", unique: true
    t.index ["user_id"], name: "index_saved_items_on_user_id"
  end

  create_table "saved_product_comparisons", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.json "product_ids", default: [], null: false
    t.string "fingerprint", limit: 64, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "fingerprint"], name: "idx_saved_product_comparisons_owner_fingerprint", unique: true
    t.index ["user_id"], name: "index_saved_product_comparisons_on_user_id"
  end

  create_table "search_zero_results", force: :cascade do |t|
    t.string "query", null: false
    t.integer "category_id"
    t.string "state"
    t.string "city"
    t.string "search_type", default: "opensearch"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_at"], name: "index_search_zero_results_on_created_at"
    t.index ["query"], name: "index_search_zero_results_on_query"
  end

  create_table "sector_ratings", force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "user_id", null: false
    t.integer "homologation", null: false
    t.integer "technical_quality", null: false
    t.integer "safety", null: false
    t.integer "consultancy", null: false
    t.decimal "total_score", precision: 4, scale: 2
    t.string "status", default: "draft", null: false
    t.text "comment"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "answers", default: {}, null: false
    t.index ["answers"], name: "index_sector_ratings_on_answers", using: :gin
    t.index ["company_id", "user_id"], name: "index_sector_ratings_on_company_and_user", unique: true
    t.index ["company_id"], name: "index_sector_ratings_on_company_id"
    t.index ["user_id"], name: "index_sector_ratings_on_user_id"
  end

  create_table "seo_landing_pages", force: :cascade do |t|
    t.string "slug", null: false
    t.bigint "category_id", null: false
    t.string "city_name"
    t.string "state_abbr"
    t.jsonb "metadata_cache", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_seo_landing_pages_on_category_id"
    t.index ["slug"], name: "index_seo_landing_pages_on_slug", unique: true
  end

  create_table "social_content_items", force: :cascade do |t|
    t.string "source_type", default: "article", null: false
    t.bigint "source_id"
    t.string "title", null: false
    t.string "slug"
    t.string "category"
    t.string "content_hash", null: false
    t.jsonb "metadata", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["content_hash"], name: "idx_social_content_items_hash", unique: true
    t.index ["source_type", "source_id"], name: "idx_social_content_items_source"
  end

  create_table "social_follows", force: :cascade do |t|
    t.bigint "follower_id", null: false
    t.string "followable_type", null: false
    t.bigint "followable_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["followable_type", "followable_id"], name: "index_social_follows_on_followable"
    t.index ["follower_id", "followable_type", "followable_id"], name: "idx_social_follows_unique", unique: true
    t.index ["follower_id"], name: "index_social_follows_on_follower_id"
  end

  create_table "social_media_assets", force: :cascade do |t|
    t.bigint "social_content_item_id", null: false
    t.string "asset_type", default: "feed_image", null: false
    t.string "render_url", null: false
    t.string "storage_path"
    t.integer "width", default: 1080, null: false
    t.integer "height", default: 1350, null: false
    t.string "content_type", default: "image/png"
    t.jsonb "dimensions_metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["asset_type"], name: "idx_social_media_assets_type"
    t.index ["social_content_item_id"], name: "index_social_media_assets_on_social_content_item_id"
  end

  create_table "social_post_analytics", force: :cascade do |t|
    t.string "post_id", limit: 200
    t.string "platform", limit: 20
    t.bigint "content_id"
    t.datetime "published_at"
    t.integer "impressions", default: 0
    t.integer "engagements", default: 0
    t.integer "link_clicks", default: 0
    t.integer "saves", default: 0
    t.integer "shares", default: 0
    t.integer "comments", default: 0
    t.decimal "ctr", precision: 5, scale: 2
    t.datetime "fetched_at"
    t.index ["ctr"], name: "index_social_post_analytics_on_ctr"
    t.index ["platform"], name: "index_social_post_analytics_on_platform"
  end

  create_table "social_publication_events", force: :cascade do |t|
    t.bigint "social_publication_id", null: false
    t.string "event_type", null: false
    t.string "state_from"
    t.string "state_to"
    t.jsonb "payload", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["event_type"], name: "idx_social_pub_events_type"
    t.index ["social_publication_id"], name: "index_social_publication_events_on_social_publication_id"
  end

  create_table "social_publications", force: :cascade do |t|
    t.bigint "social_content_item_id", null: false
    t.string "platform", default: "instagram", null: false
    t.string "account_handle", default: "avalia_solar", null: false
    t.string "state", default: "draft", null: false
    t.text "caption", null: false
    t.string "meta_container_id"
    t.string "meta_media_id"
    t.string "permalink"
    t.string "approval_token_digest"
    t.string "approved_by"
    t.datetime "approved_at"
    t.datetime "published_at"
    t.text "error_message"
    t.jsonb "metadata", default: {}
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["meta_media_id"], name: "idx_social_publications_media_id"
    t.index ["permalink"], name: "idx_social_publications_permalink"
    t.index ["social_content_item_id"], name: "index_social_publications_on_social_content_item_id"
    t.index ["state"], name: "idx_social_publications_state"
  end

  create_table "spec_templates", force: :cascade do |t|
    t.string "product_type", null: false
    t.string "key", null: false
    t.string "label", null: false
    t.string "value_type", null: false
    t.string "unit"
    t.json "enum_values", default: [], null: false
    t.boolean "filterable", default: false, null: false
    t.boolean "sortable", default: false, null: false
    t.boolean "comparable", default: false, null: false
    t.integer "seo_weight", default: 0, null: false
    t.boolean "required", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["comparable"], name: "index_spec_templates_on_comparable"
    t.index ["filterable"], name: "index_spec_templates_on_filterable"
    t.index ["product_type", "key"], name: "idx_spec_templates_product_type_key", unique: true
  end

  create_table "sponsored_plans", force: :cascade do |t|
    t.integer "member_id"
    t.bigint "product_id", null: false
    t.bigint "category_id", null: false
    t.bigint "plan_id", null: false
    t.string "custom_cta"
    t.boolean "active"
    t.datetime "purchased_at"
    t.datetime "start_at"
    t.datetime "end_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_sponsored_plans_on_category_id"
    t.index ["plan_id"], name: "index_sponsored_plans_on_plan_id"
    t.index ["product_id"], name: "index_sponsored_plans_on_product_id"
  end

  create_table "subscription_plans", force: :cascade do |t|
    t.integer "member_id"
    t.bigint "product_id", null: false
    t.bigint "category_id", null: false
    t.bigint "plan_id", null: false
    t.decimal "value", precision: 12, scale: 2
    t.string "status"
    t.datetime "purchased_at"
    t.datetime "start_at"
    t.datetime "end_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["category_id"], name: "index_subscription_plans_on_category_id"
    t.index ["plan_id"], name: "index_subscription_plans_on_plan_id"
    t.index ["product_id"], name: "index_subscription_plans_on_product_id"
    t.index ["status", "created_at"], name: "index_subscription_plans_on_status_and_created_at"
  end

  create_table "transactions", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "company_id", null: false
    t.decimal "amount", precision: 10, scale: 2, null: false
    t.string "status", default: "pending", null: false
    t.string "stripe_payment_intent_id"
    t.string "description"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id"], name: "index_transactions_on_company_id"
    t.index ["user_id"], name: "index_transactions_on_user_id"
  end

  create_table "user_achievements", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.bigint "achievement_badge_id", null: false
    t.string "state", default: "unlocked", null: false
    t.datetime "unlocked_at", null: false
    t.datetime "revoked_at"
    t.string "share_token", null: false
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["achievement_badge_id"], name: "index_user_achievements_on_achievement_badge_id"
    t.index ["share_token"], name: "index_user_achievements_on_share_token", unique: true
    t.index ["user_id", "achievement_badge_id"], name: "index_user_achievements_on_user_id_and_achievement_badge_id", unique: true
    t.index ["user_id", "state"], name: "index_user_achievements_on_user_id_and_state"
    t.index ["user_id"], name: "index_user_achievements_on_user_id"
  end

  create_table "user_interests", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "entity_type", null: false
    t.bigint "entity_id", null: false
    t.decimal "score", precision: 12, scale: 4, default: "0.0", null: false
    t.datetime "last_interaction_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["entity_type", "entity_id"], name: "index_user_interests_on_entity_type_and_entity_id"
    t.index ["user_id", "entity_type", "entity_id"], name: "index_user_interests_on_user_id_and_entity_type_and_entity_id", unique: true
    t.index ["user_id"], name: "index_user_interests_on_user_id"
  end

  create_table "user_locale_preferences", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "email_locale", default: "pt-BR", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id"], name: "index_user_locale_preferences_on_user_id", unique: true
    t.check_constraint "email_locale::text = ANY (ARRAY['pt-BR'::character varying::text, 'en'::character varying::text, 'es'::character varying::text, 'pt-PT'::character varying::text, 'zh-CN'::character varying::text])", name: "user_locale_preferences_email_locale"
  end

  create_table "users", force: :cascade do |t|
    t.string "email", default: "", null: false
    t.string "encrypted_password", default: "", null: false
    t.string "reset_password_token"
    t.datetime "reset_password_sent_at"
    t.datetime "remember_created_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "name"
    t.integer "views", default: 0
    t.datetime "welcome_email_sent_at"
    t.datetime "last_email_sent_at"
    t.boolean "email_notifications_enabled", default: true, null: false
    t.bigint "company_id"
    t.string "role", default: "review"
    t.boolean "approved_by_admin", default: false, null: false
    t.date "date_of_birth"
    t.boolean "terms_accepted", default: false, null: false
    t.datetime "terms_accepted_at"
    t.string "provider"
    t.string "uid"
    t.string "confirmation_token"
    t.datetime "confirmed_at"
    t.datetime "confirmation_sent_at"
    t.string "unconfirmed_email"
    t.integer "status", default: 0
    t.text "rejection_reason"
    t.string "city"
    t.string "state"
    t.string "phone"
    t.boolean "public_name_consent", default: false, null: false
    t.boolean "display_full_name_consent", default: false, null: false
    t.boolean "review_name_consent", default: false, null: false
    t.boolean "lgpd_name_consent", default: false, null: false
    t.boolean "show_full_name", default: false, null: false
    t.index ["approved_by_admin"], name: "index_users_on_approved_by_admin"
    t.index ["company_id"], name: "index_users_on_company_id"
    t.index ["confirmation_token"], name: "index_users_on_confirmation_token", unique: true
    t.index ["email"], name: "index_users_on_email", unique: true
    t.index ["email_notifications_enabled"], name: "index_users_on_email_notifications_enabled"
    t.index ["provider", "uid"], name: "index_users_on_provider_and_uid"
    t.index ["reset_password_token"], name: "index_users_on_reset_password_token", unique: true
    t.index ["role"], name: "index_users_on_role"
    t.index ["status"], name: "index_users_on_status"
  end

  create_table "versions", force: :cascade do |t|
    t.string "item_type", null: false
    t.bigint "item_id", null: false
    t.string "event", null: false
    t.string "whodunnit"
    t.text "object"
    t.datetime "created_at"
    t.text "object_changes"
    t.index ["item_type", "item_id"], name: "index_versions_on_item_type_and_item_id"
  end

  create_table "voice_review_assets", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id", null: false
    t.string "provider_media_id", null: false
    t.string "storage_key", null: false
    t.string "sha256", null: false
    t.string "mime_type", null: false
    t.bigint "byte_size", default: 0, null: false
    t.integer "duration_ms"
    t.string "status", default: "stored", null: false
    t.datetime "purge_after_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "provider_media_url"
    t.index ["purge_after_at"], name: "index_voice_review_assets_on_purge_after_at"
    t.index ["voice_review_session_id", "provider_media_id"], name: "idx_voice_assets_session_media", unique: true
    t.index ["voice_review_session_id"], name: "index_voice_review_assets_on_voice_review_session_id"
  end

  create_table "voice_review_consents", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id", null: false
    t.string "purpose", null: false
    t.string "policy_version", null: false
    t.boolean "granted", null: false
    t.string "voice_review_message_id"
    t.datetime "granted_at", null: false
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["voice_review_message_id"], name: "index_voice_review_consents_on_voice_review_message_id"
    t.index ["voice_review_session_id", "purpose", "granted_at"], name: "idx_voice_consents_session_purpose"
    t.index ["voice_review_session_id"], name: "index_voice_review_consents_on_voice_review_session_id"
  end

  create_table "voice_review_events", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id"
    t.string "voice_review_invite_id"
    t.bigint "company_id", null: false
    t.string "event_name", null: false
    t.integer "event_version", default: 1, null: false
    t.string "dedupe_key", null: false
    t.json "safe_properties", default: {}, null: false
    t.datetime "occurred_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["company_id", "occurred_at"], name: "index_voice_review_events_on_company_id_and_occurred_at"
    t.index ["company_id"], name: "index_voice_review_events_on_company_id"
    t.index ["dedupe_key"], name: "index_voice_review_events_on_dedupe_key", unique: true
    t.index ["voice_review_invite_id"], name: "index_voice_review_events_on_voice_review_invite_id"
    t.index ["voice_review_session_id"], name: "index_voice_review_events_on_voice_review_session_id"
  end

  create_table "voice_review_invites", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.bigint "company_id", null: false
    t.bigint "review_form_id", null: false
    t.bigint "issued_by_user_id"
    t.string "code_digest", null: false
    t.text "code_ciphertext", null: false
    t.string "idempotency_key", null: false
    t.string "kind", default: "personal", null: false
    t.string "source", default: "dashboard", null: false
    t.string "campaign_id", limit: 80
    t.integer "max_claims"
    t.integer "claims_count", default: 0, null: false
    t.string "status", default: "active", null: false
    t.datetime "expires_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["code_digest"], name: "index_voice_review_invites_on_code_digest", unique: true
    t.index ["company_id", "created_at"], name: "index_voice_review_invites_on_company_id_and_created_at"
    t.index ["company_id"], name: "index_voice_review_invites_on_company_id"
    t.index ["issued_by_user_id", "company_id", "idempotency_key"], name: "idx_voice_invites_idempotency", unique: true
    t.index ["issued_by_user_id"], name: "index_voice_review_invites_on_issued_by_user_id"
    t.index ["review_form_id"], name: "index_voice_review_invites_on_review_form_id"
  end

  create_table "voice_review_messages", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id"
    t.string "provider", null: false
    t.string "provider_message_id", null: false
    t.string "message_type", null: false
    t.string "delivery_status", default: "received", null: false
    t.string "payload_digest", null: false
    t.json "payload_minimal", default: {}, null: false
    t.datetime "received_at", null: false
    t.datetime "processed_at"
    t.string "processing_error_code"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "provider_session"
    t.index ["provider", "provider_session", "provider_message_id"], name: "idx_voice_messages_provider_session_id", unique: true
    t.index ["received_at"], name: "index_voice_review_messages_on_received_at"
    t.index ["voice_review_session_id"], name: "index_voice_review_messages_on_voice_review_session_id"
  end

  create_table "voice_review_publications", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id", null: false
    t.bigint "review_id", null: false
    t.string "voice_review_transcript_id", null: false
    t.string "confirmed_text", limit: 500, null: false
    t.integer "rating", null: false
    t.string "name_mode", default: "anonymous", null: false
    t.datetime "confirmed_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["review_id"], name: "idx_voice_publications_review", unique: true
    t.index ["review_id"], name: "index_voice_review_publications_on_review_id"
    t.index ["voice_review_session_id"], name: "idx_voice_publications_session", unique: true
    t.index ["voice_review_session_id"], name: "index_voice_review_publications_on_voice_review_session_id"
    t.index ["voice_review_transcript_id"], name: "index_voice_review_publications_on_voice_review_transcript_id"
  end

  create_table "voice_review_sessions", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_invite_id", null: false
    t.bigint "company_id", null: false
    t.bigint "review_form_id", null: false
    t.string "provider", default: "meta", null: false
    t.string "provider_contact_hash", null: false
    t.text "provider_contact_ciphertext", null: false
    t.string "state", default: "opened", null: false
    t.string "session_token_digest", null: false
    t.datetime "last_inbound_at"
    t.datetime "processing_consent_at"
    t.datetime "confirmed_at"
    t.bigint "published_review_id"
    t.integer "version", default: 1, null: false
    t.datetime "expires_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "provider_session"
    t.string "provider_chat_id"
    t.json "draft_payload", default: {}, null: false
    t.index ["company_id", "created_at"], name: "index_voice_review_sessions_on_company_id_and_created_at"
    t.index ["company_id"], name: "index_voice_review_sessions_on_company_id"
    t.index ["provider", "provider_contact_hash", "voice_review_invite_id"], name: "idx_voice_sessions_contact_invite", unique: true
    t.index ["provider", "provider_session", "provider_chat_id"], name: "idx_voice_sessions_provider_chat"
    t.index ["published_review_id"], name: "index_voice_review_sessions_on_published_review_id"
    t.index ["review_form_id"], name: "index_voice_review_sessions_on_review_form_id"
    t.index ["session_token_digest"], name: "index_voice_review_sessions_on_session_token_digest", unique: true
    t.index ["voice_review_invite_id"], name: "index_voice_review_sessions_on_voice_review_invite_id"
  end

  create_table "voice_review_transcripts", id: { type: :string, limit: 36 }, force: :cascade do |t|
    t.string "voice_review_session_id", null: false
    t.string "voice_review_asset_id", null: false
    t.string "provider", null: false
    t.string "model_id", null: false
    t.string "language"
    t.text "private_raw_text", null: false
    t.integer "version", default: 1, null: false
    t.boolean "failed_quality_check", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.json "structured_payload", default: {}, null: false
    t.index ["voice_review_asset_id"], name: "index_voice_review_transcripts_on_voice_review_asset_id"
    t.index ["voice_review_session_id", "version"], name: "idx_voice_transcripts_session_version", unique: true
    t.index ["voice_review_session_id"], name: "index_voice_review_transcripts_on_voice_review_session_id"
  end

  create_table "whatsapp_messages", force: :cascade do |t|
    t.bigint "lead_id"
    t.bigint "company_id"
    t.string "direction", limit: 10
    t.string "message_type", limit: 50
    t.string "phone", limit: 30
    t.text "message_preview"
    t.string "status", limit: 20
    t.text "evolution_response"
    t.datetime "reply_received_at"
    t.datetime "created_at", null: false
    t.index ["lead_id"], name: "index_whatsapp_messages_on_lead_id"
    t.index ["status"], name: "index_whatsapp_messages_on_status"
  end

  add_foreign_key "achievement_ledger", "achievement_badges"
  add_foreign_key "achievement_ledger", "admin_users"
  add_foreign_key "achievement_ledger", "users"
  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "analytics_events", "brands"
  add_foreign_key "anonymous_sessions", "companies"
  add_foreign_key "anonymous_sessions", "users"
  add_foreign_key "articles", "admin_users", column: "author_id"
  add_foreign_key "articles", "categories"
  add_foreign_key "articles", "companies"
  add_foreign_key "articles", "products"
  add_foreign_key "banner_addon_subscriptions", "banner_addons"
  add_foreign_key "banner_addon_subscriptions", "banners"
  add_foreign_key "banner_addon_subscriptions", "companies"
  add_foreign_key "banner_daily_stats", "banners"
  add_foreign_key "banner_events", "banners"
  add_foreign_key "banner_events", "companies"
  add_foreign_key "banner_subscriptions", "banner_offers"
  add_foreign_key "banner_subscriptions", "companies"
  add_foreign_key "banners", "admin_users", column: "approved_by_admin_user_id"
  add_foreign_key "banners", "categories"
  add_foreign_key "banners", "companies"
  add_foreign_key "banners", "financial_institutions"
  add_foreign_key "banners", "financing_options"
  add_foreign_key "banners_categories", "banners"
  add_foreign_key "banners_categories", "categories"
  add_foreign_key "billing_admin_actions", "admin_users"
  add_foreign_key "billing_admin_actions", "billing_company_subscriptions", column: "company_subscription_id", on_delete: :nullify
  add_foreign_key "billing_admin_actions", "companies"
  add_foreign_key "billing_audit_logs", "companies"
  add_foreign_key "billing_audit_logs", "users"
  add_foreign_key "billing_company_subscriptions", "companies"
  add_foreign_key "billing_company_subscriptions", "plans"
  add_foreign_key "buyer_intent_activities", "companies"
  add_foreign_key "buyer_intent_activities", "users"
  add_foreign_key "campaign_reviews", "companies"
  add_foreign_key "campaign_reviews", "products"
  add_foreign_key "campaigns", "companies"
  add_foreign_key "catalog_ingestion_batches", "admin_users", column: "actor_id"
  add_foreign_key "catalog_ingestion_batches", "catalog_ingestion_runs", column: "run_id"
  add_foreign_key "catalog_ingestion_events", "admin_users", column: "actor_id"
  add_foreign_key "catalog_ingestion_events", "catalog_ingestion_batches", column: "batch_id"
  add_foreign_key "catalog_ingestion_events", "catalog_ingestion_items", column: "item_id"
  add_foreign_key "catalog_ingestion_events", "catalog_ingestion_runs", column: "run_id"
  add_foreign_key "catalog_ingestion_items", "catalog_ingestion_batches", column: "batch_id"
  add_foreign_key "catalog_ingestion_items", "catalog_ingestion_runs", column: "run_id"
  add_foreign_key "catalog_ingestion_items", "products"
  add_foreign_key "catalog_ingestion_runs", "admin_users", column: "approved_by_id"
  add_foreign_key "catalog_ingestion_wave_authorizations", "admin_users", column: "approver_id"
  add_foreign_key "catalog_ingestion_wave_authorizations", "admin_users", column: "operator_id"
  add_foreign_key "catalog_ingestion_wave_authorizations", "admin_users", column: "revoked_by_id"
  add_foreign_key "catalog_ingestion_wave_authorizations", "catalog_ingestion_runs", column: "run_id"
  add_foreign_key "catalog_source_identities", "catalog_ingestion_runs", column: "created_by_run_id"
  add_foreign_key "catalog_source_identities", "products"
  add_foreign_key "categories_companies", "categories"
  add_foreign_key "categories_companies", "companies"
  add_foreign_key "categories_products", "categories"
  add_foreign_key "categories_products", "products"
  add_foreign_key "category_editorial_revisions", "categories"
  add_foreign_key "category_faqs", "categories"
  add_foreign_key "category_lead_wizards", "categories"
  add_foreign_key "category_slug_redirects", "categories", on_delete: :cascade
  add_foreign_key "category_solution_types", "categories"
  add_foreign_key "chat_lead_activities", "chat_leads"
  add_foreign_key "chat_leads", "chat_sessions"
  add_foreign_key "chat_messages", "chat_sessions"
  add_foreign_key "chat_messages", "users", column: "sender_id"
  add_foreign_key "chat_sessions", "companies"
  add_foreign_key "chat_sessions", "users"
  add_foreign_key "chat_sessions", "users", column: "assigned_agent_id"
  add_foreign_key "comments", "comments", column: "parent_id"
  add_foreign_key "comments", "posts"
  add_foreign_key "comments", "users"
  add_foreign_key "companies", "categories", column: "primary_category_id"
  add_foreign_key "companies", "plans"
  add_foreign_key "company_access_requests", "admin_users", column: "reviewed_by_admin_user_id"
  add_foreign_key "company_access_requests", "companies"
  add_foreign_key "company_access_requests", "users"
  add_foreign_key "company_ai_assistants", "companies"
  add_foreign_key "company_ai_assistants", "company_ai_workflow_versions", column: "active_version_id", name: "fk_company_ai_active_version"
  add_foreign_key "company_ai_audit_events", "companies"
  add_foreign_key "company_ai_audit_events", "company_ai_assistants"
  add_foreign_key "company_ai_usage_entries", "companies"
  add_foreign_key "company_ai_workflow_versions", "company_ai_assistants"
  add_foreign_key "company_badges", "badges"
  add_foreign_key "company_badges", "companies"
  add_foreign_key "company_buttons", "companies"
  add_foreign_key "company_category_capabilities", "categories"
  add_foreign_key "company_category_capabilities", "category_solution_types", on_delete: :cascade
  add_foreign_key "company_category_capabilities", "companies"
  add_foreign_key "company_faqs", "companies"
  add_foreign_key "company_financing_offers", "companies"
  add_foreign_key "company_financing_partners", "companies"
  add_foreign_key "company_financing_profiles", "companies"
  add_foreign_key "company_hero_slides", "companies"
  add_foreign_key "company_icp_profiles", "companies"
  add_foreign_key "company_invitations", "companies", on_delete: :cascade
  add_foreign_key "company_invitations", "users", column: "invited_by_id"
  add_foreign_key "company_materials", "companies"
  add_foreign_key "company_materials", "content_lead_forms"
  add_foreign_key "company_members", "companies"
  add_foreign_key "company_members", "users"
  add_foreign_key "company_onboarding_sessions", "companies"
  add_foreign_key "company_onboarding_sessions", "users"
  add_foreign_key "company_products", "companies"
  add_foreign_key "company_products", "products"
  add_foreign_key "company_projects", "companies"
  add_foreign_key "company_proposal_settings", "companies"
  add_foreign_key "company_ranking_snapshots", "companies"
  add_foreign_key "company_sector_questions", "companies"
  add_foreign_key "company_service_areas", "companies", on_delete: :cascade
  add_foreign_key "company_services", "categories"
  add_foreign_key "company_services", "companies"
  add_foreign_key "company_upload_limits", "companies"
  add_foreign_key "company_utm_attributions", "companies"
  add_foreign_key "company_videos", "companies"
  add_foreign_key "company_webhooks", "companies"
  add_foreign_key "consent_logs", "users"
  add_foreign_key "content_lead_exports", "companies"
  add_foreign_key "content_lead_exports", "users", column: "actor_id"
  add_foreign_key "content_lead_forms", "companies"
  add_foreign_key "content_leads", "companies"
  add_foreign_key "content_moderation_decisions", "admin_users"
  add_foreign_key "content_moderation_decisions", "companies"
  add_foreign_key "content_reports", "groups"
  add_foreign_key "content_reports", "users", column: "reporter_id"
  add_foreign_key "content_reports", "users", column: "resolved_by_id"
  add_foreign_key "conversation_events", "conversations"
  add_foreign_key "conversation_events", "users", column: "actor_id"
  add_foreign_key "conversation_proposal_links", "conversations", name: "conversation_proposal_links_conversation_id_fkey", on_delete: :cascade
  add_foreign_key "conversation_proposal_links", "marketplace_proposals", name: "conversation_proposal_links_marketplace_proposal_id_fkey", on_delete: :cascade
  add_foreign_key "conversation_proposal_links", "users", column: "linked_by_user_id", name: "conversation_proposal_links_linked_by_user_id_fkey", on_delete: :nullify
  add_foreign_key "conversation_reports", "conversations"
  add_foreign_key "conversation_reports", "users", column: "reporter_id"
  add_foreign_key "conversations", "companies"
  add_foreign_key "conversations", "marketplace_proposals"
  add_foreign_key "conversations", "users"
  add_foreign_key "creator_leads", "reviewer_publications", column: "publication_id"
  add_foreign_key "creator_leads", "users", column: "creator_user_id"
  add_foreign_key "creator_leads", "users", column: "visitor_id"
  add_foreign_key "creator_tree_blocks", "companies"
  add_foreign_key "creator_tree_blocks", "reviewer_profiles", column: "reviewer_id"
  add_foreign_key "creator_tree_blocks", "reviewer_publications", column: "publication_id"
  add_foreign_key "creator_tree_settings", "reviewer_profiles", column: "reviewer_id"
  add_foreign_key "demand_activation_audience_segments", "companies"
  add_foreign_key "demand_activation_audience_segments", "demand_activation_sources", column: "source_id"
  add_foreign_key "demand_activation_audience_segments", "users", column: "created_by_id"
  add_foreign_key "demand_activation_audit_events", "companies"
  add_foreign_key "demand_activation_audit_events", "users", column: "actor_id"
  add_foreign_key "demand_activation_provider_connections", "companies"
  add_foreign_key "demand_activation_provider_connections", "users", column: "created_by_id"
  add_foreign_key "demand_activation_sources", "companies"
  add_foreign_key "demand_activation_sources", "users", column: "created_by_id"
  add_foreign_key "demand_activation_sync_jobs", "companies"
  add_foreign_key "demand_activation_sync_jobs", "demand_activation_audience_segments", column: "audience_segment_id"
  add_foreign_key "demand_activation_sync_jobs", "demand_activation_provider_connections", column: "provider_connection_id"
  add_foreign_key "digital_assets", "companies"
  add_foreign_key "direct_messages", "conversations"
  add_foreign_key "favorites", "users"
  add_foreign_key "financing_options", "companies"
  add_foreign_key "financing_options", "financial_institutions"
  add_foreign_key "forum_answers", "forum_questions"
  add_foreign_key "forum_answers", "users"
  add_foreign_key "forum_questions", "categories"
  add_foreign_key "forum_questions", "companies"
  add_foreign_key "forum_questions", "products"
  add_foreign_key "forum_questions", "users"
  add_foreign_key "gated_downloads", "companies"
  add_foreign_key "gated_downloads", "users"
  add_foreign_key "group_memberships", "groups"
  add_foreign_key "group_memberships", "users"
  add_foreign_key "group_memberships", "users", column: "approved_by_id"
  add_foreign_key "group_posts", "group_topics"
  add_foreign_key "group_posts", "groups"
  add_foreign_key "group_posts", "users"
  add_foreign_key "group_rules", "groups"
  add_foreign_key "group_topics", "groups"
  add_foreign_key "groups", "categories"
  add_foreign_key "groups", "users", column: "owner_id"
  add_foreign_key "intent_score_histories", "intent_scores"
  add_foreign_key "intent_scores", "companies"
  add_foreign_key "knowledge_articles", "categories"
  add_foreign_key "lead_distributions", "companies"
  add_foreign_key "lead_distributions", "leads"
  add_foreign_key "lead_wizard_field_options", "lead_wizard_fields"
  add_foreign_key "lead_wizard_fields", "lead_wizard_sections"
  add_foreign_key "lead_wizard_sections", "lead_wizard_versions"
  add_foreign_key "lead_wizard_versions", "categories"
  add_foreign_key "lead_wizard_versions", "companies"
  add_foreign_key "leads", "categories"
  add_foreign_key "leads", "chat_leads"
  add_foreign_key "leads", "chat_sessions"
  add_foreign_key "leads", "companies"
  add_foreign_key "leads", "lead_wizard_versions"
  add_foreign_key "localized_content_events", "localized_content_entries"
  add_foreign_key "market_company_presences", "companies"
  add_foreign_key "marketplace_project_milestones", "marketplace_projects", column: "project_id"
  add_foreign_key "marketplace_projects", "companies"
  add_foreign_key "marketplace_projects", "leads"
  add_foreign_key "marketplace_projects", "marketplace_proposals", column: "proposal_id"
  add_foreign_key "marketplace_projects", "users", column: "buyer_user_id"
  add_foreign_key "marketplace_proposal_decisions", "marketplace_proposals", column: "proposal_id"
  add_foreign_key "marketplace_proposal_decisions", "users", column: "buyer_user_id"
  add_foreign_key "marketplace_proposal_events", "marketplace_proposals", column: "proposal_id"
  add_foreign_key "marketplace_proposal_events", "users", column: "actor_id"
  add_foreign_key "marketplace_proposal_items", "marketplace_proposal_versions", column: "version_id"
  add_foreign_key "marketplace_proposal_meetings", "companies"
  add_foreign_key "marketplace_proposal_meetings", "marketplace_proposals", column: "proposal_id"
  add_foreign_key "marketplace_proposal_meetings", "users", column: "buyer_user_id"
  add_foreign_key "marketplace_proposal_terms", "marketplace_proposal_versions", column: "version_id"
  add_foreign_key "marketplace_proposal_versions", "marketplace_proposals", column: "proposal_id"
  add_foreign_key "marketplace_proposals", "companies"
  add_foreign_key "marketplace_proposals", "lead_distributions"
  add_foreign_key "marketplace_proposals", "leads"
  add_foreign_key "marketplace_proposals", "users", column: "buyer_user_id"
  add_foreign_key "marketplace_proposals", "users", column: "created_by_id"
  add_foreign_key "material_downloads", "companies"
  add_foreign_key "material_downloads", "company_materials"
  add_foreign_key "material_downloads", "content_lead_forms"
  add_foreign_key "material_downloads", "content_leads"
  add_foreign_key "mcp_approval_requests", "companies", column: "tenant_id", on_delete: :nullify
  add_foreign_key "mcp_approval_requests", "users", column: "approved_by_user_id", on_delete: :nullify
  add_foreign_key "mcp_approval_requests", "users", column: "requested_by_user_id", on_delete: :nullify
  add_foreign_key "milestones", "transactions"
  add_foreign_key "mission_control_agent_runs", "mission_control_agents"
  add_foreign_key "mission_control_agent_runs", "mission_control_assignments"
  add_foreign_key "mission_control_agent_runs", "mission_control_tasks"
  add_foreign_key "mission_control_assignments", "mission_control_tasks"
  add_foreign_key "mission_control_assignments", "users", column: "assigned_by_id"
  add_foreign_key "mission_control_bulk_batches", "users", column: "approved_by_id"
  add_foreign_key "mission_control_bulk_batches", "users", column: "created_by_id"
  add_foreign_key "mission_control_bulk_items", "mission_control_bulk_batches"
  add_foreign_key "mission_control_change_plans", "mission_control_assignments"
  add_foreign_key "mission_control_change_plans", "mission_control_proposal_reviews"
  add_foreign_key "mission_control_change_plans", "users", column: "created_by_id"
  add_foreign_key "mission_control_compensation_plans", "admin_users"
  add_foreign_key "mission_control_compensation_plans", "mission_control_executions"
  add_foreign_key "mission_control_compensation_plans", "mission_control_snapshots"
  add_foreign_key "mission_control_compensation_plans", "users", column: "approved_by_id"
  add_foreign_key "mission_control_compensation_plans", "users", column: "created_by_id"
  add_foreign_key "mission_control_cron_jobs", "mission_control_workflows"
  add_foreign_key "mission_control_cron_jobs", "users", column: "created_by_id"
  add_foreign_key "mission_control_cron_runs", "mission_control_cron_jobs"
  add_foreign_key "mission_control_cron_runs", "mission_control_workflow_runs"
  add_foreign_key "mission_control_dead_letters", "users", column: "resolved_by_id"
  add_foreign_key "mission_control_executions", "admin_users"
  add_foreign_key "mission_control_executions", "mission_control_change_plans"
  add_foreign_key "mission_control_executions", "users", column: "actor_id"
  add_foreign_key "mission_control_media_uploads", "active_storage_blobs", column: "blob_id"
  add_foreign_key "mission_control_media_uploads", "users", column: "uploaded_by_id"
  add_foreign_key "mission_control_proposal_reviews", "mission_control_assignments"
  add_foreign_key "mission_control_proposal_reviews", "users", column: "reviewed_by_id"
  add_foreign_key "mission_control_snapshots", "mission_control_bulk_items"
  add_foreign_key "mission_control_snapshots", "mission_control_executions"
  add_foreign_key "mission_control_task_dependencies", "mission_control_tasks", column: "depends_on_task_id"
  add_foreign_key "mission_control_task_dependencies", "mission_control_tasks", column: "task_id"
  add_foreign_key "mission_control_task_events", "mission_control_tasks"
  add_foreign_key "mission_control_task_events", "users", column: "actor_id"
  add_foreign_key "mission_control_tasks", "mission_control_tasks", column: "parent_task_id"
  add_foreign_key "mission_control_tasks", "users", column: "created_by_id"
  add_foreign_key "mission_control_tasks", "users", column: "owner_id"
  add_foreign_key "mission_control_workflow_runs", "mission_control_workflows"
  add_foreign_key "mission_control_workflow_runs", "users", column: "triggered_by_id"
  add_foreign_key "mission_control_workflows", "users", column: "created_by_id"
  add_foreign_key "notification_preferences", "users", on_delete: :cascade
  add_foreign_key "notifications", "users"
  add_foreign_key "oauth_access_grants", "oauth_applications", column: "application_id"
  add_foreign_key "oauth_access_grants", "users", column: "resource_owner_id"
  add_foreign_key "oauth_access_tokens", "oauth_applications", column: "application_id"
  add_foreign_key "oauth_access_tokens", "users", column: "resource_owner_id"
  add_foreign_key "outbound_clicks", "companies"
  add_foreign_key "pending_changes", "admin_users", column: "approved_by_id"
  add_foreign_key "pending_changes", "companies"
  add_foreign_key "pending_changes", "users"
  add_foreign_key "plan_configuration_audits", "admin_users", on_delete: :nullify
  add_foreign_key "plan_configuration_audits", "plans", on_delete: :nullify
  add_foreign_key "poll_options", "polls"
  add_foreign_key "poll_votes", "poll_options"
  add_foreign_key "poll_votes", "polls"
  add_foreign_key "poll_votes", "users"
  add_foreign_key "posts", "users"
  add_foreign_key "pricings", "products"
  add_foreign_key "product_accesses", "products"
  add_foreign_key "product_accesses", "users"
  add_foreign_key "product_offers", "company_products"
  add_foreign_key "product_price_histories", "products"
  add_foreign_key "product_specification_evidences", "product_specifications", on_delete: :cascade
  add_foreign_key "product_specifications", "products"
  add_foreign_key "product_specifications", "spec_templates"
  add_foreign_key "products", "brands"
  add_foreign_key "products", "companies"
  add_foreign_key "publication_entities", "reviewer_publications", column: "publication_id"
  add_foreign_key "push_subscriptions", "users"
  add_foreign_key "push_tokens", "users"
  add_foreign_key "rating_criteria", "categories"
  add_foreign_key "reactions", "users"
  add_foreign_key "recommendation_placements", "categories"
  add_foreign_key "recommendation_placements", "companies", on_delete: :cascade
  add_foreign_key "review_aggregates", "categories"
  add_foreign_key "review_aggregates", "companies"
  add_foreign_key "review_audit_events", "reviews"
  add_foreign_key "review_criterion_scores", "rating_criteria"
  add_foreign_key "review_criterion_scores", "reviews"
  add_foreign_key "review_decision_logs", "admin_users"
  add_foreign_key "review_decision_logs", "reviews"
  add_foreign_key "review_form_events", "companies"
  add_foreign_key "review_form_events", "review_forms"
  add_foreign_key "review_forms", "companies"
  add_foreign_key "review_media", "review_upload_sessions", column: "upload_session_id"
  add_foreign_key "review_media", "reviews"
  add_foreign_key "review_media", "users"
  add_foreign_key "review_upload_sessions", "users"
  add_foreign_key "review_votes", "reviews"
  add_foreign_key "review_votes", "users"
  add_foreign_key "reviewer_brand_usage_events", "reviewer_brand_usages"
  add_foreign_key "reviewer_brand_usage_events", "users", column: "actor_id"
  add_foreign_key "reviewer_brand_usages", "brands"
  add_foreign_key "reviewer_brand_usages", "reviews", column: "source_review_id", on_delete: :nullify
  add_foreign_key "reviewer_brand_usages", "users"
  add_foreign_key "reviewer_portfolio_project_brands", "reviewer_brand_usages"
  add_foreign_key "reviewer_portfolio_project_brands", "reviewer_portfolio_projects"
  add_foreign_key "reviewer_portfolio_project_events", "reviewer_portfolio_projects"
  add_foreign_key "reviewer_portfolio_project_events", "users", column: "actor_id"
  add_foreign_key "reviewer_portfolio_projects", "users"
  add_foreign_key "reviewer_profiles", "users"
  add_foreign_key "reviewer_publication_comments", "reviewer_publications"
  add_foreign_key "reviewer_publication_comments", "users"
  add_foreign_key "reviewer_publication_events", "reviewer_publications"
  add_foreign_key "reviewer_publication_events", "users"
  add_foreign_key "reviewer_publication_likes", "reviewer_publications"
  add_foreign_key "reviewer_publication_likes", "users"
  add_foreign_key "reviewer_publications", "users"
  add_foreign_key "reviewer_solution_events", "reviewer_solutions"
  add_foreign_key "reviewer_solution_events", "users", column: "actor_id"
  add_foreign_key "reviewer_solutions", "brands", on_delete: :nullify
  add_foreign_key "reviewer_solutions", "products", on_delete: :nullify
  add_foreign_key "reviewer_solutions", "users"
  add_foreign_key "reviews", "categories"
  add_foreign_key "reviews", "companies"
  add_foreign_key "reviews", "review_forms"
  add_foreign_key "reviews", "users"
  add_foreign_key "sales_accounts", "companies"
  add_foreign_key "sales_accounts", "users", column: "owner_id"
  add_foreign_key "sales_activities", "sales_accounts"
  add_foreign_key "sales_activities", "sales_contacts"
  add_foreign_key "sales_activities", "sales_opportunities"
  add_foreign_key "sales_activities", "users", column: "actor_id"
  add_foreign_key "sales_ai_generations", "companies"
  add_foreign_key "sales_ai_generations", "users"
  add_foreign_key "sales_ai_model_profiles", "companies"
  add_foreign_key "sales_ai_settings", "companies"
  add_foreign_key "sales_audiences", "companies"
  add_foreign_key "sales_audiences", "users", column: "created_by_id"
  add_foreign_key "sales_campaigns", "sales_audiences", column: "audience_id"
  add_foreign_key "sales_contact_methods", "companies"
  add_foreign_key "sales_contact_methods", "sales_contacts"
  add_foreign_key "sales_contact_methods", "users", column: "created_by_id"
  add_foreign_key "sales_contact_methods", "users", column: "updated_by_id"
  add_foreign_key "sales_contacts", "sales_accounts"
  add_foreign_key "sales_contacts", "users"
  add_foreign_key "sales_custom_field_values", "sales_custom_field_definitions", column: "definition_id"
  add_foreign_key "sales_email_assets", "companies"
  add_foreign_key "sales_email_assets", "users", column: "uploaded_by_id"
  add_foreign_key "sales_email_attachments", "sales_email_messages"
  add_foreign_key "sales_email_events", "sales_email_messages"
  add_foreign_key "sales_email_links", "sales_email_messages", column: "email_message_id"
  add_foreign_key "sales_email_messages", "sales_email_accounts"
  add_foreign_key "sales_email_messages", "sales_email_sequence_enrollment_steps", on_delete: :nullify
  add_foreign_key "sales_email_messages", "sales_email_threads"
  add_foreign_key "sales_email_participants", "sales_email_messages"
  add_foreign_key "sales_email_sequence_enrollment_steps", "companies"
  add_foreign_key "sales_email_sequence_enrollment_steps", "sales_email_sequence_enrollments", on_delete: :cascade
  add_foreign_key "sales_email_sequence_enrollment_steps", "sales_email_sequence_steps"
  add_foreign_key "sales_email_sequence_enrollments", "companies"
  add_foreign_key "sales_email_sequence_enrollments", "sales_accounts"
  add_foreign_key "sales_email_sequence_enrollments", "sales_contacts"
  add_foreign_key "sales_email_sequence_enrollments", "sales_email_sequences"
  add_foreign_key "sales_email_sequence_enrollments", "sales_opportunities"
  add_foreign_key "sales_email_sequence_enrollments", "users", column: "owner_id"
  add_foreign_key "sales_email_sequence_steps", "sales_email_sequences", column: "email_sequence_id"
  add_foreign_key "sales_email_sequence_steps", "sales_email_templates", column: "email_template_id"
  add_foreign_key "sales_email_sequences", "companies"
  add_foreign_key "sales_email_sequences", "users"
  add_foreign_key "sales_email_signatures", "sales_email_accounts"
  add_foreign_key "sales_email_suppressions", "companies"
  add_foreign_key "sales_email_sync_states", "companies"
  add_foreign_key "sales_email_sync_states", "sales_email_accounts"
  add_foreign_key "sales_email_threads", "sales_email_accounts"
  add_foreign_key "sales_email_threads", "sales_opportunities"
  add_foreign_key "sales_email_threads", "users", column: "assigned_user_id"
  add_foreign_key "sales_form_submissions", "sales_campaigns", column: "campaign_id"
  add_foreign_key "sales_form_submissions", "sales_forms", column: "form_id"
  add_foreign_key "sales_forms", "sales_campaigns", column: "campaign_id"
  add_foreign_key "sales_founder_inbox_items", "companies"
  add_foreign_key "sales_founder_inbox_items", "mcp_approval_requests"
  add_foreign_key "sales_founder_inbox_items", "sales_accounts"
  add_foreign_key "sales_founder_inbox_items", "sales_opportunities"
  add_foreign_key "sales_import_rows", "sales_imports", on_delete: :cascade
  add_foreign_key "sales_imports", "companies"
  add_foreign_key "sales_imports", "users"
  add_foreign_key "sales_opportunities", "sales_accounts"
  add_foreign_key "sales_opportunities", "sales_contacts", column: "primary_contact_id"
  add_foreign_key "sales_opportunities", "sales_pipelines"
  add_foreign_key "sales_opportunities", "sales_sources", column: "source_id"
  add_foreign_key "sales_opportunities", "sales_stages"
  add_foreign_key "sales_opportunities", "users", column: "owner_id"
  add_foreign_key "sales_opportunity_competitors", "sales_competitors"
  add_foreign_key "sales_opportunity_installments", "sales_opportunities"
  add_foreign_key "sales_opportunity_line_items", "sales_products", column: "product_id"
  add_foreign_key "sales_pipeline_daily_snapshots", "companies"
  add_foreign_key "sales_pipeline_daily_snapshots", "sales_pipelines"
  add_foreign_key "sales_pipeline_daily_snapshots", "sales_sources", column: "source_id"
  add_foreign_key "sales_pipeline_daily_snapshots", "users", column: "owner_id"
  add_foreign_key "sales_pipeline_stage_automations", "companies"
  add_foreign_key "sales_pipeline_stage_automations", "sales_email_sequences"
  add_foreign_key "sales_pipeline_stage_automations", "sales_stages"
  add_foreign_key "sales_qualifications", "sales_opportunities"
  add_foreign_key "sales_quotas", "companies"
  add_foreign_key "sales_quotas", "sales_pipelines"
  add_foreign_key "sales_quotas", "users"
  add_foreign_key "sales_quote_events", "sales_quotes", column: "quote_id"
  add_foreign_key "sales_quote_items", "sales_products", column: "product_id"
  add_foreign_key "sales_quote_items", "sales_quotes", column: "quote_id"
  add_foreign_key "sales_quotes", "sales_solar_projects", column: "solar_project_id"
  add_foreign_key "sales_research_records", "companies"
  add_foreign_key "sales_research_records", "sales_accounts"
  add_foreign_key "sales_research_records", "sales_contacts"
  add_foreign_key "sales_research_records", "sales_opportunities"
  add_foreign_key "sales_research_records", "users", column: "created_by_id"
  add_foreign_key "sales_role_permissions", "sales_permissions", column: "permission_id"
  add_foreign_key "sales_role_permissions", "sales_roles", column: "role_id"
  add_foreign_key "sales_solar_site_surveys", "sales_solar_projects", column: "solar_project_id"
  add_foreign_key "sales_stage_histories", "sales_opportunities"
  add_foreign_key "sales_stage_histories", "sales_stages", column: "from_stage_id"
  add_foreign_key "sales_stage_histories", "sales_stages", column: "to_stage_id"
  add_foreign_key "sales_stage_histories", "users", column: "actor_id"
  add_foreign_key "sales_stages", "sales_pipelines"
  add_foreign_key "sales_taggings", "sales_tags"
  add_foreign_key "sales_tasks", "sales_accounts"
  add_foreign_key "sales_tasks", "sales_contacts"
  add_foreign_key "sales_tasks", "sales_email_sequence_enrollment_steps", on_delete: :nullify
  add_foreign_key "sales_tasks", "sales_opportunities"
  add_foreign_key "sales_tasks", "users", column: "owner_id"
  add_foreign_key "sales_tracking_events", "companies"
  add_foreign_key "sales_tracking_sessions", "companies"
  add_foreign_key "sales_tracking_sessions", "outbound_clicks", on_delete: :nullify
  add_foreign_key "sales_tracking_sites", "companies"
  add_foreign_key "sales_user_roles", "sales_roles", column: "role_id"
  add_foreign_key "sales_webhook_deliveries", "sales_webhook_endpoints", column: "endpoint_id"
  add_foreign_key "sales_whatsapp_messages", "sales_whatsapp_threads"
  add_foreign_key "sales_whatsapp_threads", "companies"
  add_foreign_key "sales_whatsapp_threads", "sales_accounts"
  add_foreign_key "sales_whatsapp_threads", "sales_contacts"
  add_foreign_key "saved_items", "users"
  add_foreign_key "saved_product_comparisons", "users", on_delete: :cascade
  add_foreign_key "sector_ratings", "companies"
  add_foreign_key "sector_ratings", "users"
  add_foreign_key "seo_landing_pages", "categories"
  add_foreign_key "social_follows", "users", column: "follower_id"
  add_foreign_key "social_media_assets", "social_content_items"
  add_foreign_key "social_publication_events", "social_publications"
  add_foreign_key "social_publications", "social_content_items"
  add_foreign_key "sponsored_plans", "categories"
  add_foreign_key "sponsored_plans", "plans"
  add_foreign_key "sponsored_plans", "products"
  add_foreign_key "subscription_plans", "categories"
  add_foreign_key "subscription_plans", "plans"
  add_foreign_key "subscription_plans", "products"
  add_foreign_key "transactions", "companies"
  add_foreign_key "transactions", "users"
  add_foreign_key "user_achievements", "achievement_badges"
  add_foreign_key "user_achievements", "users"
  add_foreign_key "user_interests", "users"
  add_foreign_key "user_locale_preferences", "users", on_delete: :cascade
  add_foreign_key "users", "companies"
  add_foreign_key "voice_review_assets", "voice_review_sessions"
  add_foreign_key "voice_review_consents", "voice_review_messages"
  add_foreign_key "voice_review_consents", "voice_review_sessions"
  add_foreign_key "voice_review_events", "companies"
  add_foreign_key "voice_review_events", "voice_review_invites"
  add_foreign_key "voice_review_events", "voice_review_sessions"
  add_foreign_key "voice_review_invites", "companies"
  add_foreign_key "voice_review_invites", "review_forms"
  add_foreign_key "voice_review_invites", "users", column: "issued_by_user_id"
  add_foreign_key "voice_review_messages", "voice_review_sessions"
  add_foreign_key "voice_review_publications", "reviews"
  add_foreign_key "voice_review_publications", "voice_review_sessions"
  add_foreign_key "voice_review_publications", "voice_review_transcripts"
  add_foreign_key "voice_review_sessions", "companies"
  add_foreign_key "voice_review_sessions", "review_forms"
  add_foreign_key "voice_review_sessions", "reviews", column: "published_review_id"
  add_foreign_key "voice_review_sessions", "voice_review_invites"
  add_foreign_key "voice_review_transcripts", "voice_review_assets"
  add_foreign_key "voice_review_transcripts", "voice_review_sessions"
end
