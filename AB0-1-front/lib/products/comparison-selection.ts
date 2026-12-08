export const PRODUCT_COMPARISON_STORAGE_KEY = 'avalia.product-comparison.v1';
export const MAX_PRODUCT_COMPARISON = 4;

export type ComparisonProduct = { id: number; name: string; categoryId?: number };
export function isValidProductId(id: unknown): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

export function parseComparisonSelection(raw: string | null): ComparisonProduct[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.reduce<ComparisonProduct[]>((items, entry) => {
      if (!entry || !isValidProductId(entry.id) || items.some(item => item.id === entry.id) || items.length >= MAX_PRODUCT_COMPARISON) return items;
      return [...items, {
        id: entry.id,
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
  return [...items, { id: product.id, name: product.name.slice(0, 240),
    ...(isValidProductId(product.categoryId) ? { categoryId: product.categoryId } : {}) }];
}
