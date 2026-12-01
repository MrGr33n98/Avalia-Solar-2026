import type { Category, Company } from '@/lib/api';

const MAX_CARD_DESCRIPTION_CHARS = 260;
const MAX_HOME_CATEGORY_DESC_CHARS = 180;
const MAX_CARD_COVERAGE_CITIES = 12;

type CategoryWithChildren = Category & {
  children?: Category[];
  subcategories?: Category[];
  faqs?: unknown;
  editorial_revisions?: unknown;
};

type CompanyExtended = Company & {
  primary_category_id?: number | null;
  niche_tags?: string[];
  faqs?: unknown;
  reviews?: unknown;
};

function truncateText(value: string | null | undefined, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}

function slimNestedCategories(categories: Company['categories']): Company['categories'] {
  if (!Array.isArray(categories) || categories.length === 0) return undefined;
  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    seo_url: cat.seo_url,
    slug: cat.slug,
  })) as unknown as Company['categories'];
}

function slimBadges(badges: Company['badges']): Company['badges'] {
  if (!Array.isArray(badges) || badges.length === 0) return undefined;
  return badges.map((badge) => ({
    id: badge.id,
    name: badge.name,
    category: badge.category,
    year: badge.year,
    edition: badge.edition,
    image_url: badge.image_url,
    verifiable_url: badge.verifiable_url,
  })) as Company['badges'];
}

/**
 * Projects a lightweight Category DTO for Home Client Components (ribbon, rails, cards),
 * stripping heavy editorial/FAQ/indexability payloads that bloated RSC HTML > 800 KB.
 */
export function slimCategoryForHome(category: Category): Category {
  const ext = category as CategoryWithChildren;
  const rawChildren: Category[] | undefined = Array.isArray(ext.children)
    ? ext.children
    : Array.isArray(ext.subcategories)
      ? ext.subcategories
      : undefined;

  const slimChildren = rawChildren?.map((child: Category) => ({
    id: child.id,
    name: child.name,
    seo_url: child.seo_url,
    slug: child.slug,
    parent_id: child.parent_id,
    companies_count: child.companies_count,
    icon_url: child.icon_url,
  }));

  return {
    id: category.id,
    name: category.name,
    seo_url: category.seo_url,
    slug: category.slug,
    parent_id: category.parent_id,
    kind: category.kind,
    status: category.status,
    featured: category.featured,
    short_description: truncateText(category.short_description, MAX_HOME_CATEGORY_DESC_CHARS),
    description: truncateText(
      category.short_description || category.description,
      MAX_HOME_CATEGORY_DESC_CHARS
    ),
    companies_count: category.companies_count,
    products_count: category.products_count,
    average_rating: category.average_rating,
    reviews_count: category.reviews_count,
    banner_url: category.banner_url,
    icon_url: category.icon_url,
    ...(slimChildren ? { children: slimChildren } : {}),
  } as unknown as Category;
}

/**
 * Projects a slim Category DTO for CategoryPageClientV2.
 * FAQs are already rendered server-side by <FAQSection>, so omitting `faqs` avoids duplicating
 * 20+ Q&A blocks inside the client hydration RSC payload.
 */
export function slimCategoryForClient(category: Category): Category {
  const { faqs: _omittedFaqs, editorial_revisions: _omittedRev, ...rest } =
    category as CategoryWithChildren;
  return rest as Category;
}

/**
 * Projects a slim Company DTO for directory/home cards and comparison previews,
 * preventing multi-kilobyte descriptions, nested full categories, and unused blobs
 * from inflating Next.js RSC hydration scripts.
 */
export function slimCompanyForCard(company: Company): Company {
  const ext = company as CompanyExtended;
  const rawCoverageCities = Array.isArray(company.coverage_cities)
    ? company.coverage_cities.slice(0, MAX_CARD_COVERAGE_CITIES)
    : undefined;

  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    description: truncateText(company.description, MAX_CARD_DESCRIPTION_CHARS) || '',
    city: company.city,
    state: company.state,
    address: company.address,
    category: company.category,
    status: company.status,
    verified: company.verified,
    featured: company.featured,
    sponsored: company.sponsored,
    active_admin: company.active_admin,
    logo_url: company.logo_url,
    banner_url: company.banner_url,
    verified_badge_image_url: company.verified_badge_image_url,
    verified_badge_url: company.verified_badge_url,
    average_rating: company.average_rating,
    rating_avg: company.rating_avg,
    rating: company.rating,
    rating_count: company.rating_count,
    reviews_count: company.reviews_count,
    total_reviews: company.total_reviews,
    category_id: company.category_id,
    primary_category: company.primary_category,
    ...(ext.primary_category_id !== undefined
      ? { primary_category_id: ext.primary_category_id }
      : {}),
    category_name: company.category_name,
    categories: slimNestedCategories(company.categories),
    badges: slimBadges(company.badges),
    whatsapp: company.whatsapp,
    whatsapp_url: company.whatsapp_url,
    phone: company.phone,
    website: company.website,
    cta_whatsapp_enabled: company.cta_whatsapp_enabled,
    financing_enabled: company.financing_enabled,
    has_paid_plan: company.has_paid_plan,
    plan_status: company.plan_status,
    can_use_social_proof: company.can_use_social_proof,
    response_time_sla: company.response_time_sla,
    delivered_projects_score: company.delivered_projects_score,
    warranty_years: company.warranty_years,
    founded_year: company.founded_year,
    project_types: company.project_types,
    ...(ext.niche_tags !== undefined ? { niche_tags: ext.niche_tags } : {}),
    services_offered: company.services_offered,
    coverage_states: company.coverage_states,
    coverage_cities: rawCoverageCities,
    created_at: company.created_at,
    updated_at: company.updated_at,
  } as unknown as Company;
}
