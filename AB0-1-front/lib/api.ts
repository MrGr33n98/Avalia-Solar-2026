// =======================
// Imports
// =======================
import { getApiBaseUrl, getApiRequestHeaders, buildApiUrl } from './api-config';
import { ApiError, toApiError, type ApiErrorOptions } from './api-error';
import { clearRealtimeAuthToken } from './realtime-auth';
import * as Sentry from '@sentry/nextjs';
import { logError } from './error-handler';
import { apolloClient, GRAPHQL_ENABLED } from './apollo-client';
import { gql } from '@apollo/client';
import type { Banner } from './api-banner-types';
import type { FeatureAccessEntry, CompanyFeatureAccessResponse } from './feature-access-types';
import { parseRankingData } from './ranking-contract';

// =======================
// API Response Types
// =======================
export interface CompanyButton {
  label: string;
  url: string;
  button_type: 'primary' | 'whatsapp' | 'secondary' | 'custom';
}

export interface CompanyFaq {
  id: number;
  question: string;
  answer: string;
  status?: string;
  position?: number;
  views_count?: number;
  helpful_yes?: number;
  helpful_no?: number;
  helpful_total?: number;
}

export interface CompanyFinancingProfile {
  id?: number;
  title?: string | null;
  subtitle?: string | null;
  disclaimer?: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  currency?: string | null;
  status?: string | null;
  default_amount_cents?: number | null;
  min_amount_cents?: number | null;
  max_amount_cents?: number | null;
  default_down_payment_percent?: number | null;
  min_down_payment_percent?: number | null;
  max_down_payment_percent?: number | null;
  default_term_months?: number | null;
  min_term_months?: number | null;
  max_term_months?: number | null;
  default_interest_rate_monthly?: number | null;
  min_interest_rate_monthly?: number | null;
  max_interest_rate_monthly?: number | null;
  grace_months_enabled?: boolean;
  max_grace_months?: number | null;
  amortization_type?: 'price' | 'sac' | string | null;
  show_bank_logos?: boolean;
  show_fee_inputs?: boolean;
}

export interface CompanyFinancingPartner {
  id: number;
  name: string;
  partner_type?: string | null;
  website?: string | null;
  priority?: number;
  position?: number;
  active?: boolean;
  badge?: string | null;
  logo_url?: string | null;
  cnpj?: string | null;
  rating?: number | null;
  member_count?: number | null;
}

export interface CompanyFinancingOffer {
  id: number;
  name: string;
  offer_type?: string | null;
  term_months?: number | null;
  interest_rate_monthly?: number | null;
  min_down_payment_percent?: number | null;
  grace_months?: number | null;
  amortization_type?: 'price' | 'sac' | string | null;
  notes?: string | null;
  active?: boolean;
  position?: number;
}

export interface SectorQuestion {
  id?: number;
  prompt: string;
  weight: number;
  order: number;
  enabled: boolean;
}

export type { FeatureAccessEntry, CompanyFeatureAccessResponse } from './feature-access-types';

export interface Conversation {
  id: number;
  user_id: number;
  company_id: number;
  created_at: string;
  updated_at?: string;
  user_name?: string | null;
  company_name?: string | null;
  company_logo?: string | null;
  company_logo_url?: string | null;
  company_avatar?: string | null;
  user_avatar?: string | null;
  user_avatar_url?: string | null;
  user?: {
    id?: number;
    name?: string | null;
    avatar_url?: string | null;
    email?: string | null;
  } | null;
  company?: {
    id?: number;
    name?: string | null;
    logo_url?: string | null;
    avatar_url?: string | null;
    p2p_chat_enabled?: boolean;
  } | null;
  status?: 'open' | 'pending_user' | 'pending_company' | 'resolved' | 'blocked';
  last_message?: string | { body?: string; created_at?: string } | null;
  last_message_at?: string | null;
  unread_count?: number;
  user_unread_count?: number;
  company_unread_count?: number;
  user_last_read_at?: string | null;
  company_last_read_at?: string | null;
  sla_due_at?: string | null;
  resolved_at?: string | null;
  blocked_at?: string | null;
  blocked_by_type?: string | null;
  blocked_by_id?: number | null;
  block_reason?: string | null;
  report_count?: number;
  marketplace_proposal_id?: number | null;
  marketplace_proposal_reference?: string | null;
  linked_proposals?: ConversationProposalLinkDto[];
  conversation_scope?: 'buyer_company';
}

export interface ConversationProposalLinkDto {
  id: number;
  reference: string;
  status: string;
  has_published_version: boolean;
}

export interface DirectMessageAttachment {
  id: number;
  filename: string;
  content_type: string;
  byte_size: number;
  url?: string | null;
}

export interface DirectMessage {
  id: number;
  conversation_id?: number;
  body: string;
  sender_type: 'User' | 'Company';
  sender_id?: number | null;
  client_message_id?: string | null;
  delivered_at?: string | null;
  created_at: string;
  read_at?: string | null;
  attachments?: DirectMessageAttachment[];
  attachment_url?: string | null;
}

export interface CompanyHeroCarouselSlide {
  id: number;
  slot: number;
  position: number;
  image_url: string;
  width: number;
  height: number;
  alt_text?: string | null;
}

export interface CompanyHeroCarouselData {
  version: number;
  enabled: boolean;
  slides: CompanyHeroCarouselSlide[];
}

export interface CompanyComparisonProfile {
  quote_turnaround?: 'within_24h' | 'within_3_days' | 'consult' | string | null;
  technical_visit?: 'free' | 'paid' | 'consult' | 'not_offered' | string | null;
  payment_methods?: string[] | string | null;
  financing_availability?: 'available' | 'consult' | 'not_offered' | string | null;
  installation_terms?: 'included' | 'separately_contracted' | 'not_offered' | string | null;
  maintenance_availability?: 'offered' | 'not_offered' | 'consult' | string | null;
  after_sales_support?: 'offered' | 'consult' | 'not_offered' | string | null;
  installation_team?: 'in_house' | 'outsourced' | 'mixed' | 'not_applicable' | string | null;
  system_monitoring?: 'app' | 'web_portal' | 'manual' | 'not_offered' | string | null;
  services_offered?: string[] | string | null;
  warranty_years?: number | null;
  warranty_confirmed?: boolean | null;
}

export interface CompanyReviewWhatsAppChannel {
  enabled: boolean;
  label: string;
  href: string | null;
  landing_url: string | null;
}

export interface CompanyReviewChannels {
  whatsapp: CompanyReviewWhatsAppChannel;
}

export interface Company {
  id: number;
  p2p_chat_enabled?: boolean;
  slug: string;
  name: string;
  city: string;
  comparison_profile?: CompanyComparisonProfile;
  quote_turnaround?: string | null;
  technical_visit?: string | null;
  financing_availability?: string | null;
  installation_terms?: string | null;
  maintenance_availability?: string | null;
  after_sales_support?: string | null;
  installation_team?: string | null;
  system_monitoring?: string | null;
  warranty_confirmed?: boolean | null;

  state: string;
  country_code?: string | null;
  status: string;
  verified: boolean;
  claimed?: boolean;
  category: string;
  description: string; // Corrigido de 'about' para 'description'
  seo_title?: string | null;
  seo_description?: string | null;
  meta_description?: string | null;
  seo_keywords?: string | null;
  about?: string; // Legacy field - some APIs might still use this
  highlights?: string;
  website: string;
  phone: string;
  address: string;
  created_at: string;
  updated_at: string;
  banner_url?: string | null;
  hero_carousel?: CompanyHeroCarouselData | null;
  logo_url?: string | null;
  verified_badge_url?: string | null;
  verified_badge_image_url?: string | null;
  badges?: Array<{
    id?: number;
    name?: string;
    description?: string;
    position?: number;
    category?: string;
    year?: number | string;
    edition?: number | string;
    public_slug?: string;
    image_url?: string | null;
    verification_url?: string | null;
    verifiable_url?: string | null;
  }>;
  recognitions?: Array<{
    id?: number;
    name?: string;
    description?: string;
    position?: number;
    category?: string;
    year?: number | string;
    edition?: number | string;
    public_slug?: string;
    image_url?: string | null;
    verification_url?: string | null;
    verifiable_url?: string | null;
  }>;
  identity?: {
    name?: string;
    slug?: string;
    logo_url?: string | null;
    primary_category?: {
      id: number;
      name: string;
      slug: string;
    } | null;
    verification?: {
      status: string;
      verified: boolean;
      verified_at?: string | null;
      method?: string | null;
    };
  };
  commercial_status?: {
    tier: 'free' | 'pro' | 'enterprise' | string;
    status: 'active' | 'inactive' | string;
    paid: boolean;
  };
  distribution?: {
    featured: boolean;
    sponsored: boolean;
  };
  buttons?: CompanyButton[];
  rating?: number;
  total_reviews?: number;
  reviews_count?: number; // Alternative name for total_reviews
  business_hours?: string;
  working_hours?: string; // Alternative name for business_hours
  payment_methods?: string[];
  category_name?: string;
  category_id?: number;
  category_ids?: number[];
  primary_category?: string | null;
  review_criterion_scores_attributes?: Array<{
    id?: number;
    rating_criterion_id: number;
    score: number;
    not_applicable?: boolean;
    _destroy?: boolean;
  }>;
  categories?: Category[]; // Array of Category objects for multi-vertical support
  featured?: boolean;
  founded_year?: number;
  employees_count?: number;
  rating_avg?: number;
  average_rating?: number; // Alternative name for rating_avg
  rating_count?: number;
  review_channels?: CompanyReviewChannels;
  sector_ratings_enabled?: boolean;
  sector_rating_avg?: number;
  sector_rating_count?: number;
  certifications?: string | string[];
  awards?: string;
  topBadge?:
    | string
    | { title?: string; subtitle?: string; label?: string; description?: string }
    | null;
  top_badge?:
    | string
    | { title?: string; subtitle?: string; label?: string; description?: string }
    | null;
  isTopRated?: boolean;
  partner_brands?: string;
  coverage_states?: string | string[];
  coverage_cities?: string | string[];
  service_areas?: Array<{
    coverage_type: 'city' | 'state' | 'national' | 'radius';
    state_code?: string | null;
    city_name?: string | null;
    radius_km?: number | null;
  }>;
  local_solar_path?: string | null;
  latitude?: number;
  longitude?: number;
  distance_km?: number | null;
  minimum_ticket?: number;
  maximum_ticket?: number;
  financing_options?: string;
  services?: string[];
  response_time_sla?: string;
  response_sla_minutes?: number | null;
  languages?: string;
  email_public?: string;
  whatsapp?: string;
  whatsapp_enabled?: boolean;
  quote_cta_enabled?: boolean;
  cta_visibility?: {
    preferences: { whatsapp_enabled: boolean; quote_cta_enabled: boolean };
    availability: { quote: boolean; whatsapp: boolean; whatsapp_configured: boolean };
    effective: { quote: boolean; whatsapp: boolean };
    version: number;
  };
  whatsapp_url?: string | null;
  phone_alt?: string;
  delivered_projects_score?: number;
  delivered_projects_count?: number;
  warranty_years?: number;
  installation_warranty_years?: number;
  post_sales_support?: boolean | null;
  business_verification_status?: string | null;
  business_verified_at?: string | null;
  business_verification_method?: string | null;
  sponsored?: boolean;
  recommendation_rate?: number | null;
  email?: string | null;
  facebook_url?: string;
  instagram_url?: string;
  linkedin_url?: string;
  youtube_url?: string;
  media_gallery?: string;
  cta_primary_label?: string;
  cta_primary_type?: string;
  cta_primary_url?: string;
  cta_secondary_label?: string;
  cta_secondary_type?: string;
  cta_secondary_url?: string;
  cta_whatsapp_template?: string;
  cta_utm_source?: string;
  cta_utm_medium?: string;
  cta_utm_campaign?: string;
  ctas_json?: Record<string, any>;
  cta_whatsapp_enabled?: boolean;
  cta_whatsapp_url?: string | null;
  active_admin?: boolean;
  financing_tab_visible?: boolean;
  whatsapp_button_style_json?: Record<string, any> | null;
  plan_status?: 'active' | 'inactive' | 'trial' | 'expired';
  plan_tier?: 'free' | 'essential' | 'pro' | 'enterprise' | string | null;
  category_info?: {
    id: number;
    name: string;
    seo_url: string;
  };
  plan_id?: number | null;
  has_paid_plan?: boolean;
  featured_products?: FeaturedProduct[];
  social_proof_enabled?: boolean;
  can_use_social_proof?: boolean;
  plan_features?: Record<string, any>;
  feature_access?: Record<string, FeatureAccessEntry>;
  media_upload_allowed?: boolean;
  media_urls?: string[];
  videos?: string[];
  project_types?: string[];
  services_offered?: string[];
  trust?: {
    is_claimed?: boolean;
    verification_status?: string | null;
    verified_at?: string | null;
    verification_method?: string | null;
  };
  reputation?: {
    rating_avg?: number | null;
    rating_count?: number | null;
    recommendation_rate?: number | null;
    recent_reviewer_avatars?: { name: string; url: string | null }[];
  };
  operations?: {
    delivered_projects?: number | null;
    sla_label?: string | null;
    sla_minutes?: number | null;
    warranty_years?: number | null;
  };
  coverage?: {
    states?: string[];
    cities?: string[];
  };
  actions?: {
    whatsapp_url?: string | null;
    whatsapp_enabled?: boolean;
    p2p_chat_enabled?: boolean;
  };
  social_links?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    linkedin?: string;
    youtube?: string;
  };
  ctas?: {
    key: string;
    label: string;
    type: string;
    url: string;
    icon?: string;
    style: string;
    priority: number;
    analytics_event?: string;
  }[];
  faqs?: CompanyFaq[];
  financing_enabled?: boolean;
  financing_feature_allowed?: boolean;
  public_financing_visible?: boolean;
  financing_profile?: CompanyFinancingProfile | null;
  financing_partners?: CompanyFinancingPartner[];
  financing_offers?: CompanyFinancingOffer[];
  segment?: string | null;
  logo?: string | null;
  trust_score?: number;
  trust_health?: {
    trust_score: number;
    health_status: 'critical' | 'poor' | 'fair' | 'good' | 'excellent';
    score_trend: 'up' | 'stable' | 'stale' | 'new';
    components: {
      base: number;
      verification: number;
      rating: number;
      reviews: number;
      engagement: number;
      leads: number;
      penalty: number;
    };
    recommendations: Array<{
      type: string;
      message: string;
      impact: number;
      action_url: string;
    }>;
  };
  intent_summary?: {
    total_signals: number;
    avg_confidence: number;
    intent_distribution: {
      cold: number;
      warm: number;
      hot: number;
      boiling: number;
      immediate: number;
      declared: number;
    };
  };
  review_aggregates?: {
    global: {
      category_id: null;
      category_name: null;
      average_rating: number;
      total_reviews: number;
      scores_distribution: Record<string, number>;
      criteria_breakdown: Record<string, number>;
    } | null;
    by_category: Array<{
      category_id: number;
      category_name: string;
      average_rating: number;
      total_reviews: number;
      scores_distribution: Record<string, number>;
      criteria_breakdown: Record<string, number>;
    }>;
  };
}

export interface FinancingOption {
  id: number;
  company_id?: number | null;
  financial_institution_id?: number | null;
  institution_name?: string | null;
  credit_line: string;
  target_audience: 'PF' | 'PJ' | 'Rural';
  amortization_system?: 'price' | 'sac' | string | null;
  max_term_months?: number;
  grace_period_months?: number;
  interest_rate_percent?: number;
  interest_rate_details?: string;
  minimum_project_value?: number | null;
  maximum_project_value?: number | null;
  minimum_down_payment_percentage?: number | null;
  maximum_down_payment_percentage?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  terms_url?: string | null;
  active: boolean;
  display_order?: number;
  service_filters?: string[];
  project_filters?: string[];
  category_filters?: string[];
  created_at: string;
  updated_at: string;
  // UI-friendly derived fields
  name?: string;
  institution?: string;
  min_rate?: number;
  max_months?: number;
  grace_period_days?: number;
}

export interface FinancialInstitution {
  id: number;
  name: string;
  slug: string;
  short_name?: string | null;
  official_url?: string | null;
  active: boolean;
  display_order?: number;
  featured?: boolean;
  logo_url?: string | null;
  created_at: string;
  updated_at: string;
  financing_options?: FinancingOption[];
  banners?: Banner[];
}

export interface ProductSpecification {
  product_type?: string;
  value_unit?: string | null;
  key: string;
  label: string;
  type: string;
  unit?: string;
  value: any;
  filterable?: boolean;
  sortable?: boolean;
  comparable?: boolean;
  seo_weight?: number;
}

export interface ProductOfferSummary {
  id: number;
  price: number | null;
  stock: number | null;
  lead_time_days: number | null;
  installation_available: boolean | null;
  coverage: unknown;
  commercial_terms: string | null;
}

export interface ProductCompanyRelationship {
  company_id: number;
  company_name: string;
  company_logo_url?: string | null;
  company_slug: string;
  relationship_type: string;
  authorized: boolean;
  quote_available?: boolean;
  territories: unknown;
  offers: ProductOfferSummary[];
}

export interface ProductReviewScore {
  id?: number;
  title: string;
  score: number;
  weight?: number;
  not_applicable?: boolean;
  rating_criterion_id?: number;
}

export interface ProductReviewSummary {
  average_rating: number;
  total_reviews: number;
  scores_distribution: Record<string, number>;
  criteria_breakdown: Record<string, number>;
}

export interface CampaignReviewProject {
  id: number;
  title?: string | null;
  code?: string | null;
  member_id?: number | null;
  share_code?: string | null;
  goal?: number | null;
  achieved?: number | null;
  debutants?: number | null;
  shares?: number | null;
  prize?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  company_id?: number | null;
  product_id?: number | null;
  sponsored?: boolean;
  status?: 'draft' | 'active' | 'finished' | 'canceled' | string | null;
  rating?: number | null;
  comment?: string | null;
  created_at: string;
  updated_at?: string;
  company?: {
    id?: number;
    name: string;
    slug?: string;
    logo_url?: string | null;
    verified?: boolean;
  } | null;
  product?: {
    id?: number;
    name?: string;
    image_url?: string | null;
  } | null;
}

export interface Product {
  translation?: {
    requested_locale: string;
    source_locale: string;
    translated_fields: string[];
    fallback_fields: string[];
  };
  id: number;
  name: string;
  description: string;
  short_description?: string;
  price: number;
  brand_id?: number;
  brand_slug?: string;
  brand?: { id: number; name: string; slug: string; logo_url?: string | null; initials?: string; logo_alt?: string };
  company_id?: number;
  category_id?: number;
  status?: string;
  featured?: boolean;
  seo_title?: string | null;
  seo_description?: string | null;
  /** Optional server-validated evidence. Absence never implies certification. */
  certification?: {
    status: 'verified' | 'pending' | 'revoked' | 'expired';
    product_id: number;
    issuer: string;
    reference: string;
    verified_at: string;
    expires_at?: string | null;
  } | null;
  created_at: string;
  updated_at: string;
  image_url?: string;
  image_urls?: string[];
  cover_url?: string;
  banner_url?: string;
  price_mode?: 'fixed' | 'starting_at' | 'on_request' | 'hidden';
  slug?: string;
  sku?: string;
  stock?: number | null;
  company?: Partial<
    Pick<
      Company,
      | 'id'
      | 'name'
      | 'slug'
      | 'logo_url'
      | 'banner_url'
      | 'city'
      | 'state'
      | 'verified'
      | 'plan_status'
      | 'description'
      | 'rating_avg'
      | 'reviews_count'
      | 'review_aggregates'
      | 'has_paid_plan'
      | 'feature_access'
      | 'badges'
    >
  > | null;
  category?: Partial<Pick<Category, 'id' | 'name' | 'seo_url'>> | null;
  categories?: Array<Partial<Pick<Category, 'id' | 'name' | 'seo_url'>>>;
  specs?: ProductSpecification[];
  company_relationships?: ProductCompanyRelationship[];
}

// Tipo para produtos em destaque no perfil público
export interface FeaturedProduct {
  id: number;
  slug: string;
  name: string;
  short_description?: string | null;
  image_url?: string | null;
  price_mode?: 'fixed' | 'starting_at' | 'on_request' | 'hidden';
}

export interface Lead {
  id: number;
  name?: string;
  email?: string;
  phone?: string;
  company?: string | { id?: number | string; name: string; logo_url?: string | null };
  company_obj?: {
    id: number | string;
    name: string;
    logo_url: string | null;
  };
  message?: string;
  status?: string;
  category?: string;
  product_vertical?: string;
  company_logo_url?: string | null;
  created_at: string;
  updated_at?: string;
}

export type LeadMineResponse =
  | Lead[]
  | { data?: Lead[] | null; leads?: Lead[] | null; proposals?: Lead[] | null };

export function normalizeLeadMineResponse(response: LeadMineResponse): Lead[] {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.data)) return response.data;
  if (Array.isArray(response.leads)) return response.leads;
  if (Array.isArray(response.proposals)) return response.proposals;
  return [];
}

export interface CreatorLead {
  id: number;
  name: string;
  message?: string | null;
  intent: string;
  source?: string | null;
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'lost' | string;
  publication_id?: number | null;
  created_at: string;
  updated_at: string;
  handled_at?: string | null;
}

export interface CreatorLeadListResponse {
  data: CreatorLead[];
  meta?: {
    next_cursor?: string | null;
    has_more?: boolean;
    total?: number;
  };
  stats?: {
    total: number;
    new: number;
    responded: number;
    converted: number;
    conversion_rate: number;
  };
}

export interface Review {
  id: number;
  rating: number;
  comment?: string;
  body?: string; // for compatibility
  user_id?: number;
  product_id?: number;
  company_id?: number;
  service_id?: number;
  created_at: string;
  updated_at?: string;
  user?: {
    id?: number;
    name?: string | null;
    display_name?: string | null;
    avatar_url?: string | null;
    creator_slug?: string | null;
  } | null;
  product?: { id: number; name: string };
  company?: string | { id: number; name: string; logo_url?: string | null; slug?: string };
  reply?: string;
  replied_at?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'in_analysis' | 'draft' | 'archived';
  moderation_notes?: string | null;
  moderated_at?: string | null;
  capture_flow_source?:
    | 'profile'
    | 'lead'
    | 'chat'
    | 'custom_review_form'
    | 'qr_code_form'
    | 'whatsapp_voice';
  display_reviewer_name?: string;
  public_reviewer_name?: string;
  verified?: boolean;
  featured?: boolean;
  display_order?: number;
  helpful_count?: number;
  views?: number;
  headline?: string;
  display_headline?: string;
  would_recommend?: boolean;
  useful_count?: number;
  unhelpful_count?: number;
  photo_urls?: string[];
  media?: Array<{
    id: number;
    type: 'image';
    thumbnail_url: string;
    display_url: string;
    width?: number | null;
    height?: number | null;
    sort_order: number;
  }>;
  project_type?: 'residential' | 'commercial' | 'industrial' | 'rural';
  installation_status?: 'completed' | 'in_progress' | 'waiting';
  estimated_power?: number;
  is_legacy?: boolean;
  pros?: string[];
  cons?: string[];
  buyer_tip?: string;
  project_context?: string;
  category_id?: number;
  category_name?: string;
  editorial_complete?: boolean;
  content_metadata?: {
    pros?: string[];
    cons?: string[];
    buyer_tip?: string;
    trust_badge_state?: string;
    equipment_rating?: number;
    deadline_rating?: number;
    communication_rating?: number;
    installation_rating?: number;
    post_sale_rating?: number;
    cost_benefit_rating?: number;
    proposal_id?: number;
    project_id?: number;
    proposal_code?: string;
    [key: string]: unknown;
  };
  metadata?: {
    cta_clicks?: number;
    read_count?: number;
    last_aggregated_at?: string;
    reviewer_email?: string;
    reviewer_name?: string;
    collection_channel?: string;
    voice_badge_label?: string;
    would_recommend?: boolean;
    [key: string]: unknown;
  };
  granular_scores?:
    | Array<{
        title: string;
        score: number;
        weight: number;
      }>
    | ProductReviewScore[];
  review_criterion_scores?: ProductReviewScore[];
}

export interface ProductReviewsResponse {
  product_id: number;
  company_id: number;
  category_id?: number | null;
  summary?: ProductReviewSummary | null;
  reviews: Review[];
}

export interface CompanyCatalogService {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  price_from?: number | null;
  coverage?: string[];
}

export interface CategoryWithCount {
  id: number;
  name: string;
  seo_url: string;
  product_count?: number;
}

export interface CompanyMiniCardData {
  id: number;
  name: string;
  slug: string;
  logo_url?: string | null;
  rating_avg?: number;
  city?: string;
  state?: string;
  verified?: boolean;
  product_count?: number;
}

export interface CompanyCatalogResponse {
  company: Company & { allows_competitor_suggestions?: boolean };
  category: Category;
  products: Product[];
  services: CompanyCatalogService[];
  suggested_products?: Product[];
  related_categories?: CategoryWithCount[];
  similar_companies?: CompanyMiniCardData[];
}

export interface SocialProofReview {
  id: number;
  rating: number;
  comment: string;
  featured: boolean;
  display_order: number;
  status?: 'pending' | 'approved' | 'rejected' | 'in_analysis';
  created_at: string;
  reply?: string | null;
  replied_at?: string | null;
  user: {
    name: string;
  };
}

export interface CompanyAccessMembership {
  company_id: number;
  company_name: string;
  company_slug?: string;
  member_role?: string | number;
  member_status?: string;
}

export interface CompanyAccessPendingRequest {
  id: number;
  company_id: number;
  company_name: string;
  status: string;
  requested_at?: string;
}

export interface CompanySelectionApiResponse {
  id: number;
  name: string;
  slug?: string | null;
  city?: string | null;
  state?: string | null;
  verified?: boolean | null;
  logo_url?: string | null;
  rating_avg?: number | null;
}

export interface CreateCompanyPayload {
  name: string;
  cnpj: string;
  email: string;
  state: string;
  city: string;
  category_ids: number[];
  phone: string;
  email_public: string;
  website?: string;
  description: string;
}

export interface CompanyAccessSuggestedCompany {
  company_id: number;
  company_name: string;
  company_slug?: string;
  city?: string;
  state?: string;
  verified?: boolean;
  match_reason?: string;
  logo_url?: string | null;
  rating?: number | null;
  member_count?: number | null;
}

export interface CompanyAccessContext {
  active_memberships: CompanyAccessMembership[];
  pending_requests: CompanyAccessPendingRequest[];
  suggested_companies: CompanyAccessSuggestedCompany[];
  query?: string;
  limit?: number;
}

interface CompanyAccessContextRequestOptions {
  retries?: number;
  timeout?: number;
  useClientCache?: boolean;
  silentStatusCodes?: number[];
}

export interface CategoryFaq {
  id: number;
  question: string;
  answer: string;
  position?: number;
}

export interface CategorySolutionType {
  id: number;
  name: string;
  slug: string;
  short_description?: string | null;
  description?: string | null;
  visual_key?: string | null;
  technology_family?: string | null;
  speed_class?: string | null;
  position?: number;
  featured?: boolean;
  attributes?: Record<string, unknown>;
  use_cases?: string[];
}

export interface CategoryIndexability {
  publicly_accessible: boolean;
  indexable: boolean;
  include_in_sitemap: boolean;
  robots_directive: string;
  canonical_slug?: string | null;
  canonical_path?: string | null;
  reason_codes: string[];
  advisory_warnings: string[];
  mode: 'shadow' | 'enforced' | string;
}

export interface Category {
  id: number;
  name: string;
  seo_url: string;
  slug?: string;
  seo_title: string;
  seo_description?: string | null;
  seo_keywords?: string | null;
  short_description?: string;
  description?: string;
  parent_id?: number | null;
  parent?: { id: number; name: string; seo_url: string; slug?: string } | null;
  articles_count?: number;
  companies_count?: number;
  products_count?: number;
  subcategories?: Category[];
  companies?: Company[];
  products?: Product[];
  faqs?: CategoryFaq[];
  solution_types?: CategorySolutionType[];
  indexability?: CategoryIndexability | null;
  kind: string;
  status: string;
  featured: boolean;
  banner_url?: string | null;
  icon_url?: string | null;
  visual_key?: string | null;
  home_carousel_banner_url?: string | null;
  average_rating?: number;
  average_price?: number;
  views_count?: number;
  reviews_count?: number;
  tags?: string[];
  badges?: Array<{
    name: string;
    description?: string;
    image_url?: string | null;
  }>;
  logo: {
    url: string;
  } | null;
  created_at: string;
  updated_at: string;
  creator?: { enabled?: boolean; public_slug?: string | null } | null;
}

export type { Banner } from './api-banner-types';

export interface Plan {
  id: number;
  name: string;
  description: string;
  price: number;
  features: string;
  created_at: string;
  updated_at: string;
}

export interface Article {
  id: number;
  title: string;
  content: string;
  category_id: number;
  product_id: number;
  created_at: string;
  updated_at: string;
}

export interface SearchAllResponse {
  companies: Company[];
  products: Product[];
  categories: Category[];
  articles: Article[];
  reviews?: Review[];
  meta?: {
    total_count?: number | Record<string, number>;
    page?: number;
    per_page?: number;
    total_pages?: number;
    error_stage?: string;
    locale?: string;
  };
  counts?: {
    all?: number;
    companies?: number;
    products?: number;
    categories?: number;
    articles?: number;
    reviews?: number;
  };
  results?: {
    companies?: Company[];
    products?: Product[];
    categories?: Category[];
    articles?: Article[];
    reviews?: SearchAllResponse['reviews'];
  };
  pagination?: {
    page?: number;
    per_page?: number;
    total_count?: number;
    total_pages?: number;
    has_next_page?: boolean;
    has_previous_page?: boolean;
  };
  facets?: {
    categories?: Array<{ id: number; name: string; count: number }>;
  };
}

export interface Badge {
  id: number;
  name: string;
  description: string;
  position?: number;
  year: number;
  edition: string | number;
  category_id?: number;
  category?: string;
  products?: string;
  image?: string;
  image_url?: string;
  public_slug?: string;
  verification_url?: string;
  verifiable_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DashboardStats {
  companies_count: number;
  products_count: number;
  leads_count: number;
  reviews_count: number;
  active_campaigns: number;
  monthly_revenue: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  avatar_url?: string | null;
  city?: string | null;
  state?: string | null;
  role: 'review' | 'company' | 'admin';
  company_id?: number | null;
  company?: { id: number; name?: string; logo_url?: string } | null;
  approved_by_admin?: boolean;
  status?: 'pending' | 'active' | 'rejected' | 'blocked';
  crm_access?: boolean;
  sales_capabilities?: string[];
  created_at: string;
  updated_at: string;
}

export interface ReviewerProfileResponse {
  profile?: {
    creator_enabled?: boolean;
    public_slug?: string | null;
    public_profile?: boolean;
    public_headline?: string;
    profession?: string;
    bio?: string;
    company_name?: string;
    public_bio?: string;
    public_banner_url?: string;
    whatsapp_url?: string;
    avatar_url?: string;
    linkedin_url?: string;
    instagram_url?: string;
    website_url?: string;
    [key: string]: any;
  } | null;
  completion?: { percent?: number };
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface State {
  id: number;
  name: string;
  abbreviation: string;
  created_at: string;
  updated_at: string;
}

export interface City {
  id: number;
  name: string;
  state_id: number;
  created_at: string;
  updated_at: string;
}

// =======================
// Axios Config
// =======================
const API_BASE_URL = getApiBaseUrl();

// Update the api configuration
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1s
const RATE_LIMIT_BLOCK_MS = 15_000;
const TIMEOUT = 60000; // Aumentado para 60s para evitar timeouts em conexÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Âµes lentas ou cold start
const AUTH_HINT_KEY = 'avalia.auth.session_hint';
const PUBLIC_GET_CACHE = new Map<string, { expiry: number; data: unknown }>();
const RATE_LIMIT_BLOCKED_UNTIL = new Map<string, number>();
const DEFAULT_PUBLIC_CACHE_TTL_MS = 5 * 60 * 1000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

type StructuredApiError = {
  code?: string;
  message?: string;
  requestId?: string;
};

const getStructuredApiError = (value: unknown): StructuredApiError => {
  if (!isRecord(value)) return {};

  const nested = isRecord(value.error) ? value.error : undefined;
  const messageCandidates = [
    nested?.message,
    value.message,
    typeof value.error === 'string' ? value.error : undefined,
    value.error_description,
  ];
  const message = messageCandidates.find(
    (candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0
  );
  const codeCandidate = nested?.code ?? value.code;
  const requestIdCandidate = nested?.request_id ?? value.request_id ?? value.requestId;

  return {
    code: typeof codeCandidate === 'string' ? codeCandidate : undefined,
    message,
    requestId: typeof requestIdCandidate === 'string' ? requestIdCandidate : undefined,
  };
};

export const getErrorStatus = (error: unknown): number | undefined => {
  const record = isRecord(error) ? error : undefined;
  const context = record && isRecord(record.context) ? record.context : undefined;
  const contextStatus = context?.status ?? record?.status;
  if (typeof contextStatus === 'number') return contextStatus;
  const message =
    error instanceof Error
      ? error.message
      : typeof record?.message === 'string'
        ? record.message
        : '';
  const matched = message.match(/\[(\d{3})\]/);
  return matched ? Number(matched[1]) : undefined;
};

function normalizeUnknownApiError(error: unknown, fallback: ApiErrorOptions): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) return toApiError(error, fallback);

  if (typeof error === 'string' && error.trim()) {
    return new ApiError(error, fallback);
  }

  if (isRecord(error)) {
    const response = isRecord(error.response) ? error.response : undefined;
    const responseData = response && isRecord(response.data) ? response.data : undefined;
    const structured = getStructuredApiError(responseData ?? error);
    const messageCandidates = [structured.message, response?.statusText];
    const message = messageCandidates.find(
      (candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0
    );
    const responseStatus = response?.status;
    const status =
      typeof error.status === 'number'
        ? error.status
        : typeof responseStatus === 'number'
          ? responseStatus
          : fallback.status;

    return new ApiError(message || 'Erro desconhecido na API', {
      ...fallback,
      status,
      code: structured.code,
      requestId: structured.requestId,
      details: responseData ?? fallback.details,
    });
  }

  return new ApiError('Erro desconhecido na API', fallback);
}

const getErrorContext = (error: unknown, fallback: Record<string, unknown>) => {
  if (isRecord(error) && isRecord(error.context)) return error.context;
  return fallback;
};

const shouldUsePublicCache = (method: string, url: string) => {
  if (method !== 'GET') return false;
  if (/\/(auth|users\/me|company_access|leads\/mine|reviews\/mine|companies\/mine)\b/i.test(url))
    return false;
  return /\/(states|categories|banners|products|companies)\b/i.test(url);
};

const getCachedPublicResponse = <T>(cacheKey: string): T | null => {
  const entry = PUBLIC_GET_CACHE.get(cacheKey);
  if (!entry) return null;
  if (entry.expiry <= Date.now()) {
    PUBLIC_GET_CACHE.delete(cacheKey);
    return null;
  }
  return entry.data as T;
};

const setCachedPublicResponse = <T>(cacheKey: string, data: T, ttlMs: number) => {
  PUBLIC_GET_CACHE.set(cacheKey, {
    expiry: Date.now() + ttlMs,
    data,
  });
};

const hasAuthCookieHint = () => {
  if (typeof document === 'undefined') return false;
  const cookie = document.cookie || '';
  return /(jwt_token|refresh_token|session|auth_token)=/i.test(cookie);
};

export const setAuthSessionHint = () => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_HINT_KEY, '1');
};

export const clearAuthSessionHint = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_HINT_KEY);
};

export const hasPossibleAuthSession = () => {
  if (typeof window === 'undefined') return true;
  if (
    window.location.pathname.startsWith('/auth/callback') &&
    window.location.search.includes('status=success')
  ) {
    return true;
  }
  return localStorage.getItem(AUTH_HINT_KEY) === '1' || hasAuthCookieHint();
};

let refreshInFlight: Promise<boolean> | null = null;
let refreshGeneration = 0;

export const invalidateAuthRefresh = () => {
  refreshGeneration += 1;
};

const expireAuthSession = () => {
  clearAuthSessionHint();
  clearRealtimeAuthToken();

  if (typeof window === 'undefined') return;

  window.dispatchEvent(new CustomEvent('avalia:auth-session-expired'));
  const pathname = window.location.pathname;
  const isAuthRoute = [
    '/login',
    '/register',
    '/signup',
    '/register-user',
    '/forgot-password',
    '/reset-password',
    '/auth',
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!isAuthRoute) {
    const returnTo = `${pathname}${window.location.search}`;
    window.location.replace(`/login?return_to=${encodeURIComponent(returnTo)}`);
  }
};

const attemptRefresh = async (): Promise<boolean> => {
  if (refreshInFlight) return refreshInFlight;

  const generationAtStart = refreshGeneration;
  refreshInFlight = (async () => {
    try {
      const url = buildApiUrl('/auth/refresh');
      const response = await fetch(url, {
        method: 'POST',
        headers: getApiRequestHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
      });

      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        const isDefinitiveAuthFailure = [400, 401, 403].includes(response.status);

        if (isDefinitiveAuthFailure) {
          console.warn(
            '[API] Refresh token is invalid or revoked. User must re-authenticate.',
            details
          );
          return false;
        }

        // Transient server/infrastructure errors should throw to prevent logout redirection
        throw new ApiError(`[API] Refresh failed with transient error: ${response.status}`, {
          status: response.status,
          code: details?.code,
          url,
          method: 'POST',
          details,
        });
      }

      if (typeof response.json === 'function') {
        await response.json().catch(() => ({}));
      }

      if (generationAtStart !== refreshGeneration) return false;

      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      // Network/outage errors (like TypeError: Failed to fetch) should be thrown as ApiError
      throw new ApiError('Erro de conexão ao atualizar sessão. Verifique sua internet.', {
        status: 0,
        url: buildApiUrl('/auth/refresh'),
        method: 'POST',
      });
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
};

export const refreshAuthSession = () => attemptRefresh();

export const api = {
  baseUrl: API_BASE_URL,

  request: async function <T>(config: any): Promise<{ data: T }> {
    let lastError: ApiError | undefined;
    const silentStatusCodes = Array.isArray(config?.silentStatusCodes)
      ? config.silentStatusCodes
      : [];
    const isRequestSilent = config?.silent === true;
    const requestTag = config?.tag ? ` ${config.tag}` : '';

    const configuredAttempts = config.retries ?? MAX_RETRIES;
    const maxAttempts = Math.max(1, configuredAttempts);
    const timeoutDuration = config.timeout ?? TIMEOUT;
    const requestMethod = (config.method || 'GET').toUpperCase();
    const rateLimitKey = `${requestMethod}:${config.url}`;
    const blockedUntil = RATE_LIMIT_BLOCKED_UNTIL.get(rateLimitKey) || 0;
    if (Date.now() < blockedUntil) {
      throw new ApiError('[429] Too many requests. Please try again later.', {
        status: 429,
        url: buildApiUrl(config.url),
        method: requestMethod,
      });
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let url = '';
      try {
        // Use buildApiUrl to ensure consistent and normalized URL construction
        url = buildApiUrl(config.url);

        // Handle query parameters
        if (config.params) {
          const searchParams = new URLSearchParams();
          Object.keys(config.params).forEach((key) => {
            if (config.params[key] !== null && config.params[key] !== undefined) {
              searchParams.append(key, config.params[key]);
            }
          });
          const queryString = searchParams.toString();
          if (queryString) {
            url += (url.includes('?') ? '&' : '?') + queryString;
          }
        }

        console.log(
          `[API] Request (Attempt ${attempt + 1}) ->`,
          requestMethod,
          url,
          config.params || ''
        );

        const cacheTtlMs = Number.isFinite(config.cacheTtlMs)
          ? Number(config.cacheTtlMs)
          : DEFAULT_PUBLIC_CACHE_TTL_MS;
        const usePublicCache = shouldUsePublicCache(requestMethod, url) && !config.noCache;
        const cacheKey = `${requestMethod}:${url}`;
        if (usePublicCache) {
          const cached = getCachedPublicResponse<T>(cacheKey);
          if (cached !== null) {
            return { data: cached };
          }
        }

        const isFormData = config.data instanceof FormData;
        const baseHeaders = getApiRequestHeaders(
          isFormData ? {} : { 'Content-Type': 'application/json' }
        );

        // Add timeout support using AbortController
        const controller = new AbortController();
        let isTimedOut = false;
        const timeoutId = setTimeout(() => {
          isTimedOut = true;
          const errorMessage = `[API] Request timed out after ${timeoutDuration}ms: ${config.method} ${url}`;
          if (!isRequestSilent) {
            console.warn(errorMessage);
          }
          controller.abort();
        }, timeoutDuration);

        try {
          const response = await fetch(url, {
            method: requestMethod,
            headers: {
              ...baseHeaders,
              ...config.headers,
            },
            body: config.data
              ? isFormData
                ? config.data
                : JSON.stringify(config.data)
              : undefined,
            ...(config.next ? { next: config.next } : {}),
            ...(config.cache ? { cache: config.cache } : {}),
            signal: controller.signal,
            credentials: 'include', // Add this line to send cookies
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            if (response.status === 429) {
              const retryAfterRaw = response.headers.get('retry-after');
              const retryAfterSeconds = retryAfterRaw ? Number(retryAfterRaw) : NaN;
              const retryAfterMs =
                Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                  ? retryAfterSeconds * 1000
                  : RATE_LIMIT_BLOCK_MS;
              RATE_LIMIT_BLOCKED_UNTIL.set(rateLimitKey, Date.now() + retryAfterMs);
            }
            const shouldTryRefresh =
              response.status === 401 &&
              !config._retry &&
              !String(config.url).includes('/auth/refresh') &&
              hasPossibleAuthSession() &&
              config.skipAuthRefresh !== true;

            if (shouldTryRefresh) {
              const refreshed = await attemptRefresh();
              if (refreshed) {
                return await api.request({ ...config, _retry: true });
              }
              expireAuthSession();
            }

            let details: any = null;
            try {
              details = await response.json();
            } catch {}

            const structured = getStructuredApiError(details);
            const message =
              structured.message ||
              (Array.isArray(details?.errors)
                ? details.errors
                    .filter((item: unknown): item is string => typeof item === 'string')
                    .join(', ')
                : undefined) ||
              response.statusText;
            const requestId =
              structured.requestId || response.headers.get('x-request-id') || undefined;
            const errorContext = {
              status: response.status,
              statusText: response.statusText,
              url,
              method: requestMethod,
              params: config.params,
              details,
              request_id: requestId,
            };
            const shouldSilence = isRequestSilent || silentStatusCodes.includes(response.status);
            if (!shouldSilence) {
              console.error(`[API] Request failed${requestTag}:`, errorContext);
            } else {
              console.info(`[API] Request failed (silenced)${requestTag}:`, {
                status: response.status,
                url,
                method: config.method,
              });
            }

            // Don't retry on most 4xx errors (client errors)
            // We also allow retrying 404 once in case of transient backend issues during deployments
            if (response.status >= 400 && response.status < 500 && response.status !== 404) {
              const err = new ApiError(`[${response.status}] ${message}`, {
                status: response.status,
                code: structured.code,
                requestId,
                url,
                method: requestMethod,
                details,
              });
              (err as any).context = errorContext;
              throw err;
            }

            const err = new ApiError(`[${response.status}] ${message}`, {
              status: response.status,
              code: structured.code,
              requestId,
              url,
              method: requestMethod,
              details,
            });
            (err as any).context = errorContext;
            throw err;
          }

          const data = await response.json();
          if (usePublicCache) {
            setCachedPublicResponse(cacheKey, data, cacheTtlMs);
          }
          return { data };
        } catch (fetchError: unknown) {
          clearTimeout(timeoutId);
          const isAbortError =
            isTimedOut ||
            controller.signal.aborted ||
            (fetchError instanceof Error &&
              (fetchError.name === 'AbortError' || fetchError.name === 'TimeoutError')) ||
            (isRecord(fetchError) &&
              (fetchError.name === 'AbortError' || fetchError.name === 'TimeoutError'));
          if (isAbortError) {
            throw new ApiError('Request timeout', {
              status: 0,
              url,
              method: requestMethod,
              isTimeout: true,
            });
          }
          throw fetchError;
        }
      } catch (error: unknown) {
        const normalizedError = normalizeUnknownApiError(error, {
          url,
          method: requestMethod,
        });
        lastError = normalizedError;

        // Retry apenas em erros genuinamente transitórios:
        //   - timeout / erro de rede (sem status HTTP)
        //   - 401: token expirado (tenta refresh antes de retentar)
        //   - 404: transient durante deploys
        //   - 503 (sobrecarga) / 504 (gateway timeout)
        // NÃO retenta 500: erro estrutural de servidor (ex: migration ausente, bug de código).
        const status = getErrorStatus(normalizedError);
        const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes(requestMethod);
        const isRetryableStatus =
          typeof status === 'number' &&
          (status === 401 || status === 404 || status === 503 || status === 504);
        const isNetworkFailure =
          /Network request failed|NetworkError|Failed to fetch|fetch resource/i.test(
            normalizedError.message
          );
        const isRetryable =
          normalizedError.message === 'Request timeout' ||
          isNetworkFailure ||
          (isIdempotent && isRetryableStatus);

        if (!isRetryable || attempt === maxAttempts - 1) {
          const errorStatus = getErrorStatus(normalizedError);
          const shouldSilence = isRequestSilent || silentStatusCodes.includes(errorStatus);
          if (errorStatus === 404) {
            console.warn(`[API] Resource not found (404) after ${attempt + 1} attempts: ${url}`);
          } else if (!shouldSilence) {
            console.error('[API] Final Error:', normalizedError);

            // Log to Sentry using centralized error handler
            logError(normalizedError, {
              action: 'api_request_failure',
              metadata: {
                url,
                method: requestMethod,
                attempt: attempt + 1,
                status: errorStatus,
                isTimeout: normalizedError.message === 'Request timeout',
                details: normalizedError.details,
              },
            });
          } else {
            console.info('[API] Final Error (silenced):', {
              status: errorStatus,
              url,
              method: requestMethod,
            });
          }
          throw normalizedError;
        }

        const delay = RETRY_DELAY * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        console.warn(
          `[API] Attempt ${attempt + 1} failed (${normalizedError.message}), retrying in ${delay}ms...`
        );
        await sleep(delay); // Exponential backoff
      }
    }

    if (lastError) {
      throw lastError;
    }

    throw new ApiError('API request failed before an attempt was completed', {
      url: buildApiUrl(config.url),
      method: requestMethod,
    });
  },
};

// Removed axios interceptor code that was causing errors

// =======================
// Generic fetch wrapper
// =======================
export async function fetchApi<T = any>(endpoint: string, options: any = {}): Promise<T> {
  const url = buildApiUrl(endpoint);
  const silentStatusCodes = Array.isArray(options?.silentStatusCodes)
    ? options.silentStatusCodes
    : [];
  const isSilent = options?.silent === true;

  try {
    const response = await api.request<T>({
      url: endpoint,
      method: options.method || 'GET',
      data: options.body
        ? options.body instanceof FormData
          ? options.body
          : typeof options.body === 'string'
            ? JSON.parse(options.body)
            : options.body
        : undefined,
      headers: { ...options.headers },
      params: options.params,
      next: options.next,
      cache: options.cache,
      cacheTtlMs: options.cacheTtlMs,
      noCache: options.noCache,
      silent: options.silent,
      silentStatusCodes: options.silentStatusCodes,
      tag: options.tag,
      retries: options.retries,
      timeout: options.timeout,
      skipAuthRefresh: options.skipAuthRefresh,
      signal: options.signal,
    });
    return response.data;
  } catch (error: unknown) {
    const normalizedError = normalizeUnknownApiError(error, {
      url,
      method: options.method || 'GET',
      details: { params: options.params },
    });
    const status = getErrorStatus(normalizedError);
    if (options?.fallbackOnStatus && status !== undefined) {
      const fallbackForStatus = options.fallbackOnStatus[status];
      if (fallbackForStatus !== undefined) {
        console.warn(`[API] Using fallback for ${url} due to status ${status}`);
        return fallbackForStatus;
      }
    }

    // If a fallback is provided, return it instead of throwing
    if (options.fallback !== undefined) {
      console.warn(`[API] Using fallback for ${url} due to error:`, normalizedError.message);
      return options.fallback;
    }

    // Log the error with full context
    const errorContext = getErrorContext(normalizedError, {
      url,
      method: options.method || 'GET',
      params: options.params,
    });

    const shouldSilence = isSilent || silentStatusCodes.includes(status);
    if (!shouldSilence) {
      console.error(`[API] fetchApi Error for ${url}:`, {
        message: normalizedError.message,
        context: errorContext,
        stack: normalizedError.stack,
      });
    } else {
      console.info(`[API] fetchApi Error (silenced) for ${url}:`, {
        status,
        context: errorContext,
      });
    }

    // Keep the established, actionable 404 message while still handling only
    // the normalized Error instance from this point onward.
    if (status === 404) {
      normalizedError.message = `[404] O recurso solicitado não foi encontrado (${url}). Verifique o endereço e tente novamente.`;
    }

    if (normalizedError instanceof ApiError) {
      if (!(normalizedError as ApiError & { context?: unknown }).context) {
        (normalizedError as ApiError & { context: unknown }).context = errorContext;
      }
      throw normalizedError;
    }

    if (!(normalizedError as ApiError & { context?: unknown }).context) {
      (normalizedError as ApiError & { context: unknown }).context = errorContext;
    }
    throw normalizedError;
  }
}

// =======================
// API Endpoints
// =======================

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    try {
      return await fetchApi('/dashboard/stats');
    } catch (error) {
      console.warn('[dashboardApi.getStats] Falling back to company stats due to error:', error);
      return await fetchApi('/company_dashboard/stats');
    }
  },
  getSocialProofReviews: (params?: { company_id?: number | string }) =>
    fetchApi('/company_dashboard/social_proof_reviews', { params }),
  getSocialProofReview: (id: number | string, companyId?: number | string) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}`, {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  createReviewReply: (id: number | string, body: string, companyId?: number | string) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}/reply`, {
      method: 'POST',
      params: companyId ? { company_id: companyId } : undefined,
      body: JSON.stringify({ body }),
    }),
  updateReviewReply: (id: number | string, body: string, companyId?: number | string) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}/reply`, {
      method: 'PATCH',
      params: companyId ? { company_id: companyId } : undefined,
      body: JSON.stringify({ body }),
    }),
  deleteReviewReply: (id: number | string, companyId?: number | string) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}/reply`, {
      method: 'DELETE',
      params: companyId ? { company_id: companyId } : undefined,
    }),
  updateReviewModeration: (
    id: number | string,
    status: string,
    notes?: string,
    companyId?: number | string
  ) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}/moderation`, {
      method: 'PATCH',
      params: companyId ? { company_id: companyId } : undefined,
      body: JSON.stringify({ status, notes }),
    }),
  updateReviewVerification: (
    id: number | string,
    status: string,
    notes?: string,
    companyId?: number | string
  ) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}/verification`, {
      method: 'PATCH',
      params: companyId ? { company_id: companyId } : undefined,
      body: JSON.stringify({ status, notes }),
    }),
  updateSocialProofReview: (
    id: number | string,
    review: { featured?: boolean; display_order?: number },
    companyId?: number | string
  ) =>
    fetchApi(`/company_dashboard/social_proof_reviews/${id}`, {
      method: 'PATCH',
      params: companyId ? { company_id: companyId } : undefined,
      body: JSON.stringify({ review }),
    }),
  getSocialProofStats: (params?: { company_id?: number | string }) =>
    fetchApi('/company_dashboard/social_proof_stats', { params }),
};

export const reviewDashboardApi = {
  getSummary: () => fetchApi('/review_dashboard/summary', { timeout: 8000, retries: 0 }),
  getDashboard: () => fetchApi<import('@/types/reviewer').ReviewerDashboard>('/reviewer/dashboard'),
};

export interface CompanyAnalyticsOverview {
  views_30d: number | null;
  views?: number | null;
  views_trend?: number | null;
  unique_views_30d: number | null;
  unique_views?: number | null;
  returning_views_30d: number | null;
  returning_views?: number | null;
  cta_clicks_30d?: number | null;
  cta_clicks?: number | null;
  cta_clicks_trend?: number | null;
  whatsapp_clicks_30d?: number | null;
  whatsapp_clicks?: number | null;
  email_clicks_30d?: number | null;
  email_clicks?: number | null;
  phone_clicks_30d?: number | null;
  phone_clicks?: number | null;
  website_clicks_30d?: number | null;
  website_clicks?: number | null;
  quote_clicks_30d?: number | null;
  quote_clicks?: number | null;
  leads_30d?: number | null;
  leads?: number | null;
  conversion_rate?: number | null;
  cta_breakdown?: {
    whatsapp: number;
    email: number;
    phone: number;
    website: number;
    quote: number;
    other: number;
    total: number;
  } | null;
  data_source: string;
  metrics?: { views: number | null; cta_clicks: number | null; leads: number | null };
  rates?: {
    ctr: number | null;
    profile_to_lead_conversion: number | null;
    cta_to_lead_rate: number | null;
  };
  data_status?: 'ready' | 'empty' | 'processing' | 'unavailable' | 'locked' | 'stale' | 'error';
  range?: AnalyticsDateRange;
  /** Timestamp da última consolidação disponível no pipeline de analytics. */
  last_aggregated_at?: string | null;
  data_freshness_seconds?: number | null;
  is_premium_analytics?: boolean;
  engagement_status?: 'ready' | 'unavailable' | 'stale' | 'not_configured';
  engagement?: {
    avg_time_on_page_seconds?: number | null;
    bounce_rate_percent?: number | null;
    pages_per_session?: number | null;
    engagement_rate_percent?: number | null;
    source: string;
    last_synced_at?: string | null;
  } | null;
  traffic_sources?: {
    source: string;
    visits: number;
    percentage: number;
  }[];
  freshness?: {
    last_updated_at: string;
  };
}

export type AnalyticsPreset = '7d' | '30d' | '90d' | 'custom';

export interface AnalyticsDateRange {
  from: string;
  to: string;
  preset?: AnalyticsPreset;
  timezone?: string;
  label?: string;
}

export interface AnalyticsQueryParams {
  days?: number;
  from?: string;
  to?: string;
  preset?: AnalyticsPreset;
  timezone?: string;
}

export interface CompanyAnalyticsTimeseries {
  data: Array<{
    date: string;
    views: number;
    clicks: number;
    whatsapp: number;
    email: number;
    phone: number;
    website: number;
    quote: number;
    leads: number;
    ctr?: number | null;
    profile_to_lead_conversion?: number | null;
    cta_to_lead_rate?: number | null;
  }>;
  data_source: string;
  data_status?: 'ready' | 'empty' | 'processing' | 'unavailable' | 'locked' | 'stale' | 'error';
  range?: AnalyticsDateRange;
  is_premium_analytics?: boolean;
  last_aggregated_at?: string | null;
  data_freshness_seconds?: number | null;
}

export interface TopCampaign {
  id: string;
  utm_campaign: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  total_visits: number;
  total_cta_clicks: number;
  total_leads: number;
  conversion_rate: number | null;
  ctr?: number | null;
  profile_to_lead_conversion?: number | null;
  cta_to_lead_rate?: number | null;
  last_seen_at: string | null;
}

export interface TopCampaignsResponse {
  campaigns: TopCampaign[];
  data_source: string;
  data_status?: 'ready' | 'empty' | 'processing' | 'unavailable' | 'locked' | 'stale' | 'error';
  range?: AnalyticsDateRange;
  is_premium_analytics?: boolean;
}

export type AttributionModel = 'first_touch' | 'last_touch';

export interface AttributionSummary {
  visits: number;
  cta_clicks: number;
  leads: number;
  attributed_visits: number;
  direct_visits: number;
  unknown_visits: number;
  attribution_coverage_pct: number | null;
  conversion_rate: number | null;
  ctr: number | null;
  profile_to_lead_conversion: number | null;
  cta_to_lead_rate: number | null;
}
export interface AttributionChannelRow {
  channel_group: string;
  source: string;
  medium: string;
  visits: number;
  cta_clicks: number;
  leads: number;
  conversion_rate: number | null;
  ctr: number | null;
  profile_to_lead_conversion: number | null;
  cta_to_lead_rate: number | null;
  cta_breakdown: Record<string, number>;
}
export interface AttributionCampaignRow {
  source: string;
  medium: string;
  campaign: string;
  visits: number;
  cta_clicks: number;
  leads: number;
  conversion_rate: number | null;
  ctr: number | null;
  profile_to_lead_conversion: number | null;
  cta_to_lead_rate: number | null;
}
export interface AttributionCtaMatrixRow {
  channel_group: string;
  source: string;
  visits: number;
  whatsapp: number;
  email: number;
  phone: number;
  website: number;
  quote: number;
  other: number;
  total_clicks: number;
  leads: number;
  conversion_rate: number | null;
  ctr: number | null;
  profile_to_lead_conversion: number | null;
  cta_to_lead_rate: number | null;
}
export interface AttributionLandingPageRow {
  landing_path: string | null;
  visits: number;
  cta_clicks: number;
  leads: number;
  conversion_rate: number | null;
  ctr: number | null;
  profile_to_lead_conversion: number | null;
  cta_to_lead_rate: number | null;
}
export interface AttributionResponse {
  attribution_model: AttributionModel;
  summary: AttributionSummary | null;
  channels: AttributionChannelRow[];
  campaigns: AttributionCampaignRow[];
  cta_matrix: AttributionCtaMatrixRow[];
  landing_pages: AttributionLandingPageRow[];
  data_source: string;
  data_status?: 'ready' | 'empty' | 'processing' | 'unavailable' | 'locked' | 'stale' | 'error';
  range?: AnalyticsDateRange;
  data_freshness_seconds?: number | null;
  last_aggregated_at?: string | null;
}

export type TrackingHealthStatus =
  | 'healthy'
  | 'attention'
  | 'unavailable'
  | 'not_configured'
  | 'processing'
  | 'error';

export interface TrackingHealthItem {
  key: string;
  label: string;
  status: TrackingHealthStatus;
  observed: number;
  last_observed_at?: string | null;
  detail: string;
}

export interface TrackingHealth {
  status: TrackingHealthStatus;
  healthy: number | null;
  total: number | null;
  items: TrackingHealthItem[];
}

export interface TrackingWorkspaceResponse {
  version: string;
  status: 'ready' | 'empty' | 'unavailable' | 'processing' | 'error';
  data_source: string;
  range?: AnalyticsDateRange;
  summary: AttributionSummary | null;
  channels: AttributionChannelRow[];
  campaigns: AttributionCampaignRow[];
  cta_matrix: AttributionCtaMatrixRow[];
  landing_pages: AttributionLandingPageRow[];
  health: TrackingHealth;
  diagnostics: {
    checked_at?: string;
    event_count?: number;
    unknown_event_count?: number;
    identity_coverage_pct?: number | null;
    utm_coverage_pct?: number | null;
    click_id_count?: number;
    surface_count?: number;
    placement_count?: number;
    components: TrackingHealthItem[];
  };
  capabilities: {
    core: boolean;
    advanced: boolean;
    saved_links: boolean;
    export: boolean;
    conversion_tracking: 'configured' | 'not_configured' | 'unavailable';
  };
  policy: {
    inbound_source: 'configurable';
    outbound_source: string;
    ads_source: string;
    internal_identity: string;
  };
  data_status?: 'ready' | 'empty' | 'unavailable' | 'processing' | 'error';
  is_premium_analytics?: boolean;
  attribution_model?: AttributionModel;
  error?: { code: string; request_id?: string };
}

// Track Your Prospects Types
export type ProspectsWorkspaceStatus =
  | 'ready'
  | 'empty'
  | 'configured_no_evidence'
  | 'active_no_attributed_traffic'
  | 'not_configured'
  | 'inactive'
  | 'unavailable'
  | 'error';

export interface ProspectRecord {
  id: string;
  clicked_at: string;
  source_context: string;
  source_label: string;
  destination_type: string;
  target_url: string;
  evidence_status: 'click_only' | 'landing_verified' | 'form_event_observed' | 'lead_confirmed';
  session_id?: string | null;
  landing_verified_at?: string | null;
  referrer_host?: string | null;
  duration_seconds?: number | null;
  events_count: number;
  sessions_count?: number;
  account_name: string;
  country: string | null;
}

export interface ProspectJourneyStep {
  step: string;
  label: string;
  occurred_at: string;
  source_context?: string;
  destination_type?: string;
  target_url?: string;
  landing_path?: string;
  referrer_host?: string;
  consent_state?: string;
  traffic_class?: string;
  path?: string;
  properties?: Record<string, unknown>;
  evidence_type: string;
}

export interface ProspectJourneyResponse {
  click_id: string;
  company_id: number;
  timeline: ProspectJourneyStep[];
  summary: {
    source_context: string;
    target_url: string;
    total_steps: number;
    session_ids?: string[];
    account_name: string;
  };
}

export interface ProspectsWorkspaceResponse {
  status: ProspectsWorkspaceStatus;
  range: { from: string; to: string };
  summary: {
    clicks: number;
    verified_landings: number;
    form_submissions: number;
    confirmed_conversions: number;
    landing_rate: number | null;
    conversion_rate: number | null;
    form_observation_rate: number | null;
    trends: {
      clicks_change_pct: number | null;
      landings_change_pct: number | null;
      conversions_change_pct: number | null;
      form_submissions_change_pct: number | null;
    };
  };
  timeseries: Array<{
    date: string;
    clicks: number;
    verified_landings: number;
    conversions: number;
    form_submissions: number;
  }>;
  source_breakdown: Array<{
    source: string;
    label: string;
    clicks: number;
    verified_landings: number;
    conversions: number;
    percentage: number;
  }>;
  records: ProspectRecord[];
  pagination: {
    current_page: number;
    per_page: number;
    total_count: number;
    total_pages: number;
  };
  tag_info: {
    configured: boolean;
    active?: boolean;
    public_key?: string;
    allowed_origins?: string[];
    snippet_url?: string;
    last_seen_at?: string | null;
    status:
      | 'healthy'
      | 'possibly_inactive'
      | 'configured_no_evidence'
      | 'inactive'
      | 'not_configured';
    settings?: Record<string, unknown>;
  };
  integrations: {
    ga4: {
      status: 'connected' | 'not_configured';
      measurement_id?: string;
      updated_at?: string;
    };
    custom_ids: {
      allowed_keys: string[];
      enabled: boolean;
    };
  };
}

// Trust Health Types
export interface TrustHealth {
  trust_score: number;
  health_status: 'critical' | 'poor' | 'fair' | 'good' | 'excellent';
  score_trend: 'up' | 'stable' | 'stale' | 'new';
  components: {
    base: number;
    verification: number;
    rating: number;
    reviews: number;
    engagement: number;
    leads: number;
    penalty: number;
  };
  computed_at?: string;
  verified: boolean;
  last_recalculated_at?: string;
  recommendations: Array<{
    type: string;
    message: string;
    impact: number;
    action_url: string;
  }>;
}

// Intent Summary Types
export interface LeadDossie {
  technical_profile: {
    monthly_kwh?: number | null;
    bill_value?: number | null;
    system_size?: string | null;
    decision_timeline?: string | null;
    estimated_budget?: string | null;
    project_profile?: string | null;
    product_vertical?: string | null;
  };
  marketing_data: {
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    landing_path?: string | null;
    referrer?: string | null;
  };
  top_signals?: Array<{
    signal_type: string;
    signal_category: string;
    intent_weight: number;
    page_path?: string;
    tracked_at: string;
  }>;
}

export interface IntentSummary {
  total_signals: number;
  avg_confidence: number;
  intent_distribution: {
    cold: number;
    warm: number;
    hot: number;
    boiling: number;
    immediate: number;
    declared: number;
  };
  top_leads: Array<{
    id: string | number;
    lead_id?: number;
    anonymous_id?: string;
    total_score: number;
    intent_level: string;
    recommended_action: string;
    sla_window: string;
    last_interaction_at?: string;
    signals_count: number;
    name?: string;
    email?: string;
    phone?: string;
    city?: string | null;
    state?: string | null;
    message?: string | null;
    product_vertical?: string | null;
    dossie?: LeadDossie;
    technical_profile?: LeadDossie['technical_profile'];
    marketing_data?: LeadDossie['marketing_data'];
  }>;
  last_updated?: string;
}

// Certification Progress Types
export interface CertificationProgress {
  earned_badges: Array<{
    id: number;
    name: string;
    description: string;
    icon_url?: string;
    earned_at?: string;
    verified: boolean;
  }>;
  available_badges: Array<{
    id: number;
    name: string;
    description: string;
    requirements?: string;
    category?: string;
  }>;
  total_badges: number;
  earned_count: number;
  pending_verifications: number;
  verification_progress: number;
}

// Ranking Data Types
export type PositioningQuadrant = 'reference' | 'specialist' | 'expansion' | 'developing';

export interface PositioningScope {
  type: 'global' | 'category' | 'state' | 'city' | 'sector';
  category_id: number | null;
  state: string | null;
  city: string | null;
  sector: string | null;
}

export interface PositioningPoint {
  id: number;
  name: string;
  logo_url?: string;
  rating: number;
  x_score?: number;
  y_score?: number;
  completeness_of_vision: number;
  ability_to_execute: number;
  x_breakdown?: Record<string, number>;
  y_breakdown?: Record<string, number>;
  quadrant?: PositioningQuadrant | null;
  quadrant_label?: string | null;
  is_current_company: boolean;
  ranking_position?: number | null;
  ranking_score?: number | null;
  score_distance?: number | null;
  criterion_score?: number | null;
  criteria_breakdown?: Record<string, number>;
}

export interface PositioningThresholds {
  method: 'median';
  population_size: number;
  x_threshold: number | null;
  y_threshold: number | null;
  distinct_x: number;
  distinct_y: number;
}

export interface PositioningData {
  status: 'ready' | 'insufficient_sample' | 'empty' | 'processing' | 'stale' | 'locked' | 'error';
  preview: boolean;
  points: PositioningPoint[];
  methodology?: { version: string; threshold_method: 'median' };
  requested_scope?: PositioningScope;
  resolved_scope?: PositioningScope;
  fallback?: { active: boolean; reason?: string | null };
  population?: { eligible: number; displayed: number; minimum_required: number };
  distribution?: { distinct_x: number; distinct_y: number };
  thresholds?: PositioningThresholds;
  axes?: Record<string, { key: string; label: string }>;
  meta?: Record<string, unknown>;
}
export interface RankingData {
  status?: 'ready' | 'preview' | 'empty' | 'processing' | 'stale' | 'locked' | 'error';
  mode?: 'canonical' | 'preview';
  error?: { code: string; message?: string; request_id?: string } | null;
  request_id?: string | null;
  official_scope?: { type: 'global' | 'category'; category_id: number | null };
  comparison_scope?: {
    active: boolean;
    state: string | null;
    city: string | null;
    sector: string | null;
    category_id: number | null;
    criterion_slug: string | null;
  };
  ranking?: RankingMetric;
  official_ranking?: RankingMetric;
  benchmarks?: {
    status: 'ready' | 'insufficient_sample' | 'empty';
    population: number;
    minimum_population?: number;
    median_score: number | null;
    p75_score: number | null;
    p90_score: number | null;
    quantile_collision?: boolean;
    collision_message?: string | null;
    distribution?: {
      min_score: number;
      max_score: number;
      mean_score: number;
      standard_deviation: number;
      distinct_score_count: number;
    } | null;
  };
  quality?: { flags: string[]; computed_at?: string | null; data_through?: string | null };
  leaders?: RankingData['magic_quadrant_points'];
  neighbors?: RankingData['magic_quadrant_points'];
  insights?: {
    strengths: RankingInsight[];
    opportunities: RankingInsight[];
    next_best_action?: RankingInsight | null;
  };
  readiness?: {
    total_steps: number;
    completed_steps: number;
    completion_percentage: number;
    is_eligible: boolean;
    next_action?: {
      step_id: string;
      title: string;
      description?: string;
      action_url?: string;
    } | null;
    items: Array<{
      id: string;
      title: string;
      description?: string;
      status: 'completed' | 'pending';
      action_url?: string;
    }>;
  };
  score_drivers?: {
    status: 'ready' | 'unavailable';
    source: 'official_snapshot' | 'current_ranking_score' | null;
    score: number | null;
    items: Array<{
      code: string;
      label: string;
      value: number;
      raw_value?: number;
      bounded?: boolean;
      max?: number | null;
      unit?: string;
    }>;
  };
  gaps?: Array<{
    code: string;
    title: string;
    description: string;
    evidence: Record<string, number | string | null>;
  }>;
  changes?: {
    status: 'ready' | 'insufficient_history';
    from: string | null;
    to: string | null;
    changes: Record<string, number>;
  };
  rank_position: number | null;
  ranking_score: number | null;
  scope?:
    | { type: 'global' | 'category'; id?: string | number | null }
    | 'global'
    | 'category'
    | null;
  definition?: RankingData['transparency'];
  breakdown?: Record<string, unknown>;
  history?: {
    status: 'ready' | 'forming' | 'empty' | 'processing' | 'stale' | 'locked' | 'error';
    scope?: 'official';
    items: RankingData['historical_data'];
    sample_size?: number;
    minimum_snapshots?: number;
    first_snapshot_date?: string | null;
    trend_30d?: {
      from: string;
      to: string;
      position_change: number;
      percentile_change: number;
      score_change: number;
    } | null;
  };
  quadrant?: PositioningData;
  magic_quadrant_points: PositioningPoint[];
  /* Campo legado mantido para compatibilidade de rollout. */
  magic_quadrant_points_legacy?: Array<{
    id: number;
    name: string;
    logo_url?: string;
    rating: number;
    completeness_of_vision: number;
    ability_to_execute: number;
    is_current_company: boolean;
    ranking_position?: number | null;
    ranking_score?: number | null;
    score_distance?: number | null;
    criterion_score?: number | null;
    criteria_breakdown?: Record<string, number>;
  }>;
  quadrant_meta?: {
    category_id?: string | number;
    criterion_slug?: string;
    criterion_title?: string;
    x_axis_label?: string;
    y_axis_label?: string;
    x_axis_definition?: string;
    y_axis_definition?: string;
    methodology?: string;
    mode?: 'default' | 'reviews';
  };
  category_rankings?: Array<{
    category_id: number;
    category_name: string;
    position: number | null;
    total: number | null;
    percentile: number | null;
    criterion_slug?: string;
    criterion_title?: string;
  }>;
  historical_data?: Array<{
    week: string;
    position: number | null;
    score: number | null;
    percentile: number | null;
  }>;
  transparency?: {
    definition_version: string;
    purpose: 'organic_performance' | 'criterion_quadrant_preview';
    sponsored_included: boolean;
    score_definition?: string;
    tie_breaker?: string;
    scope?: 'global' | 'category';
    computed_at?: string | null;
    data_through?: string | null;
    quality_flags: string[];
    trust_score_definition_version?: string;
    breakdown?: Record<string, unknown>;
    is_ad_hoc_preview?: boolean;
    eligibility_definition?: string;
  };
}

export interface RankingMetric {
  status?:
    | 'ready'
    | 'empty'
    | 'processing'
    | 'stale'
    | 'locked'
    | 'error'
    | 'preview'
    | 'not_applicable';
  position: number | null;
  population: number | null;
  population_label?: 'eligible_companies';
  score: number | null;
  percentile: number | null;
}

export interface RankingInsight {
  code: string;
  title?: string;
  description?: string;
  message?: string;
  metric: string | { key: string; value: number | string; benchmark?: number };
  evidence?: Record<string, number | string | null>;
  action_url?: string;
}

export interface RankingFilterOptions {
  status?: 'ready' | 'locked';
  error?: { code: string; request_id?: string } | null;
  categories: Array<{ id: number; name: string }>;
  states: string[];
  sectors: string[];
  cities: string[];
  selected_state: string | null;
}

export interface DashboardCompanyLead {
  id: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  message?: string | null;
  project_type?: string | null;
  request_type: 'quote' | 'contact';
  product_vertical?: string | null;
  source?: string | null;
  city?: string | null;
  state?: string | null;
  location?: string | null;
  created_at: string;
}

export interface DashboardLeadPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  next_page?: number | null;
  prev_page?: number | null;
}

export interface DashboardLeadsQuery {
  page?: number;
  per_page?: number;
  from_date?: string;
  to_date?: string;
  request_type?: 'quote' | 'contact';
  email?: string;
}

export const companyDashboardApi = {
  getLeads: (companyId?: string | number, filters: DashboardLeadsQuery = {}) =>
    fetchApi<{ data: DashboardCompanyLead[]; meta: { pagination: DashboardLeadPagination } }>(
      '/dashboard/leads',
      {
        params: { company_id: companyId, ...filters },
      }
    ),
  getAnalyticsOverview: (companyId?: string | number, query: AnalyticsQueryParams = {}) =>
    fetchApi<CompanyAnalyticsOverview>('/company_dashboard/analytics/overview', {
      params: { company_id: companyId, ...query },
    }),
  getAnalyticsTimeseries: (
    companyId?: string | number,
    query: AnalyticsQueryParams | number = 90
  ) =>
    fetchApi<CompanyAnalyticsTimeseries>('/company_dashboard/analytics/timeseries', {
      params: {
        company_id: companyId,
        ...(typeof query === 'number' ? { days: query } : query),
      },
    }),
  getAnalyticsTopCampaigns: (
    companyId?: string | number,
    query: AnalyticsQueryParams & { limit?: number } = {}
  ) =>
    fetchApi<TopCampaignsResponse>('/company_dashboard/analytics/top_campaigns', {
      params: { company_id: companyId, ...query },
    }),
  getAnalyticsAttribution: (
    companyId?: string | number,
    query: AnalyticsQueryParams & { attribution_model?: AttributionModel; limit?: number } = {}
  ) =>
    fetchApi<AttributionResponse>('/company_dashboard/analytics/attribution', {
      params: { company_id: companyId, ...query },
    }),
  getTrackingWorkspace: (
    companyId?: string | number,
    query: AnalyticsQueryParams & { attribution_model?: AttributionModel } = {}
  ) =>
    fetchApi<TrackingWorkspaceResponse>('/company_dashboard/analytics/tracking_workspace', {
      params: { company_id: companyId, ...query },
    }),
  getProspectsWorkspace: (
    companyId?: string | number,
    query: {
      from?: string;
      to?: string;
      preset?: '7d' | '30d' | '90d' | '180d' | '365d';
      page?: number;
      per_page?: number;
      search?: string;
      evidence_status?: string;
    } = {}
  ) =>
    fetchApi<ProspectsWorkspaceResponse>('/company_dashboard/analytics/prospects', {
      params: { company_id: companyId, ...query },
    }),
  getProspectJourney: (companyId: string | number, clickId: string) =>
    fetchApi<ProspectJourneyResponse>(`/company_dashboard/analytics/prospects/journey/${clickId}`, {
      params: { company_id: companyId },
    }),
  updateProspectsSettings: (
    companyId: string | number,
    payload: {
      allowed_origins?: string[];
      active?: boolean;
      settings?: {
        ga4?: { measurement_id?: string };
        custom_ids?: { enabled?: boolean };
      };
    }
  ) =>
    fetchApi<{ status: string; tag_info: ProspectsWorkspaceResponse['tag_info'] }>(
      '/company_dashboard/analytics/prospects/settings',
      {
        method: 'PATCH',
        params: { company_id: companyId },
        body: payload,
      }
    ),

  // Trust & Certification endpoints (TaaS)
  getTrustHealth: (companyId?: string | number) =>
    fetchApi<TrustHealth>('/company_dashboard/trust_health', {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  getIntentSummary: (companyId?: string | number) =>
    fetchApi<IntentSummary>('/company_dashboard/intent_summary', {
      params: companyId ? { company_id: companyId } : undefined,
      silentStatusCodes: [403],
    }),
  getCertificationProgress: (companyId?: string | number) =>
    fetchApi<CertificationProgress>('/company_dashboard/certification_progress', {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  getRanking: (
    companyId?: string | number,
    categoryId?: string | number,
    criterionSlug?: string,
    state?: string,
    city?: string,
    sector?: string,
    quadrantMode?: 'default' | 'reviews',
    historyDays: number = 90,
    positioningVersion: string = 'positioning-v2'
  ) =>
    fetchApi<unknown>('/company_dashboard/analytics/ranking', {
      params: {
        company_id: companyId,
        category_id: categoryId,
        criterion_slug: criterionSlug,
        state: state,
        city: city,
        sector: sector,
        quadrant_mode: quadrantMode,
        history_days: historyDays,
        positioning_version: positioningVersion,
      },
    }).then(parseRankingData),
  getRankingFilterOptions: (companyId?: string | number, state?: string) =>
    fetchApi<RankingFilterOptions>('/company_dashboard/analytics/ranking/filter_options', {
      params: { company_id: companyId, state: state },
    }),
};

/**
 * Public comparison snapshots are sourced directly from the Rails
 * entitlement and Company#comparison_profile policies.
 */
export interface CompanyComparisonSnapshotsResponse {
  schema_version: number;
  refreshed_at: string;
  companies: Company[];
  missing_ids: number[];
}

export const companiesApi = {
  getComparisonSnapshots: async (ids: number[]): Promise<CompanyComparisonSnapshotsResponse> => {
    const unique = Array.from(new Set(ids));
    if (!unique.length || unique.length > 3 ||
        unique.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
      throw new Error('Selecione entre 1 e 3 IDs válidos para comparar.');
    }
    return fetchApi<CompanyComparisonSnapshotsResponse>('/companies/compare', {
      params: { ids: unique.join(',') },
      noCache: true,
      retries: 0,
      timeout: 10000,
    });
  },

  getAll: async (
    params: {
      status?: string;
      featured?: boolean;
      limit?: number;
      include?: string;
      mine?: boolean;
      q?: string;
    } = {}
  ): Promise<Company[]> => {
    try {
      const response = await fetchApi<any>('/companies', { params });
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.companies)) {
        return response.companies;
      }
      return [];
    } catch (error) {
      console.error('Error fetching companies:', error);
      return [];
    }
  },
  searchForSelection: async (params: {
    q: string;
    limit?: number;
  }): Promise<CompanySelectionApiResponse[]> => {
    const response = await fetchApi<
      CompanySelectionApiResponse[] | { companies: CompanySelectionApiResponse[] }
    >('/companies', { params });

    if (Array.isArray(response)) {
      return response;
    }

    if (response && Array.isArray(response.companies)) {
      return response.companies;
    }

    return [];
  },
  mine: async (params?: any): Promise<Company[]> => {
    try {
      // Try /companies/mine first (RESTful)
      const response = await fetchApi<any>('/companies/mine', { params });
      if (Array.isArray(response)) return response;
      if (response?.data && Array.isArray(response.data)) return response.data;

      // Fallback to /users/me_companies if needed
      const altResponse = await fetchApi<any>('/users/me_companies', { params });
      return altResponse?.companies || altResponse || [];
    } catch (error) {
      console.error('Error fetching mine companies:', error);
      throw error;
    }
  },
  getById: async (id: number | string, options?: { signal?: AbortSignal }): Promise<Company | null> => {
    const slugCandidate = typeof id === 'string' && !/^\d+$/.test(id);
    try {
      const response = await fetchApi<{ company: Company }>(`/companies/${encodeURIComponent(id)}`, {
        signal: options?.signal,
      });
      if (response?.company) return response.company;
      return (response as any)?.id ? (response as any) : null;
    } catch (error: any) {
      if (options?.signal?.aborted || error?.name === 'AbortError') throw error;
      if (slugCandidate) {
        try {
          const response = await fetchApi<{ company: Company }>(
            `/companies/by_slug/${encodeURIComponent(id)}`,
            { signal: options?.signal }
          );
          if (response?.company) return response.company;
          return (response as any)?.id ? (response as any) : null;
        } catch (slugError: any) {
          if (options?.signal?.aborted || slugError?.name === 'AbortError') throw slugError;
          console.error(`Error fetching company with slug ${id}:`, slugError);
        }
      }
      console.error(`Error fetching company with ID ${id}:`, error);
      // Return null on error to prevent breaking the UI
      return null;
    }
  },

  getBySlug: async (slug: string): Promise<Company | null> => {
    try {
      const response = await fetchApi<{ company: Company }>(
        `/companies/by_slug/${encodeURIComponent(slug)}`
      );
      if (response?.company) return response.company;
      return (response as any)?.id ? (response as any) : null;
    } catch (error) {
      console.error(`Error fetching company with slug ${slug}:`, error);
      return null;
    }
  },
  getFeatureAccess: (
    id: number | string,
    noCache = false,
    options?: { signal?: AbortSignal }
  ): Promise<CompanyFeatureAccessResponse> =>
    fetchApi<CompanyFeatureAccessResponse>(`/companies/${encodeURIComponent(id)}/feature_access`, {
      noCache,
      signal: options?.signal,
    }),
  getReviews: (id: number, params?: any) => {
    try {
      return fetchApi(`/companies/${id}/reviews`, { params });
    } catch (error) {
      console.error(`Error fetching reviews for company with ID ${id}:`, error);
      // Return empty array on error to prevent breaking the UI
      return Promise.resolve([]);
    }
  },
  getProducts: (id: number, params?: any) => {
    try {
      return fetchApi(`/companies/${id}/products`, { params });
    } catch (error) {
      console.error(`Error fetching products for company with ID ${id}:`, error);
      // Return empty array on error to prevent breaking the UI
      return Promise.resolve([]);
    }
  },
  create: (company: CreateCompanyPayload) => {
    try {
      return fetchApi('/companies', {
        method: 'POST',
        body: JSON.stringify({ company }),
      });
    } catch (error) {
      console.error('Error creating company:', error);
      throw error;
    }
  },
  update: (id: number, company: Partial<Company>) => {
    try {
      return fetchApi(`/companies/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ company }),
      });
    } catch (error) {
      console.error(`Error updating company with ID ${id}:`, error);
      throw error;
    }
  },
  delete: (id: number) => {
    try {
      return fetchApi(`/companies/${id}`, { method: 'DELETE' });
    } catch (error) {
      console.error(`Error deleting company with ID ${id}:`, error);
      throw error;
    }
  },
  search: (query: string, filters?: any) => {
    try {
      return fetchApi('/companies/search', {
        params: { q: query, ...filters },
      });
    } catch (error) {
      console.error('Error searching companies:', error);
      // Return empty array on error to prevent breaking the UI
      return Promise.resolve({ companies: [], meta: {} });
    }
  },
};

export const productsApi = {
  getAll: (params?: any) => fetchApi('/products', { params }),
  getById: (id: number) => fetchApi(`/products/${id}`),
  getReviews: (id: number, params?: any) => fetchApi(`/products/${id}/reviews`, { params }),
  create: (product: Partial<Product>) =>
    fetchApi('/products', {
      method: 'POST',
      body: JSON.stringify({ product }),
    }),
  update: (id: number, product: Partial<Product>) =>
    fetchApi(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ product }),
    }),
  delete: (id: number) => fetchApi(`/products/${id}`, { method: 'DELETE' }),
  search: (query: string, filters?: any) =>
    fetchApi('/products/search', {
      params: { q: query, ...filters },
    }),
};

export const categoriesApi = {
  getAll: (params: { include?: string } = {}) => fetchApi<Category[]>('/categories', { params }),
  getById: (id: number) => fetchApi<Category>(`/categories/${id}`),
  getBySlug: (slug: string) =>
    fetchApi<Category>(`/categories/by_slug/${encodeURIComponent(slug)}`),
  getCompanies: async (id: number, params?: any): Promise<Company[]> => {
    try {
      console.time(`[API] Fetch companies for category ${id}`);
      const response = await fetchApi<any>(`/categories/${id}/companies`, { params });
      console.timeEnd(`[API] Fetch companies for category ${id}`);
      if (Array.isArray(response)) {
        return response as Company[];
      }
      if (response && Array.isArray(response.companies)) {
        return response.companies as Company[];
      }
      return [];
    } catch (error) {
      console.error('Error fetching category companies:', error);
      return [];
    }
  },
  getCompaniesPaginated: async (
    id: number,
    params?: any
  ): Promise<{ companies: Company[]; meta: any | null }> => {
    try {
      const response = await fetchApi<any>(`/categories/${id}/companies`, { params });

      if (Array.isArray(response)) {
        return { companies: response as Company[], meta: null };
      }

      const companies: Company[] = Array.isArray(response?.companies) ? response.companies : [];

      // Some endpoints return { meta: { pagination: ... } }, others return meta directly.
      const meta = response?.meta?.pagination || response?.meta || null;
      return { companies, meta };
    } catch (error) {
      console.error('Error fetching category companies (paginated):', error);
      return { companies: [], meta: null };
    }
  },
  getBanners: async (id: number, params?: any): Promise<Banner[]> => {
    try {
      const response = await fetchApi<any>(`/categories/${id}/banners`, { params });
      if (Array.isArray(response)) {
        return response as Banner[];
      }
      if (response && Array.isArray(response.banners)) {
        return response.banners as Banner[];
      }
      return [];
    } catch (error) {
      console.error('Error fetching category banners:', error);
      return [];
    }
  },
  getTree: async (): Promise<Category[]> => {
    try {
      const response = await fetchApi<any>('/categories/tree');
      if (Array.isArray(response)) return response;
      if (response?.data && Array.isArray(response.data)) return response.data;
      if (response?.categories && Array.isArray(response.categories)) return response.categories;
      return [];
    } catch (error) {
      console.error('Error fetching category tree:', error);
      return [];
    }
  },
  create: (category: Partial<Category>) =>
    fetchApi('/categories', {
      method: 'POST',
      body: JSON.stringify({ category }),
    }),
  update: (id: number, category: Partial<Category>) =>
    fetchApi(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ category }),
    }),
  delete: (id: number) => fetchApi(`/categories/${id}`, { method: 'DELETE' }),
  search: (query: string) =>
    fetchApi('/categories/search', {
      params: { q: query },
    }),
};

export const leadsApi = {
  getAll: () => fetchApi('/leads'),
  mine: async (): Promise<Lead[]> => {
    const response = await fetchApi<LeadMineResponse>('/leads/mine', {
      timeout: 5000,
      retries: 0,
    });
    return normalizeLeadMineResponse(response);
  },
  getById: (id: number) => fetchApi(`/leads/${id}`),
  create: (lead: Partial<Lead>) =>
    fetchApi('/leads', {
      method: 'POST',
      body: JSON.stringify({ lead }),
    }),
  update: (id: number, lead: Partial<Lead>) =>
    fetchApi(`/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ lead }),
    }),
  delete: (id: number) => fetchApi(`/leads/${id}`, { method: 'DELETE' }),
};

export const creatorLeadsApi = {
  mine: async (
    params: {
      status?: string;
      q?: string;
      source?: string;
      from?: string;
      to?: string;
      limit?: number;
      cursor?: string;
    } = {}
  ): Promise<CreatorLeadListResponse> => {
    const response = await fetchApi<CreatorLead[] | CreatorLeadListResponse>(
      '/reviewer/creator_leads',
      {
        params,
        timeout: 5000,
        retries: 0,
      }
    );

    if (Array.isArray(response)) return { data: response };
    return { ...response, data: Array.isArray(response.data) ? response.data : [] };
  },
  update: (id: number, status: string) =>
    fetchApi<CreatorLead>(`/reviewer/creator_leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ lead: { status } }),
    }),
};

export const reviewsApi = {
  getAll: (params: any = {}) => fetchApi('/reviews', { params, timeout: 5000, retries: 0 }),
  listMine: async (params: any = {}): Promise<Review[]> => {
    const normalizeReviews = (response: unknown): Review[] => {
      if (Array.isArray(response)) return response as Review[];
      if (
        response &&
        typeof response === 'object' &&
        Array.isArray((response as { data?: unknown }).data)
      ) {
        return (response as { data: Review[] }).data;
      }
      return [];
    };

    try {
      if (GRAPHQL_ENABLED && apolloClient && !params.prefer_rest) {
        const { data } = await apolloClient.query({
          query: gql`
            query GetMyReviews($page: Int, $perPage: Int) {
              myReviews(page: $page, perPage: $perPage) {
                nodes {
                  id
                  rating
                  comment
                  headline
                  pros
                  cons
                  buyer_tip
                  reply: company_reply
                  replied_at: replied_at
                  status
                  project_type
                  installation_status
                  created_at: createdAt
                  updated_at: updatedAt
                  authorDisplayName
                  authorAvatarUrl
                  creatorSlug
                  company {
                    id
                    name
                    slug
                    logo_url: logoUrl
                  }
                }
              }
            }
          `,
          variables: {
            page: params.page || 1,
            perPage: params.per_page || 100,
          },
          fetchPolicy: 'network-only',
        });
        return normalizeReviews(
          (data?.myReviews?.nodes || []).map(
            (
              review: Review & {
                authorDisplayName?: string | null;
                authorAvatarUrl?: string | null;
                creatorSlug?: string | null;
              }
            ) => ({
              ...review,
              user: {
                name: review.authorDisplayName,
                avatar_url: review.authorAvatarUrl,
                creator_slug: review.creatorSlug,
              },
            })
          )
        );
      }
    } catch (err) {
      console.warn('[reviewsApi.listMine] GraphQL failed, falling back to REST:', err);
    }
    return normalizeReviews(
      await fetchApi<Review[] | { data?: Review[] }>('/reviews/mine', { params })
    );
  },
  getById: (id: number) => fetchApi(`/reviews/${id}`),
  create: (review: Partial<Review>) =>
    fetchApi('/reviews', {
      method: 'POST',
      body: JSON.stringify({ review }),
    }),
  update: (id: number, review: Partial<Review>) =>
    fetchApi(`/reviews/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ review }),
    }),
  delete: (id: number) => fetchApi(`/reviews/${id}`, { method: 'DELETE' }),
};

export const reviewUploadsApi = {
  createSession: () =>
    fetchApi<{ id: string; status: string; expires_at: string; media: [] }>('/review_uploads', {
      method: 'POST',
    }),
  upload: (sessionId: string, file: File, sortOrder: number) => {
    const body = new FormData();
    body.append('file', file);
    body.append('sort_order', String(sortOrder));
    return fetchApi(`/review_uploads/${encodeURIComponent(sessionId)}/media`, {
      method: 'POST',
      body,
    });
  },
  getSession: (sessionId: string) =>
    fetchApi<{
      id: string;
      status: string;
      expires_at: string;
      media: Array<{ id: number; status: string; moderation_status: string }>;
    }>(`/review_uploads/${encodeURIComponent(sessionId)}`),
  remove: (sessionId: string, mediaId: number) =>
    fetchApi(`/review_uploads/${encodeURIComponent(sessionId)}/media/${mediaId}`, {
      method: 'DELETE',
    }),
};

export const campaignReviewsApi = {
  getAll: (params: any = {}) => fetchApi<CampaignReviewProject[]>('/campaign_reviews', { params }),
  getById: (id: number) => fetchApi<CampaignReviewProject>(`/campaign_reviews/${id}`),
};

const COMPANY_ACCESS_CONTEXT_CACHE_KEY = 'avalia.company_access.context.cache.v1';
const COMPANY_ACCESS_CONTEXT_CACHE_TTL_MS = 5 * 60 * 1000;

const readCompanyAccessContextFromClientCache = (): CompanyAccessContext | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(COMPANY_ACCESS_CONTEXT_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { cached_at?: number; payload?: CompanyAccessContext };
    if (!parsed || typeof parsed !== 'object') return null;

    const cachedAt = Number(parsed.cached_at || 0);
    if (!Number.isFinite(cachedAt) || cachedAt <= 0) return null;
    if (Date.now() - cachedAt > COMPANY_ACCESS_CONTEXT_CACHE_TTL_MS) return null;

    const payload = parsed.payload;
    if (!payload || typeof payload !== 'object') return null;
    if (!Array.isArray(payload.active_memberships)) return null;
    if (!Array.isArray(payload.pending_requests)) return null;
    if (!Array.isArray(payload.suggested_companies)) return null;

    return payload;
  } catch {
    return null;
  }
};

const writeCompanyAccessContextToClientCache = (payload: CompanyAccessContext) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      COMPANY_ACCESS_CONTEXT_CACHE_KEY,
      JSON.stringify({ cached_at: Date.now(), payload })
    );
  } catch {
    // Ignore localStorage write errors.
  }
};

export const companyAccessApi = {
  context: async (
    params?: { q?: string; limit?: number },
    options?: CompanyAccessContextRequestOptions
  ) => {
    const hasSearchQuery = Boolean(params?.q && params.q.trim().length > 0);
    const useClientCache = options?.useClientCache !== false && !hasSearchQuery;

    try {
      const payload = await fetchApi<CompanyAccessContext>('/company_access/context', {
        params,
        retries: options?.retries ?? 4,
        timeout: options?.timeout ?? 20000,
        silentStatusCodes: options?.silentStatusCodes,
      });

      if (useClientCache) {
        writeCompanyAccessContextToClientCache(payload);
      }

      return payload;
    } catch (error) {
      if (useClientCache) {
        const cachedPayload = readCompanyAccessContextFromClientCache();
        if (cachedPayload) {
          return cachedPayload;
        }
      }
      throw error;
    }
  },
  createRequest: (
    company_id: number,
    message?: string,
    contacts?: { contact_email?: string; contact_phone?: string }
  ) =>
    fetchApi('/company_access_requests', {
      method: 'POST',
      body: JSON.stringify({ company_id, message, ...contacts }),
    }),
  cancelRequest: (id: number) => fetchApi(`/company_access_requests/${id}`, { method: 'DELETE' }),
  selectActiveCompany: (company_id: number) =>
    fetchApi('/company_access/select_active_company', {
      method: 'POST',
      body: JSON.stringify({ company_id }),
    }),
};

export interface CompanyMemberItem {
  id: number;
  role: 'owner' | 'manager' | 'editor' | 'viewer';
  created_at: string;
  user: {
    id: number;
    name: string;
    email: string;
    status: string;
  };
  permissions?: string[];
}

export interface CompanyInvitationItem {
  id: number;
  email: string;
  role: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expires_at: string;
  created_at: string;
  invited_by: {
    id: number;
    name: string;
    email: string;
  };
}

export const companyTeamApi = {
  getMembers: (params?: { page?: number; per_page?: number; role?: string }) =>
    fetchApi<{
      items: CompanyMemberItem[];
      meta: { current_page: number; total_pages: number; total_count: number; per_page: number };
    }>('/company/members', { params }),
  updateMemberRole: (id: number, role: string) =>
    fetchApi<CompanyMemberItem>(`/company/members/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (id: number) =>
    fetchApi<void>(`/company/members/${id}`, {
      method: 'DELETE',
    }),
  getInvitations: () => fetchApi<{ items: CompanyInvitationItem[] }>('/company/invitations'),
  sendInvitation: (email: string, role: string) =>
    fetchApi<CompanyInvitationItem>('/company/invitations', {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  resendInvitation: (id: number) =>
    fetchApi<CompanyInvitationItem>(`/company/invitations/${id}/resend`, {
      method: 'POST',
    }),
  revokeInvitation: (id: number) =>
    fetchApi<void>(`/company/invitations/${id}`, {
      method: 'DELETE',
    }),
  verifyInvitation: (token: string) =>
    fetchApi<{
      company_id: number;
      company_name: string;
      email: string;
      role: string;
      expires_at: string;
    }>('/company_invitations/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  acceptInvitation: (token: string) =>
    fetchApi<{ message: string; company_id: number; role: string }>('/company_invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
};

export const plansApi = {
  getAll: () => fetchApi('/plans'),
  getById: (id: number) => fetchApi(`/plans/${id}`),
  create: (plan: Partial<Plan>) =>
    fetchApi('/plans', {
      method: 'POST',
      body: JSON.stringify({ plan }),
    }),
  update: (id: number, plan: Partial<Plan>) =>
    fetchApi(`/plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ plan }),
    }),
  delete: (id: number) => fetchApi(`/plans/${id}`, { method: 'DELETE' }),
};

export const articlesApi = {
  getAll: () => fetchApi('/articles'),
  getById: (id: number) => fetchApi(`/articles/${id}`),
  create: (article: Partial<Article>) =>
    fetchApi('/articles', {
      method: 'POST',
      body: JSON.stringify({ article }),
    }),
  update: (id: number, article: Partial<Article>) =>
    fetchApi(`/articles/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ article }),
    }),
  delete: (id: number) => fetchApi(`/articles/${id}`, { method: 'DELETE' }),
};

export const badgesApi = {
  getByCompany: (companyId: number | string) => fetchApi<Badge[]>(`/companies/${companyId}/badges`),
  getBySlug: (slug: string) =>
    fetchApi<{ badge: Badge; featured_companies: any[] }>(`/badges/${slug}`),
};

export const usersApi = {
  getAll: () => fetchApi('/users'),
  getById: (id: number) => fetchApi(`/users/${id}`),
  create: (user: Partial<User>) =>
    fetchApi('/users', {
      method: 'POST',
      body: JSON.stringify({ user }),
    }),
  update: (id: number, user: Partial<User>) =>
    fetchApi(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ user }),
    }),
  delete: (id: number) => fetchApi(`/users/${id}`, { method: 'DELETE' }),
};

export type ReviewFormTemplate = {
  key: string;
  name: string;
  description: string;
  recommended_category_kind?: string | null;
  criteria: string[];
  enabled_fields: string[];
  recommended_copy: string;
};

export const reviewFormTemplatesApi = {
  list: () =>
    fetchApi<{ templates: ReviewFormTemplate[] }>('/company_admin/review_forms/templates'),
};

export const authApi = {
  login: (email: string, password: string) =>
    fetchApi<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  signup: (userData: {
    name: string;
    email: string;
    password: string;
    password_confirmation?: string;
    date_of_birth?: string;
    terms_accepted?: boolean;
  }) =>
    fetchApi('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ user: userData, terms_accepted: userData.terms_accepted ?? true }),
    }),
  register: (userData: {
    name: string;
    email: string;
    password: string;
    password_confirmation?: string;
    date_of_birth?: string;
    terms_accepted?: boolean;
  }) =>
    fetchApi('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ user: userData, terms_accepted: userData.terms_accepted ?? true }),
    }),
  forgotPassword: (email: string) =>
    fetchApi('/auth/forgot_password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string, password_confirmation?: string) =>
    fetchApi('/auth/reset_password', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        password,
        password_confirmation: password_confirmation || password,
      }),
    }),
  resendConfirmation: (email: string) =>
    fetchApi('/auth/resend_confirmation', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  logout: async () => {
    try {
      invalidateAuthRefresh();
      await fetchApi('/auth/logout', { method: 'POST' });
    } catch (error) {
      console.warn('Logout endpoint error:', error);
    }
  },
  me: async (): Promise<User | null> => {
    try {
      // First try the unified /auth/me endpoint
      const resp = await fetchApi<{ user: User } | null>('/auth/me', {
        silentStatusCodes: [401],
        fallbackOnStatus: { 401: null },
        tag: 'auth.me',
        retries: 2,
        cacheTtlMs: 0,
      });
      if (resp && (resp as any).user) return (resp as any).user;

      return null;
    } catch (error: any) {
      const status = error?.status || error?.context?.status;
      const msg = error?.message || '';

      if (
        status === 401 ||
        msg.includes('[401]') ||
        msg.toLowerCase().includes('not authenticated') ||
        msg.includes('Autenticação necessária')
      ) {
        console.warn('[authApi.me] Not authenticated or session expired');
        clearAuthSessionHint();
        return null;
      }

      console.error('[authApi.me] Unexpected error:', error);
      throw error;
    }
  },
};

export const statesApi = {
  getAll: () => fetchApi('/states'),
  getById: (id: number) => fetchApi(`/states/${id}`),
  getCities: (id: number) => fetchApi(`/states/${id}/cities`),
};

export const citiesApi = {
  getAll: () => fetchApi('/cities'),
  getById: (id: number) => fetchApi(`/cities/${id}`),
  getByState: (stateId: number) => fetchApi(`/states/${stateId}/cities`),
};

export const searchApi = {
  all: async (query: string, filters?: any, signal?: AbortSignal): Promise<SearchAllResponse> => {
    const emptySearchResponse: SearchAllResponse = {
      companies: [],
      products: [],
      categories: [],
      articles: [],
      meta: {
        total_count: 0,
        page: 1,
        per_page: 10,
        total_pages: 0,
      },
    };

    try {
      const params = { q: query, ...filters };
      return await fetchApi<SearchAllResponse>('/search/all', {
        params,
        retries: 1,
        fallback: emptySearchResponse,
        silentStatusCodes: [500, 502, 503, 504],
        tag: 'search',
        signal,
        ...(filters?.locale ? { noCache: true, cache: 'no-store' } : {}),
      });
    } catch (error) {
      console.error('Search error:', error);
      return emptySearchResponse;
    }
  },
  suggest: async (query: string, locale?: string, signal?: AbortSignal) => {
    try {
      return await fetchApi('/search/suggest', {
        params: { q: query, ...(locale ? { locale } : {}) },
        signal,
        ...(locale ? { noCache: true, cache: 'no-store' } : {}),
      });
    } catch (error: unknown) {
      if ((error as { name?: string })?.name === 'AbortError' || signal?.aborted) {
        throw error;
      }
      console.error('[searchApi.suggest] Error:', error);
      return { companies: [], products: [], categories: [], articles: [] };
    }
  },
};

export const sectorQuestionsApi = {
  list: () =>
    fetchApi<{ questions: SectorQuestion[]; meta: any }>('/company_dashboard/sector_questions'),
  create: (question: SectorQuestion) =>
    fetchApi('/company_dashboard/sector_questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_sector_question: question }),
    }),
  update: (id: number, question: SectorQuestion) =>
    fetchApi(`/company_dashboard/sector_questions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_sector_question: question }),
    }),
  destroy: (id: number) =>
    fetchApi(`/company_dashboard/sector_questions/${id}`, { method: 'DELETE' }),
};

export const financingOptionsApi = {
  getAll: async (
    companyId: number,
    params?: { audience?: string; active?: boolean }
  ): Promise<FinancingOption[]> => {
    try {
      const response = await fetchApi<any>(`/companies/${companyId}/financing_options`, { params });
      if (Array.isArray(response)) return response;
      if (response && Array.isArray(response.options)) return response.options;
      return [];
    } catch (error) {
      console.error('Error fetching financing options:', error);
      return [];
    }
  },
  compare: (companyId: number, ids: number[]) =>
    fetchApi<{ options: FinancingOption[] }>(`/companies/${companyId}/financing_options/compare`, {
      params: { ids },
    }),
  simulate: (companyId: number, params: { amount: number; audience?: string; months?: number }) =>
    fetchApi<{
      best: any;
      options: Array<
        FinancingOption & {
          monthly_payment: number;
          total_cost: number;
          cet_annual_percent: number;
        }
      >;
      ranking: Array<{ id: number; score: number; reason: string }>;
    }>(`/companies/${companyId}/financing_options/simulate`, { params }),
};

export const financingProposalsApi = {
  submit: (
    companyId: number,
    payload: {
      option_id?: number;
      amount: number;
      months: number;
      audience?: string;
      entry?: number;
      use_type?: string;
      project_amount?: number;
      name?: string;
      email?: string;
      phone?: string;
    }
  ) =>
    fetchApi<{ proposal_id: number; status: string }>(
      `/companies/${companyId}/financing_proposals`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  status: (companyId: number, proposalId: number) =>
    fetchApi<{ proposal_id: number; status: string }>(
      `/companies/${companyId}/financing_proposals/${proposalId}/status`
    ),
};

export const adminApi = {
  importCategories: (formData: FormData) =>
    fetchApi('/admin/categories/import', {
      method: 'POST',
      body: formData,
    }),
};

// End of API endpoints

export const conversationsApi = {
  getAll: (options?: { silent?: boolean; silentStatusCodes?: number[] }) =>
    fetchApi<Conversation[]>('/conversations', options),
  create: (companyId: number, marketplaceProposalId?: number) =>
    fetchApi<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({
        company_id: companyId,
        ...(marketplaceProposalId ? { marketplace_proposal_id: marketplaceProposalId } : {}),
      }),
    }),
  getMessages: (conversationId: number) =>
    fetchApi<DirectMessage[]>(`/conversations/${conversationId}/direct_messages`),
  sendMessage: (
    conversationId: number,
    body: string,
    options?: {
      client_message_id?: string;
      attachment?: string;
      attachments?: Array<{ data: string; filename: string; content_type: string }>;
      client?: string;
    }
  ) =>
    fetchApi<DirectMessage>(`/conversations/${conversationId}/direct_messages`, {
      method: 'POST',
      body: JSON.stringify({ body, ...(options || {}) }),
    }),
  sendFile: (conversationId: number, file: File, clientMessageId: string) => {
    const body = new FormData();
    body.append('file', file); body.append('body', 'Arquivo anexado: ' + file.name); body.append('client_message_id', clientMessageId);
    return fetchApi<DirectMessage>(`/conversations/${conversationId}/direct_messages`, { method: 'POST', body });
  },
  markRead: (conversationId: number) =>
    fetchApi<Conversation>(`/conversations/${conversationId}/read`, { method: 'POST' }),
  resolve: (conversationId: number) =>
    fetchApi<Conversation>(`/conversations/${conversationId}/resolve`, { method: 'POST' }),
  reopen: (conversationId: number) =>
    fetchApi<Conversation>(`/conversations/${conversationId}/reopen`, { method: 'POST' }),
  block: (conversationId: number, reason?: string) =>
    fetchApi<Conversation>(`/conversations/${conversationId}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  report: (conversationId: number, reason: string, details?: string) =>
    fetchApi<{ success: boolean; report_id: number; conversation: Conversation }>(
      `/conversations/${conversationId}/report`,
      {
        method: 'POST',
        body: JSON.stringify({ reason, details }),
      }
    ),
  getEvents: (conversationId: number) =>
    fetchApi<
      Array<{
        id: number;
        conversation_id: number;
        event_type: string;
        actor_id?: number | null;
        actor_name?: string | null;
        metadata?: Record<string, any>;
        created_at: string;
      }>
    >(`/conversations/${conversationId}/events`),
};

// =======================
// Convenience Functions
// =======================
export const fetchCategories = (): Promise<Category[]> => categoriesApi.getAll();

export const fetchCategoryById = (id: number): Promise<Category> => categoriesApi.getById(id);

export const fetchCategoryBySlug = async (slug: string): Promise<Category> => {
  try {
    // First try the API endpoint for slug
    return await categoriesApi.getBySlug(slug);
  } catch (error) {
    console.warn('Slug API not available, trying fallback...');

    // Fallback: get all categories and find by seo_url/slug/name
    const categories = await categoriesApi.getAll();
    const normalize = (value?: string) =>
      (value || '')
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

    const target = normalize(slug);
    const category = categories.find((c) => {
      const directMatch = c.seo_url === slug || (c as any).slug === slug;
      if (directMatch) return true;
      const normalizedSeo = normalize(c.seo_url);
      const normalizedName = normalize(c.name);
      return normalizedSeo === target || normalizedName === target;
    });
    if (!category) {
      throw new Error(`Category with slug "${slug}" not found`);
    }
    return category;
  }
};

export const fetchCompanies = (params?: any): Promise<Company[]> => companiesApi.getAll(params);

export const reviewerSolutionsApi = {
  list: () => fetchApi('/reviewer_solutions'),
  create: (solution: {
    name: string;
    solution_type: string;
    category: string;
    company_id?: string;
    brand_id?: number;
    product_id?: number;
    usage_context?: string;
  }) => fetchApi('/reviewer_solutions', { method: 'POST', body: JSON.stringify({ solution }) }),
  remove: (id: string) => fetchApi('/reviewer_solutions/' + id, { method: 'DELETE' }),
};

export const reviewerProfileApi = {
  get: () => fetchApi<ReviewerProfileResponse>('/reviewer/profile'),
  update: (profile: Record<string, unknown>) =>
    fetchApi('/reviewer/profile', { method: 'PATCH', body: JSON.stringify({ profile }) }),
  uploadAvatar: (file: File) => {
    const body = new FormData();
    body.append('avatar', file);
    return fetchApi('/reviewer/profile/avatar', { method: 'POST', body });
  },
  uploadPublicBanner: (file: File) => {
    const body = new FormData();
    body.append('public_banner', file);
    return fetchApi('/reviewer/profile/public_banner', { method: 'POST', body });
  },
  removeAvatar: () => fetchApi('/reviewer/profile/avatar', { method: 'DELETE' }),
};

export type MarketplaceProposalItem = {
  id: number;
  kind: string;
  name: string;
  description?: string | null;
  quantity: number;
  unit: string;
  unit_price_cents: number;
  total_cents: number;
  position: number;
};

export type MarketplaceProposalTerm = {
  id: number;
  key: string;
  label: string;
  value: string;
  position: number;
};

export type MarketplaceProposalDocument = {
  id: number;
  filename: string;
  byte_size: number;
  content_type: string;
  created_at: string;
};

export type MarketplaceProposalVersion = {
  id: number;
  number: number;
  status?: string;
  title: string;
  summary?: string | null;
  total_cents: number;
  currency: string;
  valid_until?: string | null;
  published_at?: string | null;
  items: MarketplaceProposalItem[];
  terms: MarketplaceProposalTerm[];
  documents?: MarketplaceProposalDocument[];
};

export type MarketplaceProposalMilestone = {
  id: number;
  key: string;
  title: string;
  status: string;
  position: number;
  scheduled_at?: string | null;
  completed_at?: string | null;
  notes?: string | null;
};

export type MarketplaceProposalProject = {
  id: number;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  milestones: MarketplaceProposalMilestone[];
};

export type MarketplaceProposalStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'under_review'
  | 'negotiating'
  | 'meeting_scheduled'
  | 'accepted'
  | 'declined'
  | 'not_selected'
  | 'closed_after_selection'
  | 'withdrawn'
  | 'expired'
  | 'project_in_progress'
  | 'completed';

export type MarketplaceProposal = {
  id: number;
  reference: string;
  code?: string;
  status: MarketplaceProposalStatus | string;
  canonical_status?: MarketplaceProposalStatus;
  total_cents: number;
  currency: string;
  expires_at?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at?: string;
  events?: Array<{
    id: number;
    event_type: string;
    occurred_at: string;
    metadata?: Record<string, unknown>;
  }>;
  company: {
    id: number;
    name: string;
    logo_url?: string | null;
    banner_url?: string | null;
    slug?: string | null;
    verified?: boolean;
    rating_avg?: number | null;
    reviews_count?: number;
    city?: string | null;
    state?: string | null;
    founded_year?: number | null;
  };
  revision_pending?: boolean;
  request?: {
    id: number;
    vertical?: string | null;
    project_profile?: string | null;
    city?: string | null;
    state?: string | null;
    created_at?: string | null;
  };
  lead?: {
    id: number;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    product_vertical?: string | null;
    project_profile?: string | null;
    city?: string | null;
    state?: string | null;
    address_full?: string | null;
    monthly_kwh?: number | null;
    bill_value?: number | null;
  };
  lead_distribution_id?: number;
  conversation_id?: number | null;
  version?: MarketplaceProposalVersion | null;
  versions?: MarketplaceProposalVersion[];
  project?: MarketplaceProposalProject | null;
  meetings?: Array<{
    id: number;
    meeting_type: string;
    status: string;
    scheduled_at?: string | null;
    notes?: string | null;
    created_at: string;
  }>;
};

export type MarketplaceProposalListResponse = { proposals: MarketplaceProposal[] };
export type MarketplaceProposalResponse = { proposal: MarketplaceProposal };

export const marketplaceProposalsApi = {
  list: () => fetchApi<MarketplaceProposalListResponse>('/proposals'),
  get: (id: number | string) => fetchApi<MarketplaceProposalResponse>('/proposals/' + id),
  compare: (ids: Array<number | string>) =>
    fetchApi<MarketplaceProposalListResponse>('/proposals/compare', {
      params: { ids: ids.join(',') },
    }),
  view: (id: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/proposals/' + id + '/view', { method: 'POST' }),
  accept: (id: number | string, versionId: number) =>
    fetchApi<MarketplaceProposalResponse>('/proposals/' + id + '/accept', {
      method: 'POST',
      body: { version_id: versionId },
    }),
  decline: (id: number | string, reason?: string) =>
    fetchApi<MarketplaceProposalResponse>('/proposals/' + id + '/decline', {
      method: 'POST',
      body: { reason },
    }),
  requestChange: (id: number | string, reason: string) =>
    fetchApi<MarketplaceProposalResponse>('/proposals/' + id + '/request_change', {
      method: 'POST',
      body: { reason },
    }),
  createMeeting: (
    id: number | string,
    payload: { meeting_type?: string; scheduled_at?: string; notes?: string }
  ) =>
    fetchApi<{ meeting: NonNullable<MarketplaceProposal['meetings']>[number] }>(
      '/proposals/' + id + '/meetings',
      { method: 'POST', body: payload }
    ),
  documentDownloadUrl: (
    id: number | string,
    versionId: number | string,
    documentId: number | string,
    preview = false
  ) =>
    `/api/v1/proposals/${id}/versions/${versionId}/documents/${documentId}/download${preview ? '?preview=1' : ''}`,
};

export const companyMarketplaceProposalsApi = {
  list: (companyId?: string | number) =>
    fetchApi<MarketplaceProposalListResponse>('/company_dashboard/proposals', {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  get: (id: number | string, companyId?: string | number) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id, {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  distributions: (companyId?: string | number) =>
    fetchApi<{
      distributions: Array<{
        id: number;
        status: string;
        assigned_at?: string;
        lead: MarketplaceProposal['lead'];
      }>;
    }>('/company_dashboard/lead_distributions', {
      params: companyId ? { company_id: companyId } : undefined,
    }),
  create: (leadDistributionId: number | string, companyId?: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals', {
      method: 'POST',
      body: { lead_distribution_id: leadDistributionId, company_id: companyId },
    }),
  update: (
    id: number | string,
    proposal: Omit<Partial<MarketplaceProposalVersion>, 'items' | 'terms'> & {
      items?: Array<Partial<MarketplaceProposalItem>>;
      terms?: Array<Partial<MarketplaceProposalTerm>>;
    },
    companyId?: number | string
  ) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id, {
      method: 'PATCH',
      body: { proposal, company_id: companyId },
    }),
  send: (id: number | string, companyId?: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id + '/send', {
      method: 'POST',
      body: { company_id: companyId },
    }),
  newVersion: (id: number | string, companyId?: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id + '/new_version', {
      method: 'POST',
      body: { company_id: companyId },
    }),
  withdraw: (id: number | string, companyId?: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id + '/withdraw', {
      method: 'POST',
      body: { company_id: companyId },
    }),
  uploadDocument: (
    id: number | string,
    versionId: number | string,
    file: File,
    companyId?: number | string
  ) => {
    const body = new FormData();
    body.append('file', file);
    if (companyId) body.append('company_id', String(companyId));
    return fetchApi<MarketplaceProposalResponse>(
      `/company_dashboard/proposals/${id}/versions/${versionId}/documents`,
      { method: 'POST', body }
    );
  },
  removeDocument: (
    id: number | string,
    versionId: number | string,
    documentId: number | string,
    companyId?: number | string
  ) =>
    fetchApi<MarketplaceProposalResponse>(
      `/company_dashboard/proposals/${id}/versions/${versionId}/documents/${documentId}`,
      { method: 'DELETE', body: { company_id: companyId } }
    ),
  documentDownloadUrl: (
    id: number | string,
    versionId: number | string,
    documentId: number | string,
    companyId?: number | string,
    preview = false
  ) => {
    const query = new URLSearchParams();
    if (companyId) query.set('company_id', String(companyId));
    if (preview) query.set('preview', '1');
    const suffix = query.size ? `?${query.toString()}` : '';
    return `/api/v1/company_dashboard/proposals/${id}/versions/${versionId}/documents/${documentId}/download${suffix}`;
  },
  meetings: (id: number | string) =>
    fetchApi<{ meetings: NonNullable<MarketplaceProposal['meetings']> }>(
      '/company_dashboard/proposals/' + id + '/meetings'
    ),
  updateMeeting: (
    id: number | string,
    meetingId: number | string,
    payload: { status?: string; scheduled_at?: string; notes?: string }
  ) =>
    fetchApi<MarketplaceProposalResponse>(
      '/company_dashboard/proposals/' + id + '/meetings/' + meetingId,
      {
        method: 'PATCH',
        body: payload,
      }
    ),
  project: (id: number | string) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id + '/project'),
  updateProject: (
    id: number | string,
    payload: { status?: string; started_at?: string; completed_at?: string }
  ) =>
    fetchApi<MarketplaceProposalResponse>('/company_dashboard/proposals/' + id + '/project', {
      method: 'PATCH',
      body: payload,
    }),
  updateMilestone: (
    id: number | string,
    milestoneId: number | string,
    payload: { status?: string; scheduled_at?: string; completed_at?: string; notes?: string }
  ) =>
    fetchApi<MarketplaceProposalResponse>(
      '/company_dashboard/proposals/' + id + '/project/milestones/' + milestoneId,
      { method: 'PATCH', body: payload }
    ),
};

export interface CompanyProposalSettingsPayload {
  company_id?: number | string;
  selected_model?: string;
  pdf_colors?: {
    primary: string;
    secondary: string;
    accent: string;
  };
  cover_mode?: string;
  cover_image_url?: string | null;
  pdf_sections?: Array<{
    id: string;
    key: string;
    label: string;
    enabled: boolean;
    content?: string;
    details?: Record<string, any>;
  }>;
  pricing_tiers?: Array<{
    id: string;
    status: boolean;
    costName: string;
    pricePerKwp: number;
    fromKwp: number;
    toKwp: number;
    calculationType: 'Por kWp' | 'Fixo por projeto' | 'Percentual';
  }>;
  payment_conditions?: Array<{
    id: string;
    name: string;
    enabled: boolean;
    installments?: number;
    discountPercent?: number;
    hasInfo?: boolean;
    infoText?: string;
  }>;
  digital_sections?: Array<{
    id: string;
    key: string;
    label: string;
    enabled: boolean;
  }>;
  custom_form_fields?: Array<any>;
  updated_at?: string;
}

export const companyProposalSettingsApi = {
  get: (companyId?: string | number) =>
    fetchApi<{ proposal_settings: CompanyProposalSettingsPayload }>(
      '/company_dashboard/proposal_settings',
      {
        params: companyId ? { company_id: companyId } : undefined,
      }
    ),
  update: (settings: Partial<CompanyProposalSettingsPayload>, companyId?: string | number) =>
    fetchApi<{ proposal_settings: CompanyProposalSettingsPayload; message?: string }>(
      '/company_dashboard/proposal_settings',
      {
        method: 'PATCH',
        body: { proposal_settings: settings, company_id: companyId },
      }
    ),
};
