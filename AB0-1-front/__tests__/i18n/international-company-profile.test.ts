import { PROFILE_COPY, readCompanyProfile } from '@/lib/i18n/international-company-profile';
import { INTERNATIONAL_PREFIXES } from '@/lib/i18n/routes';

describe('international company profile', () => {
  it('retains only validated public profile facts', () => {
    expect(readCompanyProfile({ city: ' Florianópolis ', state: 'SC', verified: true, rating: 4.5, rating_count: 12, api_key: 'not-public' })).toEqual({
      city: 'Florianópolis', state: 'SC', verified: true, rating: 4.5, ratingCount: 12,
    });
  });

  it('does not fabricate verification or ratings from malformed inputs', () => {
    for (const [rating, rating_count] of [[5.1, 12], [4, 0], [0, 10], ['4.5', 10], [4, 1.5], [NaN, 10]]) {
      expect(readCompanyProfile({ city: '<script>', state: ' ', verified: 'true', rating, rating_count })).toEqual({
        city: null, state: null, verified: false, rating: null, ratingCount: null,
      });
    }
    expect(readCompanyProfile(undefined)).toBeNull();
    expect(readCompanyProfile([])).toBeNull();
  });

  it('includes all labels in each international locale', () => {
    expect(Object.keys(PROFILE_COPY).sort()).toEqual(Object.values(INTERNATIONAL_PREFIXES).sort());
    for (const labels of Object.values(PROFILE_COPY)) {
      expect(Object.keys(labels).sort()).toEqual(['location', 'rating', 'reputation', 'reviews', 'unavailable', 'verified']);
      expect(Object.values(labels).every(value => value.trim())).toBe(true);
    }
  });
});
