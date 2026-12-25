// =======================
// api-client.ts
// =======================

import {
  CampaignReviewProject,
  Category,
  Company,
  CompanyCatalogResponse,
  FinancingOption,
  Product,
  ProductReviewsResponse,
  Review,
  SocialProofReview,
  Banner,
  FinancialInstitution,
} from './api';
import { buildApiUrl, getApiRequestHeaders } from './api-config';
import { getAttribution, getCurrentUTMs } from './analytics/utm';
import { ApiError, toApiError, isAbortError } from './api-error';
import { refreshAuthSession } from './api';

// Re-export types so they can be imported from api-client
export type {
  CampaignReviewProject,
  Category,
  Company,
  CompanyCatalogResponse,
  FinancingOption,
  Product,
  ProductReviewsResponse,
  Review,
  SocialProofReview,
  Banner,
  FinancialInstitution,
};

export interface LocalSolarCategory {
  id: number;
  name: string;
  seo_url?: string | null;
  companies_count: number;
}

export interface LocalSolarProjectType {
  name: string;
  companies_count: number;
}

export interface LocalSolarLocation {
  scope: 'state' | 'city';
  state: string;
  state_name: string;
  city?: string | null;
  city_slug?: string | null;
  canonical_path: string;
  ranking_path?: string;
}

export interface LocalSolarMarketIntelligence {
  sample_size: number;
  installers_count: number;
  local_hq_count: number;
  regional_coverage_count: number;
  approved_reviews_count: number;
  weighted_avg_rating: number | null;
  oldest_founded_year: number | null;
  avg_years_active: number | null;
  top_services: Array<{ name: string; count: number }>;
  provenance?: {
    source: string;
    organic_ranking_policy: string;
    updated_at: string;
  };
}

export interface LocalSolarPageResponse {
  location: LocalSolarLocation;
  seo: {
    title: string;
    description: string;
    indexable: boolean;
    robots?: string;
    reason_codes?: string[];
    quality_score?: number | null;
    publication_tier?: string | null;
  };
  stats: {
    total_companies: number;
    verified_companies: number;
    featured_companies: number;
    sponsored_companies: number;
    installers_count?: number;
    generated_at: string;
  };
  market_intelligence?: LocalSolarMarketIntelligence;
  categories: LocalSolarCategory[];
  project_types?: LocalSolarProjectType[];
  sponsored_companies?: Company[];
  featured_companies: Company[];
  companies: Company[];
  nearby_locations: Array<{
    state: string;
    city: string;
    href: string;
    companies_count: number;
    distance_km?: number | null;
  }>;
  filters: {
    q?: string;
    category_ids?: number[];
    project_types?: string[];
    featured?: string;
    verified?: string;
    min_rating?: string;
    sort?: string;
  };
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
    first_page: boolean;
    last_page: boolean;
    prev_page?: number | null;
    next_page?: number | null;
  };
}

export type ProductComparisonReason =
  | 'conditions_unverified'
  | 'template_not_shared'
  | 'unit_unverified'
  | 'unit_mismatch'
  | 'value_unknown';

export interface ProductComparisonValue {
  status?: 'not_applicable' | 'missing' | 'verified' | 'source_reported' | 'conflicted' | 'revoked';
  evidence_state?: 'conflicted' | 'revoked';
  product_id: number;
  value: unknown;
  unit: string | null;
  evidence?: { status: 'verified'; source_url: string; document_revision: string; measurement_condition: string };
}

export interface ProductComparisonRow {
  family?: string;
  key: string;
  label: string;
  unit: string | null;
  type: string;
  values: ProductComparisonValue[];
  reason?: ProductComparisonReason;
}

export interface ProductComparisonResponse {
  comparison_mode?: 'homogeneous' | 'heterogeneous' | 'unresolved';
  product_families?: Record<string, string[]>;
  presentation_rows?: ProductComparisonRow[];
  products: Product[];
  comparisons: ProductComparisonRow[];
  non_comparable: ProductComparisonRow[];
  error?: string;
}

const SAFE_API_CACHE = new Map<string, { expiresAt: number; data: unknown }>();
const SAFE_API_IN_FLIGHT = new Map<string, Promise<unknown>>();
const SAFE_API_DEFAULT_TTL_MS = 5 * 60 * 1000;
const SAFE_API_MAX_RETRIES = 3;
const SAFE_API_RATE_LIMIT_BLOCK_MS = 3_000; // Reduced from 15s to 3s
const SAFE_API_NETWORK_BLOCK_MS = 2_000; // Reduced from 5s to 2s
const SAFE_API_BLOCKED_UNTIL = new Map<string, number>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isPublicCacheableEndpoint = (endpoint: string) =>
  /^(categories|companies|local_solar_pages|products|states|banners)/i.test(
    endpoint.replace(/^\/+/, '')
  );

// Utility functions to manage rate limiting
export const clearRateLimitBlock = (endpoint?: string) => {
  if (endpoint) {
    SAFE_API_BLOCKED_UNTIL.delete(`GET:${endpoint}`);
    console.log(`[API] Cleared rate limit block for: ${endpoint}`);
  } else {
    SAFE_API_BLOCKED_UNTIL.clear();
    console.log('[API] Cleared all rate limit blocks');
  }
};

export const getRateLimitStatus = () => {
  const blocked: Array<{ endpoint: string; until: Date }> = [];
  SAFE_API_BLOCKED_UNTIL.forEach((until, key) => {
    if (until > Date.now()) {
      blocked.push({ endpoint: key, until: new Date(until) });
    }
  });
  return blocked;
};

// ------------------
// ConfiguraÃ§Ã£o
// ------------------
// Use internal Docker network URL for server-side requests, browser URL for client-side
// FunÃ§Ã£o auxiliar para montar query params como sufixo seguro
const buildQueryParams = (params: Record<string, any>) => {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      if (Array.isArray(value)) {
        value.forEach((v) => {
          if (v !== undefined && v !== null) {
            queryParams.append(`${key}[]`, v.toString());
          }
        });
      } else {
        queryParams.append(key, value.toString());
      }
    }
  });
  const qs = queryParams.toString();
  return qs ? `?${qs}` : '';
};

function attachSignalToPromise<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    const reason =
      signal.reason || new DOMException('The user aborted a request.', 'AbortError');
    return Promise.reject(reason);
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const reason =
        signal.reason || new DOMException('The user aborted a request.', 'AbortError');
      reject(reason);
    };

    const cleanup = () => {
      signal.removeEventListener('abort', onAbort);
    };

    signal.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}

// ------------------
// Função genérica com fetch seguro (SSR friendly)
// ------------------
export async function fetchApiSafe<T>(endpoint: string, options: any = {}): Promise<T> {
  const url = buildApiUrl(endpoint);
  const requestOptions: any = { ...options };
  const dedupeRequest = requestOptions.dedupe !== false;
  const skipRateLimitWait = requestOptions.skipRateLimitWait === true;
  const onResponseHeaders = requestOptions.onResponseHeaders as
    | ((headers: Headers) => void)
    | undefined;
  delete requestOptions.dedupe;
  delete requestOptions.skipRateLimitWait;
  delete requestOptions.onResponseHeaders;
  const callerSignal: AbortSignal | undefined = requestOptions.signal;

  if (callerSignal?.aborted) {
    const reason =
      callerSignal.reason || new DOMException('The user aborted a request.', 'AbortError');
    return Promise.reject(reason);
  }

  const normalizedEndpoint = endpoint.replace(/^\//, '');
  const method = (requestOptions.method || 'GET').toString().toUpperCase();
  const maxRetries = Number.isFinite(requestOptions.retries)
    ? Number(requestOptions.retries)
    : SAFE_API_MAX_RETRIES;
  const cacheTtlMs = Number.isFinite(requestOptions.cacheTtlMs)
    ? Number(requestOptions.cacheTtlMs)
    : SAFE_API_DEFAULT_TTL_MS;
  const shouldUseCache =
    method === 'GET' &&
    cacheTtlMs > 0 &&
    requestOptions.noCache !== true &&
    isPublicCacheableEndpoint(normalizedEndpoint);
  const cacheKey = `${method}:${url}`;
  const throttleKey = `${method}:${normalizedEndpoint}`;
  const blockedUntil = SAFE_API_BLOCKED_UNTIL.get(throttleKey) || 0;
  if (Date.now() < blockedUntil) {
    console.warn(
      `[API] Rate limited until ${new Date(blockedUntil).toISOString()}, trying cached data`
    );

    // Try to use cached data if available
    if (shouldUseCache) {
      const cached = SAFE_API_CACHE.get(cacheKey);
      if (cached) {
        console.log('[API] Using cached data due to rate limit');
        return cached.data as T;
      }
    }

    // If no cache and it's a public endpoint, wait and retry once
    if (isPublicCacheableEndpoint(normalizedEndpoint) && !skipRateLimitWait) {
      const waitTime = Math.min(blockedUntil - Date.now(), 3000); // Max 3s wait
      console.log(`[API] Waiting ${waitTime}ms before retry...`);
      await sleep(waitTime);
      SAFE_API_BLOCKED_UNTIL.delete(throttleKey); // Clear block after wait
    } else if (skipRateLimitWait) {
      throw new ApiError('[429] Muitas solicitações. Por favor, tente novamente mais tarde.', {
        status: 429,
        url,
        method,
      });
    } else {
      throw new ApiError('[429] Muitas solicitações. Por favor, tente novamente mais tarde.', {
        status: 429,
        url,
        method,
      });
    }
  }

  if (shouldUseCache) {
    const cached = SAFE_API_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    if (cached && cached.expiresAt <= Date.now()) {
      SAFE_API_CACHE.delete(cacheKey);
    }
  }

  if (method === 'GET' && dedupeRequest) {
    const inFlight = SAFE_API_IN_FLIGHT.get(cacheKey);
    if (inFlight) {
      return attachSignalToPromise(inFlight as Promise<T>, callerSignal);
    }
  }

  const defaultHeaders: Record<string, string> = getApiRequestHeaders({
    'Content-Type': 'application/json',
  });

  const shouldAttachUtm =
    method !== 'GET' &&
    (normalizedEndpoint.startsWith('leads/wizard_create') ||
      normalizedEndpoint.startsWith('analytics') ||
      normalizedEndpoint.startsWith('banner_events'));

  if (shouldAttachUtm && typeof window !== 'undefined') {
    const utm = getCurrentUTMs();
    const attribution = getAttribution();

    let bodyPayload: any = requestOptions.body;
    if (typeof bodyPayload === 'string') {
      try {
        bodyPayload = JSON.parse(bodyPayload);
      } catch {
        bodyPayload = {};
      }
    }

    if (bodyPayload === null || bodyPayload === undefined) {
      bodyPayload = {};
    }

    if (typeof bodyPayload === 'object') {
      if (Object.keys(utm).length > 0 && !bodyPayload.utm) {
        bodyPayload.utm = utm;
      }
      if (attribution && !bodyPayload.attribution) {
        bodyPayload.attribution = attribution;
      }
    }

    requestOptions.body = JSON.stringify(bodyPayload);
  }

  // Para requisições GET compartilhadas no SAFE_API_IN_FLIGHT,
  // desacoplamos o signal do chamador do transporte nativo.
  const transportOptions =
    method === 'GET' && dedupeRequest
      ? (() => {
          const { signal: _callerSignal, ...rest } = requestOptions;
          return rest;
        })()
      : requestOptions;

  const executeRequest = async (): Promise<T> => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        console.log('[API] Request ->', method, url);

        const response = await fetch(url, {
          ...transportOptions,
          headers: {
            ...defaultHeaders,
            ...transportOptions.headers,
          },
          credentials: transportOptions.credentials || 'include',
        });

        if (response.ok && onResponseHeaders) {
          try {
            onResponseHeaders(response.headers);
          } catch {
            // Optional response metadata must not change the request result.
          }
        }

        const responseBody = await response.json().catch(() => null);
        if (!response.ok) {
          if (response.status === 429) {
            const retryAfterRaw = response.headers.get('retry-after');
            const retryAfterSeconds = retryAfterRaw ? Number(retryAfterRaw) : NaN;
            const retryAfterMs =
              Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? retryAfterSeconds * 1000
                : SAFE_API_RATE_LIMIT_BLOCK_MS;
            SAFE_API_BLOCKED_UNTIL.set(throttleKey, Date.now() + retryAfterMs);
          }

          if (response.status === 401 && responseBody) {
            if (options.skipAuthRefresh !== true && !options._retry && (await refreshAuthSession())) {
              return fetchApiSafe<T>(endpoint, { ...options, _retry: true });
            }

            const errorCode = responseBody.code;
            const errorMsg = responseBody.error || responseBody.message || '';
            if (
              errorCode === 'TOKEN_REVOKED' ||
              errorCode === 'SESSION_EXPIRED' ||
              errorMsg.toLowerCase().includes('revoked') ||
              errorMsg.toLowerCase().includes('session expired')
            ) {
              if (typeof window !== 'undefined') {
                localStorage.removeItem('auth');
                localStorage.removeItem('user');
                sessionStorage.clear();
                document.cookie.split(';').forEach((c) => {
                  document.cookie = c
                    .replace(/^ +/, '')
                    .replace(/=.*/, `=;expires=${new Date().toUTCString()};path=/`);
                });
                window.location.href = '/login?reason=session_expired';
              }
              throw new Error('Session expired. Please login again.');
            }
          }

          const errorData = responseBody || { error: `API Error (${response.status})` };
          const message =
            errorData?.error || errorData?.message || response.statusText || 'API Error';
          const apiError = new ApiError(`[${response.status}] ${message}`, {
            status: response.status,
            code: errorData?.code,
            url,
            method,
            details: responseBody,
            requestId: response.headers.get('x-request-id') || undefined,
          });

          const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes(method);
          const retryableStatus =
            response.status === 404 || response.status >= 500;
          const shouldRetry = isIdempotent && retryableStatus && attempt < maxRetries - 1;
          if (shouldRetry) {
            const delay = 300 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
            await sleep(delay);
            continue;
          }

          if (response.status === 404 && options?.fallback !== undefined) {
            return options.fallback;
          }
          if (options?.fallback !== undefined) {
            return options.fallback;
          }
          throw apiError;
        }

        if (shouldUseCache) {
          SAFE_API_CACHE.set(cacheKey, {
            expiresAt: Date.now() + cacheTtlMs,
            data: responseBody,
          });
        }

        return responseBody;
      } catch (error) {
        if (isAbortError(error)) {
          throw toApiError(error, { url, method });
        }

        const apiError = toApiError(error, {
          url,
          method,
          isNetworkError: error instanceof TypeError,
        });

        if (apiError.isNetworkError) {
          SAFE_API_BLOCKED_UNTIL.set(throttleKey, Date.now() + SAFE_API_NETWORK_BLOCK_MS);
        }

        const status = (apiError as any)?.status;
        const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes(method);
        const shouldRetryNetwork =
          isIdempotent && apiError.isNetworkError && attempt < maxRetries - 1;
        const shouldRetryStatus =
          isIdempotent &&
          attempt < maxRetries - 1 &&
          (status === 404 || (typeof status === 'number' && status >= 500));

        if (shouldRetryNetwork || shouldRetryStatus) {
          const delay = 300 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
          await sleep(delay);
          continue;
        }

        console.error(`[API] Failed to access ${url}:`, apiError);
        throw apiError;
      }
    }

    throw new ApiError('API request failed after retries', { url, method });
  };

  if (method === 'GET' && dedupeRequest) {
    let promise = SAFE_API_IN_FLIGHT.get(cacheKey) as Promise<T> | undefined;
    if (!promise) {
      promise = executeRequest().finally(() => {
        SAFE_API_IN_FLIGHT.delete(cacheKey);
      });
      SAFE_API_IN_FLIGHT.set(cacheKey, promise as Promise<unknown>);
    }
    return attachSignalToPromise(promise, callerSignal);
  }

  return attachSignalToPromise(executeRequest(), callerSignal);
}

// ------------------
// APIs EspecÃ­ficas
// ------------------

// Empresas
export const companiesApiSafe = {
  getAll: async (params?: {
    status?: string;
    featured?: boolean;
    category_id?: number;
    category_ids?: number[];
    limit?: number;
    include?: string;
    sort?: string;
    q?: string;
    state?: string[] | string;
    city?: string[] | string;
    serves_state?: string[] | string;
    serves_city?: string[] | string;
    min_rating?: number;
    verified?: boolean;
    has_reviews?: boolean;
    page?: number;
    per_page?: number;
    fields?: 'card' | 'map';
    signal?: AbortSignal;
  }): Promise<Company[]> => {
    try {
      const { signal, ...queryParams } = params || {};
      const url = `companies${buildQueryParams(queryParams)}`;
      const response = await fetchApiSafe<any>(url, { signal });

      // Verificar se a resposta é um array diretamente ou um objeto com a propriedade 'companies'
      if (Array.isArray(response)) {
        return response;
      } else if (response && Array.isArray(response.data)) {
        return response.data;
      } else if (response && Array.isArray(response.companies)) {
        return response.companies;
      }
      return [];
    } catch (error) {
      if (isAbortError(error) || params?.signal?.aborted) {
        throw error;
      }
      console.error('Error fetching companies:', error);
      if (typeof window === 'undefined') {
        return [];
      }
      throw error;
    }
  },

  getAllPaginated: async (params?: {
    status?: string;
    featured?: boolean;
    category_id?: number;
    category_ids?: number[];
    sort?: string;
    q?: string;
    state?: string[] | string;
    city?: string[] | string;
    serves_state?: string[] | string;
    serves_city?: string[] | string;
    min_rating?: number;
    verified?: boolean;
    has_reviews?: boolean;
    page?: number;
    per_page?: number;
    fields?: 'card' | 'map';
    financing_enabled?: boolean;
    whatsapp_enabled?: boolean;
    latitude?: number;
    longitude?: number;
    radius_km?: number;
    lat?: number;
    lng?: number;
    signal?: AbortSignal;
    requestOptions?: {
      retries?: number;
      cacheTtlMs?: number;
      noCache?: boolean;
      dedupe?: boolean;
      skipRateLimitWait?: boolean;
      cache?: RequestCache;
    };
  }): Promise<{ data: Company[]; meta?: { pagination?: any } }> => {
    try {
      const { signal, requestOptions, ...queryParams } = params || {};
      const url = `companies${buildQueryParams(queryParams)}`;

      const response = await fetchApiSafe<any>(url, { signal, ...requestOptions });

      if (response && Array.isArray(response.data)) {
        return { data: response.data, meta: response.meta };
      }
      if (Array.isArray(response)) {
        return { data: response };
      }

      console.warn(
        '[companiesApiSafe.getAllPaginated] Unexpected response format, returning empty array'
      );
      return { data: [] };
    } catch (error) {
      if (isAbortError(error) || params?.signal?.aborted) {
        throw error;
      }
      console.error('[companiesApiSafe.getAllPaginated] Error:', error);
      if (typeof window === 'undefined') {
        return { data: [] };
      }
      throw error;
    }
  },

  getTotalCount: async (params?: {
    status?: string;
    featured?: boolean;
    category_id?: number;
    category_ids?: number[];
    sort?: string;
    q?: string;
    state?: string[] | string;
    city?: string[] | string;
    serves_state?: string[] | string;
    serves_city?: string[] | string;
    min_rating?: number;
    verified?: boolean;
    has_reviews?: boolean;
    fields?: 'card' | 'map';
    financing_enabled?: boolean;
    whatsapp_enabled?: boolean;
    latitude?: number;
    longitude?: number;
    radius_km?: number;
    lat?: number;
    lng?: number;
    signal?: AbortSignal;
  }): Promise<number | null> => {
    try {
      const { signal, ...countParams } = params || {};
      const countRes = await fetchApiSafe<{ count: number }>(
        `companies/count${buildQueryParams(countParams)}`,
        {
          signal,
          retries: 1,
          cacheTtlMs: 0,
          noCache: true,
          dedupe: false,
          skipRateLimitWait: true,
          cache: 'no-store',
        }
      );
      if (typeof countRes?.count === 'number') {
        return countRes.count;
      }

      // Fallback
      const response = await companiesApiSafe.getAllPaginated({
        ...countParams,
        page: 1,
        per_page: 1,
        signal,
        requestOptions: {
          retries: 1,
          cacheTtlMs: 0,
          noCache: true,
          dedupe: false,
          skipRateLimitWait: true,
          cache: 'no-store',
        },
      });

      const total = Number(response?.meta?.pagination?.total);
      if (Number.isFinite(total) && total >= 0) {
        return total;
      }

      return null;
    } catch (error) {
      if (isAbortError(error) || params?.signal?.aborted) {
        throw error;
      }
      console.error('[companiesApiSafe.getTotalCount] Error:', error);
      return null;
    }
  },

  getById: async (id: number | string, options?: { signal?: AbortSignal }): Promise<Company | null> => {
    const slugCandidate = typeof id === 'string' && !/^\d+$/.test(id);

    try {
      console.log(`[companiesApiSafe.getById] Fetching company by ID: ${id}`);
      const response = await fetchApiSafe<any>(`companies/${encodeURIComponent(id)}`, {
        retries: 1,
        signal: options?.signal,
      });

      if (response) {
        console.log('[companiesApiSafe.getById] Raw response:', response);

        // Backend retorna: { company: { ... } }
        // Precisamos desembrulhar para pegar apenas o objeto company
        if (response.company) {
          console.log('[companiesApiSafe.getById] Unwrapped company:', {
            id: response.company.id,
            name: response.company.name,
            slug: response.company.slug,
            status: response.company.status,
          });
          return response.company;
        }

        // Se já vier desembrulhado (compatibilidade)
        if (response.id) {
          return response;
        }
      }

      if (slugCandidate) {
        console.warn(
          `[companiesApiSafe.getById] Direct lookup returned empty for slug candidate, checking by_slug: ${id}`
        );
        const bySlug = await fetchApiSafe<any>(`companies/by_slug/${encodeURIComponent(id)}`, {
          retries: 1,
        });
        if (bySlug?.company) return bySlug.company;
        if (bySlug?.id) return bySlug;
      }

      console.warn('[companiesApiSafe.getById] Returning null - could not parse company data');
      return null;
    } catch (error) {
      if (slugCandidate) {
        console.warn(
          `[companiesApiSafe.getById] Direct ID lookup failed for slug candidate ${id}, attempting by_slug fallback:`,
          error
        );
        try {
          const bySlug = await fetchApiSafe<any>(`companies/by_slug/${encodeURIComponent(id)}`, {
            retries: 1,
          });
          if (bySlug?.company) return bySlug.company;
          if (bySlug?.id) return bySlug;
        } catch (fallbackError) {
          console.error(
            `[companiesApiSafe.getById] Fallback to by_slug also failed for ${id}:`,
            fallbackError
          );
        }
      } else {
        console.error(`Error fetching company with ID ${id}:`, error);
      }
      return null;
    }
  },

  getBySlug: async (slug: string): Promise<Company | null> => {
    try {
      const response = await fetchApiSafe<any>(`companies/by_slug/${encodeURIComponent(slug)}`);
      if (response?.company) return response.company;
      if (response?.id) return response;
      return null;
    } catch (error) {
      console.error(`Error fetching company with slug ${slug}:`, error);
      return null;
    }
  },

  getStates: async (): Promise<string[]> => {
    try {
      const response = await fetchApiSafe<{ states: string[] }>('companies/states');
      return response.states || [];
    } catch (error) {
      console.error('Error fetching states:', error);
      throw error;
    }
  },

  getCities: async (state?: string): Promise<string[]> => {
    try {
      const url = `companies/cities${state ? `?state=${encodeURIComponent(state)}` : ''}`;
      const response = await fetchApiSafe<{ cities: string[] }>(url);
      return response.cities || [];
    } catch (error) {
      console.error('Error fetching cities:', error);
      throw error;
    }
  },

  getGeographicCities: async (
    state: string,
    signal?: AbortSignal
  ): Promise<{ uf: string; cities: string[]; revision: string }> => {
    const uf = state.trim().toUpperCase();
    let headerRevision = 'legacy';
    const response = await fetchApiSafe<{ cities?: unknown; revision?: unknown }>(
      `companies/cities?state=${encodeURIComponent(uf)}`,
      {
        signal,
        retries: 1,
        cacheTtlMs: 0,
        noCache: true,
        cache: 'no-cache',
        credentials: 'omit',
        dedupe: false,
        skipRateLimitWait: true,
        onResponseHeaders: (headers: Headers) => {
          headerRevision = headers.get('x-locations-version') || 'legacy';
        },
      }
    );

    return {
      uf,
      cities: Array.isArray(response?.cities)
        ? response.cities.filter((city): city is string => typeof city === 'string')
        : [],
      revision:
        typeof response?.revision === 'string' && response.revision.trim()
          ? response.revision
          : headerRevision,
    };
  },

  getCatalog: async (
    companyId: number,
    category: string | number
  ): Promise<CompanyCatalogResponse | null> => {
    try {
      return await fetchApiSafe<CompanyCatalogResponse>(
        `companies/${companyId}/catalog${buildQueryParams({ category })}`
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      console.error(`Error fetching catalog for company ${companyId}:`, error);
      throw error;
    }
  },

  getSocialProof: async (
    companyId: number,
    params?: { limit?: number }
  ): Promise<{
    company_id: number;
    company_slug?: string;
    total_featured_reviews: number;
    generated_at: string;
    reviews: SocialProofReview[];
  }> => {
    const query = buildQueryParams(params || {});
    return fetchApiSafe<{
      company_id: number;
      company_slug?: string;
      total_featured_reviews: number;
      generated_at: string;
      reviews: SocialProofReview[];
    }>(`companies/${companyId}/social_proof${query}`);
  },
};

// Categorias
export const categoriesApiSafe = {
  getAll: async (params?: {
    status?: string;
    featured?: boolean;
    category_id?: number;
    limit?: number;
    include_subcategories?: boolean;
  }): Promise<Category[]> => {
    try {
      const url = `categories${buildQueryParams(params || {})}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('Error fetching categories:', error);
      // Return empty array on error to prevent breaking the UI
      return [];
    }
  },
  getById: async (id: number): Promise<Category | null> => {
    try {
      const response = await fetchApiSafe<Category>(`categories/${id}`);
      return response || null;
    } catch (error) {
      console.error(`Error fetching category with ID ${id}:`, error);
      // Return null on error to prevent breaking the UI
      return null;
    }
  },
  getBySlug: async (slug: string): Promise<Category | null> => {
    try {
      const response = await fetchApiSafe<Category>(`categories/by_slug/${slug}`);
      return response || null;
    } catch (error) {
      console.error(`Error fetching category with slug ${slug}:`, error);
      // Return null on error to prevent breaking the UI
      return null;
    }
  },
  getTree: async (): Promise<Category[]> => {
    try {
      const response = await fetchApiSafe<any>('categories/tree');
      if (Array.isArray(response)) return response;
      if (response && Array.isArray(response.data)) return response.data;
      if (response && Array.isArray(response.categories)) return response.categories;
      return [];
    } catch (error) {
      console.error('Error fetching category tree:', error);
      return [];
    }
  },
};

// AvaliaÃ§Ãµes (Reviews)
export const reviewsApiSafe = {
  getAll: async (params?: { limit?: number; company_id?: number }): Promise<Review[]> => {
    try {
      const url = `reviews${buildQueryParams(params || {})}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('Error fetching reviews:', error);
      // Return empty array on error to prevent breaking the UI
      return [];
    }
  },
  getById: async (id: number): Promise<Review | null> => {
    try {
      return await fetchApiSafe<Review>(`reviews/${id}`);
    } catch (error) {
      console.error(`Error fetching review with ID ${id}:`, error);
      // Return null on error to prevent breaking the UI
      return null;
    }
  },
  getByCompany: async (companyId: number): Promise<Review[]> => {
    try {
      const url = `reviews${buildQueryParams({ company_id: companyId })}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.data)) {
        return response.data;
      }
      if (response && Array.isArray(response.reviews)) {
        return response.reviews;
      }
      return [];
    } catch (error) {
      console.error(`Error fetching reviews for company ${companyId}:`, error);
      return [];
    }
  },
};

export const localSolarPagesApi = {
  get: async (
    state: string,
    city?: string | null,
    params?: {
      vertical?: string;
      q?: string;
      category_ids?: number[] | string[] | string;
      project_types?: string[] | string;
      featured?: boolean | string;
      verified?: boolean | string;
      min_rating?: number | string;
      sort?: string;
      page?: number | string;
      per_page?: number | string;
    }
  ): Promise<LocalSolarPageResponse | null> => {
    try {
      const endpoint = city
        ? `local_solar_pages/${encodeURIComponent(state)}/${encodeURIComponent(city)}`
        : `local_solar_pages/${encodeURIComponent(state)}`;

      return await fetchApiSafe<LocalSolarPageResponse>(
        `${endpoint}${buildQueryParams(params || {})}`
      );
    } catch (error: any) {
      console.error('[localSolarPagesApi.get] Error:', error);
      if (error?.status === 404) {
        return null;
      }
      throw error;
    }
  },
};

// Banners API
export const bannersApiSafe = {
  getByPosition: async (position: string, categoryId?: number): Promise<Banner[]> => {
    try {
      const params: Record<string, any> = { position };
      if (categoryId) params.category_id = categoryId;
      const url = `banners${buildQueryParams(params)}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) return response;
      if (response && Array.isArray(response.data)) return response.data;
      if (response && Array.isArray(response.banners)) return response.banners;
      return [];
    } catch (error) {
      console.error('Error fetching banners:', error);
      return [];
    }
  },
};

// Produtos
export const productsApiSafe = {
  getAll: async (params?: {
    category_id?: number;
    company_id?: number;
    brand_id?: number;
    price_min?: number;
    price_max?: number;
    featured?: boolean;
    limit?: number;
    include_specs?: boolean;
    q?: string;
    sort?: string;
    page?: number;
    per_page?: number;
  }): Promise<Product[]> => {
    try {
      const url = `products${buildQueryParams(params || {})}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('Error fetching products:', error);
      // Return empty array on error to prevent breaking the UI
      return [];
    }
  },
  getAllPaginated: async (params?: {
    category_id?: number;
    company_id?: number;
    brand_id?: number | string;
    supplier_verified?: boolean;
    supplier_min_rating?: number;
    price_min?: number;
    price_max?: number;
    featured?: boolean;
    limit?: number;
    include_specs?: boolean;
    q?: string;
    sort?: string;
    page?: number;
    per_page?: number;
    locale?: string;
    signal?: AbortSignal;
    product_type?: string;
    technicalQuery?: string;
  }): Promise<{
    data: Product[];
    meta: { total: number; page: number; per_page: number; total_pages: number };
  }> => {
    try {
      const { signal, technicalQuery, ...queryParams } = params || {};
      const query = new URLSearchParams(buildQueryParams(queryParams));
      if (technicalQuery) new URLSearchParams(technicalQuery).forEach((value, key) => { if (key.startsWith('specs[')) query.append(key, value); });
      const url = `products${query.size ? '?' + query.toString() : ''}`;
      const response = await fetchApiSafe<any>(url, { signal, ...(queryParams.locale ? { noCache: true, cache: 'no-store' } : {}) });
      if (response && Array.isArray(response.data)) {
        return {
          data: response.data,
          meta: response.meta || {
            total: response.data.length,
            page: 1,
            per_page: response.data.length,
            total_pages: 1,
          },
        };
      }
      if (Array.isArray(response)) {
        return {
          data: response,
          meta: { total: response.length, page: 1, per_page: response.length, total_pages: 1 },
        };
      }
      if (params?.signal) throw new Error('Invalid catalog response');
      return { data: [], meta: { total: 0, page: 1, per_page: 12, total_pages: 0 } };
    } catch (error) {
      if (isAbortError(error) || params?.signal || params?.product_type || params?.technicalQuery) throw error;
      console.error('Error fetching products paginated:', error);
      return { data: [], meta: { total: 0, page: 1, per_page: 12, total_pages: 0 } };
    }
  },
  getById: async (id: number): Promise<Product | null> => {
    try {
      return await fetchApiSafe<Product>(`products/${id}`);
    } catch (error) {
      console.error(`Error fetching product with ID ${id}:`, error);
      // Return null on error to prevent breaking the UI
      return null;
    }
  },
  getReviews: async (
    id: number,
    params?: { limit?: number; category_id?: number }
  ): Promise<ProductReviewsResponse | null> => {
    try {
      return await fetchApiSafe<ProductReviewsResponse>(
        `products/${id}/reviews${buildQueryParams(params || {})}`
      );
    } catch (error) {
      console.error(`Error fetching reviews for product ${id}:`, error);
      return null;
    }
  },
  getByCompany: async (companyId: number): Promise<Product[]> => {
    try {
      const url = `products${buildQueryParams({ company_id: companyId })}`;
      const response = await fetchApiSafe<any>(url);
      if (Array.isArray(response)) {
        return response;
      }
      if (response && Array.isArray(response.data)) {
        return response.data;
      }
      if (response && !Array.isArray(response) && Array.isArray(response.products)) {
        return response.products;
      }
      return [];
    } catch (error) {
      console.error(`Error fetching products for company ${companyId}:`, error);
      return [];
    }
  },
  getByCompanyPaginated: async (
    companyId: number,
    options?: { page?: number; perPage?: number; signal?: AbortSignal }
  ): Promise<{
    data: Product[];
    meta: { total: number; page: number; per_page: number; total_pages: number };
  }> => {
    const page = options?.page && options.page > 0 ? options.page : 1;
    const perPage = options?.perPage && options.perPage > 0 ? options.perPage : 12;
    const url = `products${buildQueryParams({ company_id: companyId, page, per_page: perPage })}`;
    const response = await fetchApiSafe<{
      data?: Product[];
      products?: Product[];
      meta?: { total?: number; page?: number; per_page?: number; total_pages?: number };
    } | Product[]>(url, { signal: options?.signal });
    if (response && !Array.isArray(response) && Array.isArray(response.data)) {
      const total = Number(response.meta?.total ?? response.data.length);
      const totalPages = Number(
        response.meta?.total_pages ?? Math.max(1, Math.ceil(total / perPage))
      );
      return {
        data: response.data,
        meta: {
          total: Number.isFinite(total) ? total : response.data.length,
          page: Number(response.meta?.page ?? page) || page,
          per_page: Number(response.meta?.per_page ?? perPage) || perPage,
          total_pages: Number.isFinite(totalPages) && totalPages > 0 ? totalPages : 1,
        },
      };
    }
    if (response && !Array.isArray(response) && Array.isArray(response.products)) {
      return {
        data: response.products,
        meta: {
          total: response.products.length,
          page: 1,
          per_page: perPage,
          total_pages: 1,
        },
      };
    }
    if (Array.isArray(response)) {
      return {
        data: response,
        meta: {
          total: response.length,
          page: 1,
          per_page: perPage,
          total_pages: 1,
        },
      };
    }
    throw new Error(`Invalid products payload for company ${companyId}`);
  },
  getFilters: async (query?: string, signal?: AbortSignal): Promise<any> => {
    try {
      return await fetchApiSafe<any>(`products/filters${query ? '?' + query : ''}`, { signal, ...(query ? { noCache: true, cache: 'no-store' } : {}) });
    } catch (error) {
      if (isAbortError(error) || query || signal) throw error;
      console.error('Error fetching product filters:', error);
      return { filters: [] };
    }
  },
  compare: async (ids: number[]): Promise<ProductComparisonResponse> => {
    try {
      const url = `products/compare${buildQueryParams({ ids })}`;
      return await fetchApiSafe<ProductComparisonResponse>(url, { noCache: true, cache: 'no-store' });
    } catch (error) {
      console.error('Error comparing products:', error);
      return { products: [], comparisons: [], non_comparable: [], error: 'comparison_unavailable' };
    }
  },
};

export const campaignReviewsApiSafe = {
  getAll: async (params?: {
    company_id?: number;
    product_id?: number;
    sponsored?: boolean;
    limit?: number;
  }): Promise<CampaignReviewProject[]> => {
    try {
      const url = `campaign_reviews${buildQueryParams(params || {})}`;
      const response = await fetchApiSafe<any>(url);
      const items = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : [];
      const limit = params?.limit;
      return typeof limit === 'number' && limit > 0 ? items.slice(0, limit) : items;
    } catch (error) {
      console.error('Error fetching campaign reviews:', error);
      return [];
    }
  },
  getById: async (id: number): Promise<CampaignReviewProject | null> => {
    try {
      return await fetchApiSafe<CampaignReviewProject>(`campaign_reviews/${id}`);
    } catch (error) {
      console.error(`Error fetching campaign review with ID ${id}:`, error);
      return null;
    }
  },
};

// Leads
export const leadsApiSafe = {
  create: async (lead: any): Promise<any> => {
    try {
      return await fetchApiSafe<any>('leads', {
        method: 'POST',
        body: JSON.stringify({ lead }),
      });
    } catch (error) {
      console.error('Error creating lead:', error);
      throw error;
    }
  },
};

export const leadsWizardApi = {
  create: async (payload: {
    lead: Record<string, any>;
    preferred_company_id?: number;
    decision_context?: Record<string, unknown>;
  }, idempotencyKey?: string): Promise<any> => {
    return await fetchApiSafe<any>('leads/wizard_create', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(payload),
    });
  },
  sendEmailCode: async (leadId: number): Promise<any> => {
    return await fetchApiSafe<any>(`leads/${leadId}/send_otp`, { method: 'POST' });
  },
  resendEmailCode: async (leadId: number): Promise<any> => {
    return await fetchApiSafe<any>(`leads/${leadId}/resend_otp`, { method: 'POST' });
  },
  verifyEmailCode: async (leadId: number, verificationCode: string): Promise<any> => {
    const normalizedCode = verificationCode.trim();
    if (!/^\d{6}$/.test(normalizedCode)) {
      throw new Error('Codigo de verificacao invalido');
    }

    return await fetchApiSafe<any>(`leads/${leadId}/verify_otp`, {
      method: 'POST',
      body: JSON.stringify({ otp_code: normalizedCode }),
    });
  },
  result: async (leadId: number): Promise<any> => {
    return await fetchApiSafe<any>(`leads/${leadId}/wizard_result`);
  },
};

// Financiamento
export const financingOptionsApiSafe = {
  getAll: async (params: {
    company_id: number;
    audience?: string;
    active?: boolean;
  }): Promise<FinancingOption[]> => {
    try {
      const url = `companies/${params.company_id}/financing_options${buildQueryParams({ audience: params.audience, active: params.active })}`;
      return await fetchApiSafe<FinancingOption[]>(url);
    } catch (error) {
      console.error('Error fetching financing options:', error);
      return [];
    }
  },
  compare: async (companyId: number, ids: number[]): Promise<{ options: FinancingOption[] }> => {
    try {
      const query = ids.map((id) => `ids[]=${id}`).join('&');
      const url = `companies/${companyId}/financing_options/compare?${query}`;
      return await fetchApiSafe<{ options: FinancingOption[] }>(url);
    } catch (error) {
      console.error('Error comparing financing options:', error);
      return { options: [] };
    }
  },
};

export const financialInstitutionsApiSafe = {
  getAll: async (): Promise<FinancialInstitution[]> => {
    try {
      return await fetchApiSafe<FinancialInstitution[]>('financial_institutions');
    } catch (error) {
      console.error('Error fetching financial institutions:', error);
      return [];
    }
  },
};
