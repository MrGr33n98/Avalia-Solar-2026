import { sanitizeAnalyticsProperties } from '@/lib/analytics/sanitize';

describe('sanitizeAnalyticsProperties', () => {
  it('strips precise geo coordinates and PII keys while preserving city/state', () => {
    const sanitized = sanitizeAnalyticsProperties({
      lat: -27.595,
      lng: -48.548,
      latitude: -27.595,
      longitude: -48.548,
      state: 'SC',
      city: 'Florianópolis',
      radius_km: 50,
      email: 'user@example.com',
      $current_url: 'https://www.avaliasolar.com.br/companies?lat=-27.595&lng=-48.548',
    });

    expect(sanitized).toEqual({
      state: 'SC',
      city: 'Florianópolis',
      radius_km: 50,
      $current_url: 'https://www.avaliasolar.com.br/companies',
    });
  });
});
