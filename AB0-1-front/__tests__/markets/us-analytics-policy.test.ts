import { eligibleUsAnalytics } from '@/lib/markets/us-analytics-policy';

describe('US analytics eligibility', () => {
  const input = { enabled: true, measurementId: 'G-USTEST01', brMeasurementId: 'G-BRTEST01',
    origin: 'https://www.avaliasolar.com', configuredOrigin: 'https://www.avaliasolar.com', gpc: false };
  it('requires opt-in configuration and a separate stream on the exact US origin', () => {
    expect(eligibleUsAnalytics(input)).toBe(true);
    expect(eligibleUsAnalytics({ ...input, enabled: false })).toBe(false);
    expect(eligibleUsAnalytics({ ...input, gpc: true })).toBe(false);
    expect(eligibleUsAnalytics({ ...input, configuredOrigin: null })).toBe(false);
    expect(eligibleUsAnalytics({ ...input, origin: 'https://www.avaliasolar.com.br' })).toBe(false);
    expect(eligibleUsAnalytics({ ...input, measurementId: input.brMeasurementId })).toBe(false);
    expect(eligibleUsAnalytics({ ...input, measurementId: 'invalid' })).toBe(false);
  });
});
