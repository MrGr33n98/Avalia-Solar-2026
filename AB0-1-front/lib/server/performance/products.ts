import 'server-only';
import { cache } from 'react';
import type { Product } from '@/lib/api';
import { enabledTechnicalFamily } from '@/lib/products/technical-discovery';
import { fetchApiPublic } from '@/lib/api-public';

export type InitialProducts = {
  data: Product[];
  meta: { total: number; page: number; per_page: number; total_pages: number };
  filters: {
    technical_filters_enabled?: boolean;
    filters?: unknown[];
    categories?: unknown[];
    companies?: unknown[];
    brands?: unknown[];
    price_range?: { min: number; max: number };
  } | null;
};

const readPositiveInt = (value: string | null) => {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : undefined;
};

export const getInitialProducts = cache(async (search: string): Promise<InitialProducts | null> => {
  const params = new URLSearchParams(search);
  const query: Record<string, string | number | boolean> = {
    page: readPositiveInt(params.get('page')) || 1,
    per_page: 12,
    include_specs: false,
  };
  const q = params.get('search')?.trim();
  if (q) query.q = q.slice(0, 160);
  for (const key of ['category_id', 'company_id', 'brand_id'] as const) {
    const raw = key === 'category_id'
      ? (params.get('category_id') || params.get('category'))
      : params.get(key);
    if (key === 'brand_id' && raw?.includes(',')) {
      const ids = raw.split(',');
      if (ids.length > 50 || !ids.every(id => /^[1-9]\d{0,14}$/.test(id))) return null;
      query[key] = Array.from(new Set(ids)).join(',');
      continue;
    }
    const id = readPositiveInt(raw);
    // Never render unfiltered SSR cards for a deep link the public API cannot express.
    if (raw && !id) return null;
    if (id) query[key] = id;
  }
  for (const key of ['price_min', 'price_max'] as const) {
    const value = Number(params.get(key));
    if (params.has(key) && Number.isFinite(value) && value > 0) query[key] = value;
  }
  if (params.get('supplier_verified') === 'true') query.supplier_verified = true;
  const supplierRating = params.get('supplier_min_rating');
  if (supplierRating && ['2','3','4','5'].includes(supplierRating)) query.supplier_min_rating = Number(supplierRating);
  const sort = params.get('sort');
  if (sort && sort !== 'relevance') query.sort = sort.slice(0, 40);
  const technicalEnabled = process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true';
  const allFamilies = process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 === 'true';
  const family = params.get('product_type');
  const enabledFamily = enabledTechnicalFamily(family, allFamilies, technicalEnabled);
  const hasSpecs = Array.from(params.keys()).some(key => key.startsWith('specs['));
  // The client and server must never display unfiltered products for an unsupported technical deep link.
  if ((family || hasSpecs) && !enabledFamily) return null;
  const technicalParams = new URLSearchParams();
  if (enabledFamily) {
    query.product_type = enabledFamily;
    for (const [key, value] of params.entries()) {
      if (!key.startsWith('specs[')) continue;
      if (!/^specs\[[a-z0-9_]+\]\[(min|max|eq|in)\](\[\])?$/.test(key)) return null;
      technicalParams.append(key, value);
    }
  }
  const technicalSuffix = technicalParams.size ? '?' + technicalParams.toString() : '';
  const facetQuery = { ...query };
  delete facetQuery.page;
  delete facetQuery.per_page;
  delete facetQuery.include_specs;
  delete facetQuery.sort;
  try {
    const [response, filters] = await Promise.all([
      fetchApiPublic<unknown>('products' + technicalSuffix, {
        params: query, revalidate: 60, tags: ['products'], timeoutMs: 5000, silent: true,
      }),
      fetchApiPublic<unknown, null>('products/filters' + technicalSuffix, {
        ...(query.product_type ? { params: facetQuery } : {}),
        revalidate: 300, tags: ['products-filters'], timeoutMs: 5000, silent: true, fallback: null,
      }),
    ]);
    const record = response && typeof response === 'object' && !Array.isArray(response)
      ? response as Record<string, unknown>
      : null;
    const data = Array.isArray(response) ? response : record?.data;
    if (!Array.isArray(data)) return null;
    const pageMeta = record?.meta && typeof record.meta === 'object'
      ? record.meta as Record<string, unknown> : {};
    const count = typeof pageMeta.total === 'number' ? pageMeta.total : data.length;
    const totalPages = typeof pageMeta.total_pages === 'number' ? pageMeta.total_pages : 1;
    return {
      data: data as Product[],
      meta: { total: count, page: Number(query.page), per_page: 12, total_pages: totalPages },
      filters: filters && typeof filters === 'object' && !Array.isArray(filters) ? filters as InitialProducts['filters'] : null,
    };
  } catch {
    return null;
  }
});
