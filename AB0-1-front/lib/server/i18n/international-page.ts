import 'server-only';

import { cache } from 'react';
import { buildApiUrl, getApiRequestHeaders } from '@/lib/api-config';
import { buildProductPath } from '@/lib/slug';
import type { InternationalLocale, InternationalResource } from '@/lib/i18n/routes';
import { validInternationalSlug } from '@/lib/i18n/routes';

import { readPublicSections } from '@/lib/i18n/public-sections';
import { readCompanyProfile } from '@/lib/i18n/international-company-profile';
import { readReviewPreviews } from '@/lib/i18n/international-reviews';
import { readTechnicalSpecs, readCatalogProducts } from '@/lib/i18n/international-technical-catalog';

type InternationalPage = { title: string; description: string; originalPath: string; articleBody: string | null; companyProfile: ReturnType<typeof readCompanyProfile>; reviews: ReturnType<typeof readReviewPreviews>; specifications: ReturnType<typeof readTechnicalSpecs>; catalogProducts: ReturnType<typeof readCatalogProducts> } & ReturnType<typeof readPublicSections>;

export const getInternationalPage = cache(async (
  locale: InternationalLocale, resource: InternationalResource, slug: string
): Promise<InternationalPage | null> => {
  if (!validInternationalSlug(slug)) return null;
  const response = await fetch(buildApiUrl(`localized_pages/${locale}/${resource}/${slug}`), {
    headers: getApiRequestHeaders(), cache: 'no-store', signal: AbortSignal.timeout(6000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('International content upstream unavailable');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Invalid international content response');
  const record = data as Record<string, unknown>;
  if (record.locale !== locale || record.resource !== resource ||
      typeof record.id !== 'number' || !Number.isSafeInteger(record.id) || record.id <= 0 ||
      typeof record.original_name !== 'string' || typeof record.title !== 'string' ||
      typeof record.description !== 'string' || !record.title.trim() || !record.description.trim() ||
      record.title.length > 4000 || record.description.length > 4000) {
    throw new Error('Invalid international content response');
  }
  const originalPath = resource === 'products'
    ? buildProductPath(record.id, record.original_name)
    : `/${resource}/${slug}`;
  if (originalPath !== `/${resource}/${slug}`) return null;
  const articleBody = resource === 'blog' && typeof record.article_body === 'string' &&
    record.article_body.trim() && record.article_body.length <= 32000 ? record.article_body : null;
  return { title: record.title, description: record.description, originalPath, articleBody, companyProfile: resource === 'companies' ? readCompanyProfile(record.company_profile) : null, reviews: resource === 'companies' ? readReviewPreviews(record.reviews) : [], specifications: resource === 'products' ? readTechnicalSpecs(record.specifications) : [], catalogProducts: resource === 'companies' ? readCatalogProducts(record.catalog_products) : [], ...readPublicSections(record) };
});
