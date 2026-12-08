import { track } from '@/lib/analytics/lazy';

const SESSION_KEY = 'avalia_comparison_session_id';

function getComparisonSessionId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return undefined;
  }
}

type ComparisonEvent =
  | 'product_compared'
  | 'product_specs_expanded'
  | 'comparison_priority_selected'
  | 'comparison_differences_enabled'
  | 'specification_source_opened'
  | 'datasheet_opened'
  | 'supplier_discovery_opened'
  | 'comparison_shared'
  | 'comparison_modal_viewed'
  | 'comparison_modal_closed'
  | 'comparison_group_expanded'
  | 'comparison_full_page_clicked'
  | 'comparison_rfq_started';

type Context = {
  attribute_key?: string;
  attribute_group?: string;
  priority?: string;
  comparison_mode?: string;
  dock_state?: string;
  placement?: string;
  source?: string;
};

export function trackProductComparison(
  event: ComparisonEvent,
  ids: number[],
  context: Context = {}
) {
  // The canonical analytics pipeline itself checks consent. This separate pilot
  // flag remains off until the event registry and retention are approved.
  if (process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1 !== 'true') return;
  if (
    ids.length < 2 ||
    ids.length > 4 ||
    new Set(ids).size !== ids.length ||
    ids.some(id => !Number.isSafeInteger(id) || id <= 0)
  )
    return;
  if (context.attribute_key && !/^[a-z0-9_]{1,100}$/.test(context.attribute_key)) return;
  if (
    context.priority &&
    ![
      'neutral',
      'efficiency',
      'power',
      'warranty',
      'dimensions',
      'technology',
      'capacity',
      'electrical',
      'connectivity',
      'thermal',
    ].includes(context.priority)
  )
    return;
  const eventId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : undefined;
  const sessionId = getComparisonSessionId();
  track(
    event,
    {
      event_version: 1,
      ui_version: 'v4.1',
      entity_type: 'product',
      product_ids: ids,
      selection_count: ids.length,
      surface: 'product_comparison',
      ...(sessionId ? { comparison_session_id: sessionId } : {}),
      ...context,
    },
    eventId ? { eventId } : {}
  );
}

type SelectionEvent =
  | 'product_comparison_added'
  | 'product_comparison_removed'
  | 'product_comparison_replaced'
  | 'comparison_dock_expanded'
  | 'comparison_dock_minimized'
  | 'comparison_dock_impression'
  | 'comparison_dock_clicked';

export function trackProductSelection(
  event: SelectionEvent,
  ids: number[],
  productId?: number,
  extra: { dock_state?: string; placement?: string; source?: string } = {}
) {
  if (process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_INTENT_V1 !== 'true') return;
  if (
    ids.length > 4 ||
    new Set(ids).size !== ids.length ||
    ids.some(id => !Number.isSafeInteger(id) || id <= 0)
  )
    return;
  if (productId !== undefined && (!Number.isSafeInteger(productId) || productId <= 0)) return;
  const eventId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : undefined;
  const sessionId = getComparisonSessionId();
  track(
    event,
    {
      event_version: 1,
      ui_version: 'v4.1',
      entity_type: 'product',
      product_ids: ids,
      selection_count: ids.length,
      ...(productId !== undefined ? { product_id: productId } : {}),
      ...(sessionId ? { comparison_session_id: sessionId } : {}),
      surface: 'product_comparison',
      ...extra,
    },
    eventId ? { eventId } : {}
  );
}
