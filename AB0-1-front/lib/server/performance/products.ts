import 'server-only';
import { cache } from 'react';
import type { Product } from '@/lib/api';
import { isAbortError, isApiError } from '@/lib/api-error';
import { enabledTechnicalFamily } from '@/lib/products/technical-discovery';
import { fetchApiPublic } from '@/lib/api-public';

export type SsrCatalogErrorKind =
  | 'invalid_query'
  | 'timeout'
  | 'network'
  | 'http_5xx'
  | 'http_4xx'
  | 'invalid_payload'
  | 'unknown';

export type SsrCatalogFailure = {
  kind: SsrCatalogErrorKind;
  status?: number;
  message: string;
  endpoint: string;
  timestamp: string;
};

export type InitialProductsFilters = {
  technical_filters_enabled?: boolean;
  filters?: unknown[];
  categories?: unknown[];
  companies?: unknown[];
  brands?: unknown[];
  price_range?: { min: number; max: number };
};

export type InitialProducts = {
  data: Product[];
  meta: { total: number; page: number; per_page: number; total_pages: number };
  filters: InitialProductsFilters | null;
  source?: 'live' | 'stale_cache';
  staleSince?: string | null;
  filtersDegraded?: boolean;
  filtersErrorKind?: SsrCatalogErrorKind | null;
};

export type InitialProductsResult =
  | {
      status: 'ok';
      data: InitialProducts;
      filtersDegraded: boolean;
      filtersError?: SsrCatalogFailure | null;
    }
  | {
      status: 'stale_fallback';
      data: InitialProducts;
      error: SsrCatalogFailure;
      filtersDegraded: boolean;
      filtersError?: SsrCatalogFailure | null;
    }
  | {
      status: 'invalid_query';
      data: null;
      reason: string;
    }
  | {
      status: 'unavailable';
      data: null;
      error: SsrCatalogFailure;
    };

const DEFAULT_PRODUCTS_SSR_TIMEOUT_MS = 6_000;
const STALE_CATALOG_TTL_MS = 30 * 60 * 1000; // 30 minutos de janela de resiliência
const MAX_STALE_ENTRIES = 25;

type CachedCatalogEntry = {
  snapshot: InitialProducts;
  cachedAt: number;
};

type CachedFiltersEntry = {
  filters: InitialProductsFilters;
  cachedAt: number;
};

const lastValidCatalogCache = new Map<string, CachedCatalogEntry>();
const lastValidFiltersCache = new Map<string, CachedFiltersEntry>();

const resolveSsrTimeoutMs = () => {
  const configured = Number(process.env.PRODUCTS_SSR_TIMEOUT_MS);
  return Number.isFinite(configured) && configured >= 1_000
    ? configured
    : DEFAULT_PRODUCTS_SSR_TIMEOUT_MS;
};

const readPositiveInt = (value: string | null) => {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : undefined;
};

const rememberValidCatalog = (cacheKey: string, snapshot: InitialProducts) => {
  if (lastValidCatalogCache.size >= MAX_STALE_ENTRIES && !lastValidCatalogCache.has(cacheKey)) {
    const oldestKey = lastValidCatalogCache.keys().next().value;
    if (oldestKey !== undefined) lastValidCatalogCache.delete(oldestKey);
  }
  lastValidCatalogCache.set(cacheKey, { snapshot, cachedAt: Date.now() });
};

const readValidCatalogFallback = (cacheKey: string): CachedCatalogEntry | null => {
  const entry = lastValidCatalogCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > STALE_CATALOG_TTL_MS) {
    lastValidCatalogCache.delete(cacheKey);
    return null;
  }
  return entry;
};

const rememberValidFilters = (cacheKey: string, filters: InitialProductsFilters) => {
  if (lastValidFiltersCache.size >= MAX_STALE_ENTRIES && !lastValidFiltersCache.has(cacheKey)) {
    const oldestKey = lastValidFiltersCache.keys().next().value;
    if (oldestKey !== undefined) lastValidFiltersCache.delete(oldestKey);
  }
  lastValidFiltersCache.set(cacheKey, { filters, cachedAt: Date.now() });
};

const readValidFiltersFallback = (cacheKey: string): InitialProductsFilters | null => {
  const entry = lastValidFiltersCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > STALE_CATALOG_TTL_MS) {
    lastValidFiltersCache.delete(cacheKey);
    return null;
  }
  return entry.filters;
};

export function __resetProductsSsrFallbackCacheForTests() {
  lastValidCatalogCache.clear();
  lastValidFiltersCache.clear();
}

export function classifySsrCatalogError(
  error: unknown,
  endpoint: string
): SsrCatalogFailure {
  const timestamp = new Date().toISOString();

  if (isApiError(error)) {
    if (error.isTimeout) {
      return { kind: 'timeout', status: error.status, message: error.message, endpoint, timestamp };
    }
    if (error.isNetworkError) {
      return { kind: 'network', status: error.status, message: error.message, endpoint, timestamp };
    }
    if (typeof error.status === 'number') {
      const kind: SsrCatalogErrorKind =
        error.status >= 500 ? 'http_5xx' : error.status >= 400 ? 'http_4xx' : 'unknown';
      return { kind, status: error.status, message: error.message, endpoint, timestamp };
    }
    return { kind: 'unknown', message: error.message, endpoint, timestamp };
  }

  if (isAbortError(error)) {
    return {
      kind: 'timeout',
      message: error instanceof Error ? error.message : 'SSR request timed out',
      endpoint,
      timestamp,
    };
  }

  if (error instanceof TypeError) {
    return {
      kind: 'network',
      message: error.message || 'SSR network failure',
      endpoint,
      timestamp,
    };
  }

  return {
    kind: 'unknown',
    message: error instanceof Error ? error.message : 'Unknown SSR catalog error',
    endpoint,
    timestamp,
  };
}

function parseProductsPayload(
  response: unknown,
  page: number
): { data: Product[]; meta: InitialProducts['meta'] } | null {
  const record =
    response && typeof response === 'object' && !Array.isArray(response)
      ? (response as Record<string, unknown>)
      : null;
  const data = Array.isArray(response) ? response : record?.data;
  if (!Array.isArray(data)) return null;

  const pageMeta =
    record?.meta && typeof record.meta === 'object'
      ? (record.meta as Record<string, unknown>)
      : {};
  const count = typeof pageMeta.total === 'number' ? pageMeta.total : data.length;
  const totalPages = typeof pageMeta.total_pages === 'number' ? pageMeta.total_pages : 1;

  return {
    data: data as Product[],
    meta: { total: count, page, per_page: 12, total_pages: totalPages },
  };
}

export const getInitialProductsResult = cache(
  async (search: string): Promise<InitialProductsResult> => {
    const params = new URLSearchParams(search);
    const query: Record<string, string | number | boolean> = {
      page: readPositiveInt(params.get('page')) || 1,
      per_page: 12,
      include_specs: false,
    };
    const q = params.get('search')?.trim();
    if (q) query.q = q.slice(0, 160);

    for (const key of ['category_id', 'company_id', 'brand_id'] as const) {
      const raw =
        key === 'category_id'
          ? params.get('category_id') || params.get('category')
          : params.get(key);
      if (key === 'brand_id' && raw?.includes(',')) {
        const ids = raw.split(',');
        if (ids.length > 50 || !ids.every((item) => /^[1-9]\d{0,14}$/.test(item))) {
          return { status: 'invalid_query', data: null, reason: 'invalid_brand_id_list' };
        }
        query[key] = Array.from(new Set(ids)).join(',');
        continue;
      }
      const id = readPositiveInt(raw);
      // Never render unfiltered SSR cards for a deep link the public API cannot express.
      if (raw && !id) {
        return { status: 'invalid_query', data: null, reason: `invalid_${key}` };
      }
      if (id) query[key] = id;
    }

    for (const key of ['price_min', 'price_max'] as const) {
      const value = Number(params.get(key));
      if (params.has(key) && Number.isFinite(value) && value > 0) query[key] = value;
    }
    if (params.get('supplier_verified') === 'true') query.supplier_verified = true;
    const supplierRating = params.get('supplier_min_rating');
    if (supplierRating && ['2', '3', '4', '5'].includes(supplierRating)) {
      query.supplier_min_rating = Number(supplierRating);
    }
    const sort = params.get('sort');
    if (sort && sort !== 'relevance') query.sort = sort.slice(0, 40);

    const technicalEnabled = process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true';
    const allFamilies = process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 === 'true';
    const family = params.get('product_type');
    const enabledFamily = enabledTechnicalFamily(family, allFamilies, technicalEnabled);
    const hasSpecs = Array.from(params.keys()).some((key) => key.startsWith('specs['));
    // The client and server must never display unfiltered products for an unsupported technical deep link.
    if ((family || hasSpecs) && !enabledFamily) {
      return { status: 'invalid_query', data: null, reason: 'unsupported_technical_link' };
    }

    const technicalParams = new URLSearchParams();
    if (enabledFamily) {
      query.product_type = enabledFamily;
      for (const [key, value] of params.entries()) {
        if (!key.startsWith('specs[')) continue;
        if (!/^specs\[[a-z0-9_]+\]\[(min|max|eq|in)\](\[\])?$/.test(key)) {
          return { status: 'invalid_query', data: null, reason: 'invalid_spec_parameter' };
        }
        technicalParams.append(key, value);
      }
    }

    const technicalSuffix = technicalParams.size ? `?${technicalParams.toString()}` : '';
    const facetQuery = { ...query };
    delete facetQuery.page;
    delete facetQuery.per_page;
    delete facetQuery.include_specs;
    delete facetQuery.sort;

    const productsEndpoint = `products${technicalSuffix}`;
    const filtersEndpoint = `products/filters${technicalSuffix}`;
    const timeoutMs = resolveSsrTimeoutMs();
    const cacheKey = JSON.stringify({ query, technicalSuffix });
    const filtersCacheKey = query.product_type
      ? JSON.stringify({ facetQuery, technicalSuffix })
      : 'global';

    const [productsSettled, filtersSettled] = await Promise.allSettled([
      fetchApiPublic<unknown>(productsEndpoint, {
        params: query,
        revalidate: 60,
        tags: ['products'],
        timeoutMs,
        silent: true,
      }),
      fetchApiPublic<unknown>(filtersEndpoint, {
        ...(query.product_type ? { params: facetQuery } : {}),
        revalidate: 300,
        tags: ['products-filters'],
        timeoutMs,
        silent: true,
      }),
    ]);

    let resolvedFilters: InitialProductsFilters | null = null;
    let filtersDegraded = false;
    let filtersError: SsrCatalogFailure | null = null;

    if (
      filtersSettled.status === 'fulfilled' &&
      filtersSettled.value &&
      typeof filtersSettled.value === 'object' &&
      !Array.isArray(filtersSettled.value)
    ) {
      resolvedFilters = filtersSettled.value as InitialProductsFilters;
      rememberValidFilters(filtersCacheKey, resolvedFilters);
    } else {
      filtersDegraded = true;
      filtersError =
        filtersSettled.status === 'rejected'
          ? classifySsrCatalogError(filtersSettled.reason, filtersEndpoint)
          : {
              kind: 'invalid_payload',
              message: 'Invalid products/filters SSR payload',
              endpoint: filtersEndpoint,
              timestamp: new Date().toISOString(),
            };
      resolvedFilters = readValidFiltersFallback(filtersCacheKey);
      console.warn('[SSR Products] Filters unavailable — continuing with catalog list', {
        endpoint: filtersEndpoint,
        errorKind: filtersError.kind,
        httpStatus: filtersError.status,
        timeoutMs,
        usedFiltersFallback: Boolean(resolvedFilters),
      });
    }

    let productsFailure: SsrCatalogFailure | null = null;
    if (productsSettled.status === 'fulfilled') {
      const parsed = parseProductsPayload(productsSettled.value, Number(query.page));
      if (parsed) {
        const snapshot: InitialProducts = {
          data: parsed.data,
          meta: parsed.meta,
          filters: resolvedFilters,
          source: 'live',
          staleSince: null,
          filtersDegraded,
          filtersErrorKind: filtersError?.kind ?? null,
        };
        rememberValidCatalog(cacheKey, snapshot);
        return {
          status: 'ok',
          data: snapshot,
          filtersDegraded,
          filtersError,
        };
      }
      productsFailure = {
        kind: 'invalid_payload',
        message: 'Unexpected products SSR response shape',
        endpoint: productsEndpoint,
        timestamp: new Date().toISOString(),
      };
    } else {
      productsFailure = classifySsrCatalogError(productsSettled.reason, productsEndpoint);
    }

    const staleEntry = readValidCatalogFallback(cacheKey);
    if (staleEntry) {
      const staleSince = new Date(staleEntry.cachedAt).toISOString();
      console.warn('[SSR Products] Serving last valid catalog snapshot after upstream failure', {
        endpoint: productsEndpoint,
        errorKind: productsFailure.kind,
        httpStatus: productsFailure.status,
        timeoutMs,
        staleSince,
        itemsCount: staleEntry.snapshot.data.length,
      });
      return {
        status: 'stale_fallback',
        data: {
          ...staleEntry.snapshot,
          filters: resolvedFilters ?? staleEntry.snapshot.filters,
          source: 'stale_cache',
          staleSince,
          filtersDegraded,
          filtersErrorKind: filtersError?.kind ?? null,
        },
        error: productsFailure,
        filtersDegraded,
        filtersError,
      };
    }

    console.error('[SSR Products] Catalog unavailable with no valid fallback snapshot', {
      endpoint: productsEndpoint,
      errorKind: productsFailure.kind,
      httpStatus: productsFailure.status,
      message: productsFailure.message,
      timeoutMs,
      queryKey: cacheKey,
    });

    return {
      status: 'unavailable',
      data: null,
      error: productsFailure,
    };
  }
);

export const getInitialProducts = cache(async (search: string): Promise<InitialProducts | null> => {
  const result = await getInitialProductsResult(search);
  return result.data;
});
