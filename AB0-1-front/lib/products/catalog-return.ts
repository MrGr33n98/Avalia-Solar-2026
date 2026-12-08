// Tab-local, one-shot return context. Never put navigation state in public product URLs.
export const CATALOG_RETURN_KEY = 'avalia:catalog-return:v1';
const MAX_AGE_MS = 30 * 60 * 1000;
export type CatalogReturn = { href: string; productId: number; y: number; view: 'grid' | 'list'; at: number; pending: boolean };

export function parseCatalogReturn(raw: string | null, now = Date.now()): CatalogReturn | null {
  try {
    const value = JSON.parse(raw || 'null');
    if (!value || typeof value.href !== 'string' || value.href.length > 3000 ||
      !/^\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?products(?:\?|$)/.test(value.href) ||
      /[\\\r\n]/.test(value.href) || !Number.isSafeInteger(value.productId) || value.productId <= 0 ||
      typeof value.y !== 'number' || !Number.isFinite(value.y) || value.y < 0 || value.y > 1e7 ||
      !['grid', 'list'].includes(value.view) || !Number.isFinite(value.at) || value.at > now ||
      now - value.at > MAX_AGE_MS || typeof value.pending !== 'boolean') return null;
    const url = new URL(value.href, 'https://catalog.invalid');
    if (url.origin !== 'https://catalog.invalid' || url.hash) return null;
    return { href: url.pathname + url.search, productId: value.productId, y: value.y, view: value.view, at: value.at, pending: value.pending };
  } catch { return null; }
}
export function readCatalogReturn(): CatalogReturn | null {
  try { return parseCatalogReturn(sessionStorage.getItem(CATALOG_RETURN_KEY)); } catch { return null; }
}
export function writeCatalogReturn(value: CatalogReturn) {
  try { sessionStorage.setItem(CATALOG_RETURN_KEY, JSON.stringify(value)); } catch { /* navigation remains usable */ }
}
export function clearCatalogReturn() {
  try { sessionStorage.removeItem(CATALOG_RETURN_KEY); } catch { /* no storage */ }
}
export function sameCatalogLocation(a: string, b: string) {
  try {
    const x = new URL(a, 'https://catalog.invalid'), y = new URL(b, 'https://catalog.invalid');
    x.searchParams.sort(); y.searchParams.sort();
    return x.pathname === y.pathname && x.search === y.search;
  } catch { return false; }
}
