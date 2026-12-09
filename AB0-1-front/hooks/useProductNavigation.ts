'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchApiSafe } from '@/lib/api-client';
import type { ProductCategoryFilter } from '@/hooks/useProducts';

/**
 * Metadados leves do catálogo para o menu "Produtos" da navbar desktop.
 * Fonte: GET /api/v1/products/navigation (cache público no backend).
 * Não executa a listagem de produtos: apenas categorias e marcas com produtos ativos.
 */

export type ProductNavigationPartnerTier = 'founding_partner';

export interface ProductNavigationBrand {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
  initials: string;
  featured: boolean;
  partnerTier: ProductNavigationPartnerTier | null;
  productsCount: number;
}

export interface ProductNavigationData {
  categories: ProductCategoryFilter[];
  brands: ProductNavigationBrand[];
}

export type ProductNavigationStatus = 'idle' | 'loading' | 'ready' | 'error';

type UnknownRecord = Record<string, unknown>;

const asRecord = (value: unknown): UnknownRecord | null =>
  value && typeof value === 'object' ? (value as UnknownRecord) : null;

const positiveInt = (value: unknown): number | null => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const nonNegativeInt = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
};

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export function normalizeProductNavigation(payload: unknown): ProductNavigationData {
  const record = asRecord(payload);
  if (!record) return { categories: [], brands: [] };
  const rawCategories = Array.isArray(record.categories) ? record.categories : [];
  const rawBrands = Array.isArray(record.brands) ? record.brands : [];

  const categories = rawCategories.flatMap((item): ProductCategoryFilter[] => {
    const category = asRecord(item);
    const id = positiveInt(category?.id);
    const name = text(category?.name);
    if (!category || !id || !name) return [];
    return [
      {
        id,
        name,
        slug: text(category.slug) || null,
        seo_url: text(category.seo_url) || null,
        products_count: nonNegativeInt(category.products_count),
      },
    ];
  });

  const brands = rawBrands.flatMap((item): ProductNavigationBrand[] => {
    const brand = asRecord(item);
    const id = positiveInt(brand?.id);
    const name = text(brand?.name);
    const productsCount = nonNegativeInt(brand?.products_count);
    if (!brand || !id || !name || productsCount === 0) return [];
    return [
      {
        id,
        name,
        slug: text(brand.slug),
        logoUrl: text(brand.logo_url) || null,
        initials: text(brand.initials) || name.slice(0, 2).toUpperCase(),
        featured: brand.featured === true,
        partnerTier: brand.partner_tier === 'founding_partner' ? 'founding_partner' : null,
        productsCount,
      },
    ];
  });

  return { categories, brands };
}

let cachedNavigation: ProductNavigationData | null = null;
let inFlight: Promise<ProductNavigationData> | null = null;

export async function fetchProductNavigation(): Promise<ProductNavigationData> {
  if (cachedNavigation) return cachedNavigation;
  if (inFlight) return inFlight;

  inFlight = fetchApiSafe<unknown>('products/navigation')
    .then((payload) => {
      cachedNavigation = normalizeProductNavigation(payload);
      return cachedNavigation;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

/** Usado no hover/foco do gatilho: aquece o cache sem bloquear a UI. */
export function preloadProductNavigation(): void {
  fetchProductNavigation().catch(() => undefined);
}

/** Apenas para testes. */
export function resetProductNavigationCache(): void {
  cachedNavigation = null;
  inFlight = null;
}

export function useProductNavigation(enabled: boolean) {
  const [data, setData] = useState<ProductNavigationData | null>(() => cachedNavigation);
  const [status, setStatus] = useState<ProductNavigationStatus>(() =>
    cachedNavigation ? 'ready' : 'idle'
  );

  const load = useCallback(async () => {
    if (cachedNavigation) {
      setData(cachedNavigation);
      setStatus('ready');
      return;
    }
    setStatus('loading');
    try {
      const result = await fetchProductNavigation();
      setData(result);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  // Uma tentativa por abertura: após erro, só tenta de novo quando o menu reabrir.
  const attemptedWhileOpen = useRef(false);

  useEffect(() => {
    if (!enabled) {
      attemptedWhileOpen.current = false;
      return;
    }
    if (attemptedWhileOpen.current || cachedNavigation) {
      if (cachedNavigation) {
        setData(cachedNavigation);
        setStatus('ready');
      }
      return;
    }
    attemptedWhileOpen.current = true;
    void load();
  }, [enabled, load]);

  return { data, status, retry: load };
}
