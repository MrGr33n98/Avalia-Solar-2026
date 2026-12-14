'use client';

import { useEffect, useState } from 'react';
import { fetchApiSafe } from '@/lib/api-client';
import type { ProductBrandFilter } from './useProducts';

type FacetResponse = {
  data: ProductBrandFilter[];
  selected: ProductBrandFilter[];
  meta: { page: number; has_next_page: boolean; context_total: number };
};
type CacheEntry = { expires: number; response: FacetResponse };
const cache = new Map<string, CacheEntry>();

export function useBrandFacets(context: string | undefined, query: string, page: number, active: boolean) {
  const [state, setState] = useState<{ key: string; response?: FacetResponse; error?: boolean }>({ key: '' });
  const [retry, setRetry] = useState(0);
  const params = new URLSearchParams(context || '');
  params.set('brand_q', query.trim().slice(0, 160));
  params.set('page', String(page));
  params.set('per_page', '30');
  const key = params.toString();

  useEffect(() => {
    if (!active || context === undefined) return;
    const controller = new AbortController();
    const cached = cache.get(key);
    if (cached && cached.expires > Date.now()) {
      setState({ key, response: cached.response });
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetchApiSafe<FacetResponse>('products/filters/brands?' + key, {
          signal: controller.signal, noCache: true, cache: 'no-store',
        });
        if (controller.signal.aborted) return;
        if (!Array.isArray(response?.data) || !Array.isArray(response?.selected) || !response?.meta) throw new Error('Invalid brand facets');
        if (cache.size >= 32) cache.delete(cache.keys().next().value!);
        cache.set(key, { expires: Date.now() + 30_000, response });
        setState({ key, response });
      } catch {
        if (!controller.signal.aborted) setState({ key, error: true });
      }
    }, 275);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [key, active, context, retry]);

  return {
    data: state.key === key ? state.response : undefined,
    loading: active && context !== undefined && state.key !== key,
    error: state.key === key && Boolean(state.error),
    retry: () => { cache.delete(key); setState({ key: '' }); setRetry(value => value + 1); },
  };
}
