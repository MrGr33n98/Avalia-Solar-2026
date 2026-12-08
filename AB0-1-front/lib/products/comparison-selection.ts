export const PRODUCT_COMPARISON_STORAGE_KEY = 'avalia.product-comparison.v1';
export const MAX_PRODUCT_COMPARISON = 4;

export type ComparisonProduct = { id: number; name: string; categoryId?: number; imageUrl?: string; brandName?: string; brandLogoUrl?: string };
export function isValidProductId(id: unknown): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

function safeMedia(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return;
  if (/^\/(?![\/\\])/.test(value)) return value;
  try { const url = new URL(value); if (url.protocol === 'https:' && !url.username && !url.password) return value; } catch { /* invalid */ }
}

function visualFields(entry: ComparisonProduct): Partial<ComparisonProduct> {
  const imageUrl = safeMedia(entry.imageUrl);
  const brandLogoUrl = safeMedia(entry.brandLogoUrl);
  return { ...(imageUrl ? { imageUrl } : {}), ...(brandLogoUrl ? { brandLogoUrl } : {}),
    ...(typeof entry.brandName === 'string' && entry.brandName ? { brandName: entry.brandName.slice(0, 120) } : {}) };
}

export function parseComparisonSelection(raw: string | null): ComparisonProduct[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.reduce<ComparisonProduct[]>((items, entry) => {
      if (!entry || !isValidProductId(entry.id) || items.some(item => item.id === entry.id) || items.length >= MAX_PRODUCT_COMPARISON) return items;
      return [...items, {
        id: entry.id,
        ...visualFields(entry),
        name: typeof entry.name === 'string' ? entry.name.slice(0, 240) : '',
        ...(isValidProductId(entry.categoryId) ? { categoryId: entry.categoryId } : {}),
      }];
    }, []);
  } catch {
    return [];
  }
}

export function changeComparisonSelection(items: ComparisonProduct[], product: ComparisonProduct, checked: boolean): ComparisonProduct[] {
  if (!isValidProductId(product.id)) return items;
  if (!checked) return items.filter(item => item.id !== product.id);
  if (items.some(item => item.id === product.id) || items.length >= MAX_PRODUCT_COMPARISON) return items;
  return [...items, { id: product.id, name: product.name.slice(0, 240), ...visualFields(product),
    ...(isValidProductId(product.categoryId) ? { categoryId: product.categoryId } : {}) }];
}

/** Atomic replacement preserves order and never duplicates an already selected ID. */
export function replaceComparisonProduct(items: ComparisonProduct[], oldId: number, product: ComparisonProduct): ComparisonProduct[] {
  if (!isValidProductId(product.id) || !items.some(item => item.id === oldId) || items.some(item => item.id === product.id)) return items;
  const next = changeComparisonSelection([], product, true)[0];
  return next ? items.map(item => item.id === oldId ? next : item) : items;
}
