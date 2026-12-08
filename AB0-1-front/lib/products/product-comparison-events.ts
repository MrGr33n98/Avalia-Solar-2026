import { track } from '@/lib/analytics/lazy';

type ComparisonEvent = 'product_compared' | 'product_specs_expanded' | 'comparison_priority_selected' |
  'comparison_differences_enabled' | 'specification_source_opened' | 'datasheet_opened' |
  'supplier_discovery_opened' | 'comparison_shared';

type Context = { attribute_key?: string; priority?: string };

export function trackProductComparison(event: ComparisonEvent, ids: number[], context: Context = {}) {
  // The canonical analytics pipeline itself checks consent. This separate pilot
  // flag remains off until the event registry and retention are approved.
  if (process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1 !== 'true') return;
  if (ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length ||
      ids.some(id => !Number.isSafeInteger(id) || id <= 0)) return;
  if (context.attribute_key && !/^[a-z0-9_]{1,100}$/.test(context.attribute_key)) return;
  if (context.priority && !['neutral', 'efficiency', 'power', 'warranty', 'dimensions', 'technology', 'capacity', 'electrical', 'connectivity', 'thermal'].includes(context.priority)) return;
  const eventId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : undefined;
  track(event, { product_ids: ids, surface: 'product_comparison', ...context, ...(eventId ? { event_id: eventId } : {}) });
}


type SelectionEvent = 'product_comparison_added' | 'product_comparison_removed' | 'product_comparison_replaced' | 'comparison_dock_expanded' | 'comparison_dock_minimized';
export function trackProductSelection(event: SelectionEvent, ids: number[], productId?: number) {
  if (process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1 !== 'true') return;
  if (ids.length > 4 || new Set(ids).size !== ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0)) return;
  if (productId !== undefined && (!Number.isSafeInteger(productId) || productId <= 0)) return;
  const eventId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : undefined;
  track(event, { product_ids: ids, ...(productId !== undefined ? { product_id: productId } : {}),
    surface: 'product_comparison', ...(eventId ? { event_id: eventId } : {}) });
}
