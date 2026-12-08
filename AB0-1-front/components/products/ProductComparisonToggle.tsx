'use client';

import { CompareCheckboxControl } from '@/components/compare/CompareCheckboxControl';
import { useProductComparison } from '@/contexts/ProductComparisonContext';
import { MAX_PRODUCT_COMPARISON, isValidProductId } from '@/lib/products/comparison-selection';

type ProductIdentity = { id: number; name: string; status?: string; category_id?: number; category?: { id?: number } | null; image_url?: string | null; brand?: { name: string; logo_url?: string | null } | null };
export function ProductComparisonToggle({ product, className }: { product: ProductIdentity; className?: string }) {
  const state = useProductComparison();
  if (!state || !isValidProductId(product.id) || (product.status && product.status !== 'active')) return null;
  const checked = state.items.some(item => item.id === product.id);
  return <CompareCheckboxControl companyName={product.name} checked={checked}
    disabled={!state.ready || (!checked && state.items.length >= MAX_PRODUCT_COMPARISON)}
    className={className}
    onCheckedChange={next => state.setSelected({ id: product.id, name: product.name, categoryId: product.category_id ?? product.category?.id, imageUrl: product.image_url ?? undefined, brandName: product.brand?.name, brandLogoUrl: product.brand?.logo_url ?? undefined }, next)} />;
}
