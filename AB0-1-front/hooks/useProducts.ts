'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Product } from '@/lib/api';
import { productsApiSafe } from '@/lib/api-client';
import { isAbortError, isApiError } from '@/lib/api-error';
import type { InitialProducts } from '@/lib/server/performance/products';

interface UseProductsParams {
  q?: string;
  locale?: string;
  category_id?: number | null;
  company_id?: number | null;
  brand_id?: number | string | null;
  supplier_verified?: boolean;
  supplier_min_rating?: number;
  price_min?: number | null;
  price_max?: number | null;
  featured?: boolean;
  sort?: string;
  page?: number;
  per_page?: number;
  include_specs?: boolean;
  product_type?: string;
  technicalQuery?: string;
}

export type ProductSpecFilterValue = string | number | boolean | [number, number] | string[] | null;

export interface ProductSpecFilterMeta {
  key: string;
  label: string;
  type: string;
  unit?: string | null;
  product_type?: string | null;
  seo_weight?: number | null;
  optionCounts?: Record<string, number>;
  options?: string[] | boolean[] | { min?: number | null; max?: number | null } | null;
}

export interface ProductCategoryFilter {
  id: number;
  name: string;
  seo_url?: string | null;
  slug?: string | null;
  products_count: number;
}

export interface ProductCompanyFilter {
  id: number;
  name: string;
  slug?: string | null;
  logo_url?: string | null;
  city?: string | null;
  state?: string | null;
  verified?: boolean;
  rating_avg?: number | null;
  reviews_count?: number | null;
  products_count: number;
}

export interface ProductBrandFilter {
  id: number;
  name: string;
  logo_url?: string | null;
  initials?: string;
  slug?: string | null;
  products_count: number;
}

export interface ProductPriceRange {
  min: number;
  max: number;
}

export type CatalogClientErrorKind =
  | 'timeout'
  | 'network'
  | 'http_5xx'
  | 'http_4xx'
  | 'unknown';

interface UseProductsResult {
  products: Product[];
  filtersMeta: ProductSpecFilterMeta[];
  technicalFiltersEnabled: boolean;
  categoriesMeta: ProductCategoryFilter[];
  companiesMeta: ProductCompanyFilter[];
  brandsMeta: ProductBrandFilter[];
  priceRangeMeta: ProductPriceRange;
  loading: boolean;
  error: string | null;
  errorKind: CatalogClientErrorKind | null;
  filtersLoading: boolean;
  filtersError: string | null;
  isStale: boolean;
  hasLoadedOnce: boolean;
  retry: () => void;
  retryFilters: () => void;
  total: number;
  totalPages: number;
}

function classifyClientError(err: unknown): CatalogClientErrorKind {
  if (isApiError(err)) {
    if (err.isTimeout) return 'timeout';
    if (err.isNetworkError) return 'network';
    if (typeof err.status === 'number') {
      if (err.status >= 500) return 'http_5xx';
      if (err.status >= 400) return 'http_4xx';
    }
    return 'unknown';
  }
  if (isAbortError(err)) return 'timeout';
  if (err instanceof TypeError) return 'network';
  return 'unknown';
}

type RawSpecOption =
  | string
  | number
  | boolean
  | { value: string | number | boolean; count?: number };

type RawSpecFacet = Omit<ProductSpecFilterMeta, 'options' | 'optionCounts'> & {
  options?: RawSpecOption[] | { min?: number | null; max?: number | null } | null;
};

interface RawFiltersPayload {
  technical_filters_enabled?: boolean;
  filters?: unknown[];
  categories?: ProductCategoryFilter[];
  companies?: ProductCompanyFilter[];
  brands?: ProductBrandFilter[];
  price_range?: ProductPriceRange;
}

function isOptionObject(option: RawSpecOption): option is { value: string | number | boolean; count?: number } {
  return typeof option === 'object' && option !== null && 'value' in option;
}

function normalizeSpecFilters(rawFilters: unknown): ProductSpecFilterMeta[] {
  if (!Array.isArray(rawFilters)) return [];
  return rawFilters.map((raw) => {
    const facet = raw as RawSpecFacet;
    if (!Array.isArray(facet.options)) {
      return {
        ...facet,
        optionCounts: undefined,
        options: facet.options ?? null,
      };
    }

    const optionCountsEntries = facet.options
      .filter((option): option is { value: string | number | boolean; count: number } =>
        isOptionObject(option) && typeof option.count === 'number' && Number.isFinite(option.count)
      )
      .map((option) => [String(option.value), option.count] as const);

    const normalizedValues = facet.options.map((option) =>
      isOptionObject(option) ? option.value : option
    );

    return {
      ...facet,
      optionCounts: optionCountsEntries.length > 0 ? Object.fromEntries(optionCountsEntries) : undefined,
      options: normalizedValues as string[] | boolean[],
    };
  });
}

function buildCleanParams(params?: UseProductsParams): Record<string, string | number | boolean> {
  const cleanParams: Record<string, string | number | boolean> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== null && v !== undefined) cleanParams[k] = v;
    });
  }
  return cleanParams;
}

function buildFacetQueryString(
  params: UseProductsParams | undefined,
  cleanParams: Record<string, string | number | boolean>
): string | undefined {
  if (!params?.product_type) return undefined;
  const facetParams = new URLSearchParams();
  Object.entries(cleanParams).forEach(([key, value]) => {
    if (!['page', 'per_page', 'sort', 'include_specs', 'technicalQuery'].includes(key)) {
      facetParams.set(key, String(value));
    }
  });
  new URLSearchParams(params.technicalQuery || '').forEach((value, key) => {
    if (key.startsWith('specs[')) facetParams.append(key, value);
  });
  return facetParams.toString();
}

export function useProducts(
  params?: UseProductsParams,
  initialData?: InitialProducts | null
): UseProductsResult {
  const [products, setProducts] = useState<Product[]>(initialData?.data ?? []);
  const [filtersMeta, setFiltersMeta] = useState<ProductSpecFilterMeta[]>(
    normalizeSpecFilters(initialData?.filters?.filters)
  );
  const [categoriesMeta, setCategoriesMeta] = useState<ProductCategoryFilter[]>(
    (initialData?.filters?.categories ?? []) as ProductCategoryFilter[]
  );
  const [companiesMeta, setCompaniesMeta] = useState<ProductCompanyFilter[]>(
    (initialData?.filters?.companies ?? []) as ProductCompanyFilter[]
  );
  const [brandsMeta, setBrandsMeta] = useState<ProductBrandFilter[]>(
    (initialData?.filters?.brands ?? []) as ProductBrandFilter[]
  );
  const [priceRangeMeta, setPriceRangeMeta] = useState<ProductPriceRange>(
    initialData?.filters?.price_range ?? { min: 0, max: 0 }
  );
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [filtersLoading, setFiltersLoading] = useState<boolean>(false);
  const [loadedLocale, setLoadedLocale] = useState<string | undefined>(
    initialData ? undefined : params?.locale
  );
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<CatalogClientErrorKind | null>(null);
  const [filtersError, setFiltersError] = useState<string | null>(
    initialData?.filtersDegraded ? 'filters_unavailable' : null
  );
  const [isStale, setIsStale] = useState<boolean>(initialData?.source === 'stale_cache');
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(Boolean(initialData));
  const [total, setTotal] = useState<number>(initialData?.meta.total ?? 0);
  const [totalPages, setTotalPages] = useState<number>(initialData?.meta.total_pages ?? 1);
  const [technicalFiltersEnabled, setTechnicalFiltersEnabled] = useState(
    initialData?.filters?.technical_filters_enabled === true
  );
  const [retryNonce, setRetryNonce] = useState<number>(0);

  const filtersMetaFetched = useRef(
    Boolean(initialData?.filters && !initialData.filtersDegraded)
  );
  const hasValidSnapshotRef = useRef(Boolean(initialData && initialData.data.length > 0));
  const filtersAbortRef = useRef<AbortController | null>(null);

  // Stable key for params to avoid infinite loop
  const paramsKey = JSON.stringify(params || {});
  const hydratedKeyRef = useRef<string | null>(
    initialData && initialData.source !== 'stale_cache' ? paramsKey : null
  );

  const applyFiltersPayload = useCallback(
    (rawFilters: unknown, isTechnicalQuery: boolean) => {
      if (!rawFilters || typeof rawFilters !== 'object') return;
      const filters = rawFilters as RawFiltersPayload;
      setTechnicalFiltersEnabled(filters.technical_filters_enabled === true);
      setFiltersMeta(normalizeSpecFilters(filters.filters));
      if (Array.isArray(filters.categories)) setCategoriesMeta(filters.categories);
      if (Array.isArray(filters.companies)) setCompaniesMeta(filters.companies);
      if (Array.isArray(filters.brands)) setBrandsMeta(filters.brands);
      if (!isTechnicalQuery && filters.price_range) {
        setPriceRangeMeta(filters.price_range);
      }
      if (!isTechnicalQuery) {
        filtersMetaFetched.current = true;
      }
      setFiltersError(null);
    },
    []
  );

  const retry = useCallback(() => {
    hydratedKeyRef.current = null;
    setRetryNonce((current) => current + 1);
  }, []);

  const retryFilters = useCallback(() => {
    filtersAbortRef.current?.abort();
    const controller = new AbortController();
    filtersAbortRef.current = controller;

    const cleanParams = buildCleanParams(params);
    const facetQuery = buildFacetQueryString(params, cleanParams);

    setFiltersLoading(true);
    productsApiSafe
      .getFilters(facetQuery, controller.signal)
      .then((filters) => {
        if (controller.signal.aborted) return;
        applyFiltersPayload(filters, Boolean(params?.product_type));
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error('Error retrying product filters:', err);
        setFiltersError(err instanceof Error ? err.message : 'filters_unavailable');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setFiltersLoading(false);
        }
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, applyFiltersPayload]);

  useEffect(() => {
    return () => {
      filtersAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (
      retryNonce === 0 &&
      hydratedKeyRef.current === paramsKey &&
      filtersMetaFetched.current &&
      !params?.product_type &&
      !params?.technicalQuery
    ) {
      hydratedKeyRef.current = null;
      return;
    }
    hydratedKeyRef.current = null;
    let cancelled = false;
    const controller = new AbortController();

    const fetchProducts = async () => {
      try {
        setLoading(true);

        const cleanParams = buildCleanParams(params);
        const facetQuery = buildFacetQueryString(params, cleanParams);
        const shouldFetchFilters =
          Boolean(params?.product_type) || !filtersMetaFetched.current;

        if (shouldFetchFilters) {
          setFiltersLoading(true);
        }

        // RCA-02 / GAP-04: listagem e filtros são consultados de forma desacoplada
        // via Promise.allSettled para que falha nos filtros nunca derrube o catálogo.
        const [productsSettled, filtersSettled] = await Promise.allSettled([
          productsApiSafe.getAllPaginated({
            include_specs: false,
            ...cleanParams,
            signal: controller.signal,
          }),
          shouldFetchFilters
            ? productsApiSafe.getFilters(facetQuery, controller.signal)
            : Promise.resolve(null),
        ]);

        if (cancelled) return;

        if (filtersSettled.status === 'fulfilled') {
          if (filtersSettled.value) {
            applyFiltersPayload(filtersSettled.value, Boolean(params?.product_type));
          }
        } else if (!isAbortError(filtersSettled.reason)) {
          console.error('Error fetching product filters:', filtersSettled.reason);
          setFiltersError(
            filtersSettled.reason instanceof Error
              ? filtersSettled.reason.message
              : 'filters_unavailable'
          );
        }

        if (productsSettled.status === 'fulfilled') {
          const result = productsSettled.value;
          setProducts(result.data);
          setTotal(result.meta.total);
          setTotalPages(result.meta.total_pages);
          setError(null);
          setErrorKind(null);
          setIsStale(false);
          setHasLoadedOnce(true);
          if (result.data.length > 0) {
            hasValidSnapshotRef.current = true;
          }
        } else {
          const err = productsSettled.reason;
          if (isAbortError(err) && controller.signal.aborted) return;
          console.error('Error fetching products:', err);
          setError(err instanceof Error ? err.message : 'An unknown error occurred');
          setErrorKind(classifyClientError(err));
          // GAP-07: preserva o último catálogo válido em memória quando já houve carga válida.
          setIsStale(hasValidSnapshotRef.current);
        }
      } finally {
        if (!cancelled) {
          setLoadedLocale(params?.locale);
          setFiltersLoading(false);
          setLoading(false);
        }
      }
    };

    fetchProducts();
    return () => {
      cancelled = true;
      controller.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, retryNonce, applyFiltersPayload]);

  return {
    products,
    filtersMeta,
    technicalFiltersEnabled,
    categoriesMeta,
    companiesMeta,
    brandsMeta,
    priceRangeMeta,
    loading: loading || loadedLocale !== params?.locale,
    error,
    errorKind,
    filtersLoading,
    filtersError,
    isStale,
    hasLoadedOnce,
    retry,
    retryFilters,
    total,
    totalPages,
  };
}
