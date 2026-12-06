export type MapTileIssueReason =
  | 'missing_api_key'
  | 'tile_load_error'
  | 'provider_unavailable';

const reportedIssues = new Set<string>();

/**
 * Reports map tile availability issues once per component/reason per session
 * to avoid spamming telemetry while keeping P0 regressions visible.
 */
export function trackMapTileIssue(
  component: string,
  reason: MapTileIssueReason,
  details?: Record<string, unknown>
): void {
  if (typeof window === 'undefined') {
    return;
  }

  const key = `${component}:${reason}`;
  if (reportedIssues.has(key)) {
    return;
  }
  reportedIssues.add(key);

  if (process.env.NODE_ENV !== 'production') {
    console.warn(`[AvaliaGeoEngine] ${component} -> ${reason}`, details ?? {});
  }

  const posthog = (window as unknown as {
    posthog?: { capture?: (event: string, props?: Record<string, unknown>) => void };
  }).posthog;
  posthog?.capture?.('map_tile_issue', {
    component,
    reason,
    ...details,
  });
}

export function resetMapTileIssueTelemetry(): void {
  reportedIssues.clear();
}

