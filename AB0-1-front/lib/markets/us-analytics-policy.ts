export function eligibleUsAnalytics(input: {
  enabled: boolean; measurementId: string; brMeasurementId?: string;
  origin: string; configuredOrigin: string | null; gpc: boolean;
}): boolean {
  return input.enabled && Boolean(input.configuredOrigin) &&
    input.origin === input.configuredOrigin && /^G-[A-Z0-9]{4,20}$/.test(input.measurementId) &&
    input.measurementId !== input.brMeasurementId && !input.gpc;
}
