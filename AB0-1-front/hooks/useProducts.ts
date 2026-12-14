'use client';

import { useState, useEffect, useRef } from 'react';
import type { Product } from '@/lib/api';
import { productsApiSafe } from '@/lib/api-client';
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
  total: number;
  totalPages: number;
}

export function useProducts(params?: UseProductsParams, initialData?: InitialProducts | null): UseProductsResult {
  const [products, setProducts] = useState<Product[]>(initialData?.data ?? []);
  const [filtersMeta, setFiltersMeta] = useState<ProductSpecFilterMeta[]>((initialData?.filters?.filters ?? []) as ProductSpecFilterMeta[]);
  const [categoriesMeta, setCategoriesMeta] = useState<ProductCategoryFilter[]>((initialData?.filters?.categories ?? []) as ProductCategoryFilter[]);
  const [companiesMeta, setCompaniesMeta] = useState<ProductCompanyFilter[]>((initialData?.filters?.companies ?? []) as ProductCompanyFilter[]);
  const [brandsMeta, setBrandsMeta] = useState<ProductBrandFilter[]>((initialData?.filters?.brands ?? []) as ProductBrandFilter[]);
  const [priceRangeMeta, setPriceRangeMeta] = useState<ProductPriceRange>(initialData?.filters?.price_range ?? { min: 0, max: 0 });
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [loadedLocale, setLoadedLocale] = useState<string | undefined>(initialData ? undefined : params?.locale);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<number>(initialData?.meta.total ?? 0);
  const [totalPages, setTotalPages] = useState<number>(initialData?.meta.total_pages ?? 1);
  const [technicalFiltersEnabled, setTechnicalFiltersEnabled] = useState(initialData?.filters?.technical_filters_enabled === true);
  const filtersMetaFetched = useRef(Boolean(initialData?.filters));

  // Stable key for params to avoid infinite loop
  const paramsKey = JSON.stringify(params || {});
  const hydratedKeyRef = useRef<string | null>(initialData ? paramsKey : null);

  useEffect(() => {
    if (hydratedKeyRef.current === paramsKey && filtersMetaFetched.current && !params?.product_type && !params?.technicalQuery) {
      hydratedKeyRef.current = null;
      return;
    }
    hydratedKeyRef.current = null;
    let cancelled = false;
    const controller = new AbortController();

    const fetchProducts = async () => {
      try {
        setLoading(true);

        // Strip null values before passing to API
        const cleanParams: Record<string, string | number | boolean> = {};
        if (params) {
          Object.entries(params).forEach(([k, v]) => {
            if (v !== null && v !== undefined) cleanParams[k] = v;
          });
        }

        const facetParams = new URLSearchParams();
        if (params?.product_type) {
          Object.entries(cleanParams).forEach(([key, value]) => {
            if (!['page', 'per_page', 'sort', 'include_specs', 'technicalQuery'].includes(key)) facetParams.set(key, String(value));
          });
          new URLSearchParams(params.technicalQuery || '').forEach((value, key) => {
            if (key.startsWith('specs[')) facetParams.append(key, value);
          });
        }
        const [result, filters] = await Promise.all([
          productsApiSafe.getAllPaginated({ include_specs: false, ...cleanParams, signal: controller.signal }),
          params?.product_type ? productsApiSafe.getFilters(facetParams.toString(), controller.signal) : filtersMetaFetched.current ? Promise.resolve(null) : productsApiSafe.getFilters(undefined, controller.signal),
        ]);

        if (cancelled) return;

        setProducts(result.data);
        setTotal(result.meta.total);
        setTotalPages(result.meta.total_pages);

        if (filters) {
          setTechnicalFiltersEnabled(filters.technical_filters_enabled === true);
          setFiltersMeta((filters.filters || []).map((facet: ProductSpecFilterMeta) => ({
            ...facet,
            optionCounts: Array.isArray(facet.options) ? Object.fromEntries(facet.options.filter((option: any) => option && typeof option === 'object' && Number.isFinite(option.count)).map((option: any) => [String(option.value), option.count])) : undefined,
            options: Array.isArray(facet.options)
              ? facet.options.map((option: any) => typeof option === 'object' && option !== null ? option.value : option)
              : facet.options,
          })));
          setCategoriesMeta(filters?.categories || []);
          setCompaniesMeta(filters?.companies || []);
          setBrandsMeta(filters?.brands || []);
          if (!params?.product_type) setPriceRangeMeta(filters?.price_range || { min: 0, max: 0 });
          filtersMetaFetched.current = !params?.product_type;
        }

        setError(null);
      } catch (err) {
        if (cancelled) return;
        console.error('Error fetching products:', err);
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      } finally {
        if (!cancelled) {
          setLoadedLocale(params?.locale);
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
  }, [paramsKey]);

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
    total,
    totalPages,
  };
}
