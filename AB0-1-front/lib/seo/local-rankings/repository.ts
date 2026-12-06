import { buildApiUrl } from '@/lib/api-config';
import type { RawLocalRankingRecord } from './domain';

const LOCAL_RANKINGS_TIMEOUT_MS = 6000;
const CATEGORIES_TIMEOUT_MS = 4000;

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
  revalidate: number,
  tags: string[]
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate, tags },
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Busca a fonte de verdade de rankings locais elegíveis (>= 3 empresas ativas).
 * Política fail-closed (INV-03): em erro ou timeout, retorna [] e nunca inventa links.
 */
export async function fetchEligibleLocalRankings(): Promise<RawLocalRankingRecord[]> {
  try {
    const payload = await fetchJsonWithTimeout(
      buildApiUrl('sitemaps/local_rankings'),
      LOCAL_RANKINGS_TIMEOUT_MS,
      3600,
      ['local-rankings-index']
    );

    const data =
      payload && typeof payload === 'object' && 'data' in payload
        ? (payload as { data?: unknown }).data
        : payload;

    return Array.isArray(data) ? (data as RawLocalRankingRecord[]) : [];
  } catch (error) {
    console.error('[LocalRankingsRepository] Failed to fetch eligible local rankings:', error);
    return [];
  }
}

/**
 * Busca o dicionário slug -> nome amigável de categorias ativas.
 * Em falha parcial, degrada para {} e o domínio humaniza o category_slug sem derrubar a página.
 */
export async function fetchCategoryNameMap(): Promise<Record<string, string>> {
  try {
    const payload = await fetchJsonWithTimeout(
      buildApiUrl('categories?per_page=100'),
      CATEGORIES_TIMEOUT_MS,
      3600,
      ['categories-index']
    );

    const data =
      payload && typeof payload === 'object' && 'data' in payload
        ? (payload as { data?: unknown }).data
        : payload;

    if (!Array.isArray(data)) return {};

    const map: Record<string, string> = {};
    for (const item of data) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const slug = String(rec.seo_url || rec.slug || '').trim().toLowerCase();
      const name = String(rec.name || '').trim();
      if (slug && name) {
        map[slug] = name;
      }
    }
    return map;
  } catch (error) {
    console.error('[LocalRankingsRepository] Failed to fetch category names:', error);
    return {};
  }
}
