import {
  getPostHogCorrelationHeaders,
  identify,
  initializeAnalytics,
  reset,
} from '@/lib/analytics';
import { getApiRequestHeaders } from '@/lib/api-config';

jest.mock('@/lib/analytics/consent', () => ({
  hasAnalyticsConsent: jest.fn(() => true),
  onConsentChange: jest.fn(() => () => {}),
}));

describe('PostHog audit remediation (items 1, 5, 7, 8)', () => {
  const mockPosthog = {
    alias: jest.fn(),
    capture: jest.fn(),
    identify: jest.fn(),
    group: jest.fn(),
    register: jest.fn(),
    unregister: jest.fn(),
    getSessionId: jest.fn(() => '01950000-0000-7000-8000-000000000001'),
    getDistinctId: jest.fn(() => 'user_42'),
    isLoaded: jest.fn(() => true),
    reset: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.__analyticsPosthog = mockPosthog;
    initializeAnalytics();
    reset();
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete window.__analyticsPosthog;
  });

  it('deduplicates repeated identify calls, avoids duplicate $set capture, strips email PII, and registers internal super-properties', () => {
    identify('42', {
      role: 'admin',
      email: 'felipe@avaliasolar.com.br',
      email_domain: 'avaliasolar.com.br',
      is_internal: true,
      traffic_actor_class: 'internal_staff',
    });

    // Second call with identical traits must be ignored
    identify('42', {
      role: 'admin',
      email: 'felipe@avaliasolar.com.br',
      email_domain: 'avaliasolar.com.br',
      is_internal: true,
      traffic_actor_class: 'internal_staff',
    });

    expect(mockPosthog.identify).toHaveBeenCalledTimes(1);
    expect(mockPosthog.identify).toHaveBeenCalledWith(
      'user_42',
      expect.objectContaining({
        role: 'admin',
        email_domain: 'avaliasolar.com.br',
        is_internal: true,
        traffic_actor_class: 'internal_staff',
      })
    );
    // Email PII must remain stripped by sanitizeAnalyticsProperties
    expect(mockPosthog.identify.mock.calls[0][1]).not.toHaveProperty('email');
    // Must NEVER emit a redundant $set capture right after identify
    expect(mockPosthog.capture).not.toHaveBeenCalledWith('$set', expect.anything());
    // Must register is_internal super-property for staff
    expect(mockPosthog.register).toHaveBeenCalledWith({
      is_internal: true,
      traffic_actor_class: 'internal_staff',
    });

    // After reset(), a new login can identify again
    reset();
    expect(mockPosthog.reset).toHaveBeenCalledTimes(1);

    identify('42', {
      role: 'admin',
      email_domain: 'avaliasolar.com.br',
      is_internal: true,
    });
    expect(mockPosthog.identify).toHaveBeenCalledTimes(2);
  });

  it('propagates X-PostHog-Session-Id and X-PostHog-Distinct-Id in browser API request headers', () => {
    expect(getPostHogCorrelationHeaders()).toEqual({
      'X-PostHog-Session-Id': '01950000-0000-7000-8000-000000000001',
      'X-PostHog-Distinct-Id': 'user_42',
    });

    const headers = getApiRequestHeaders({ 'Content-Type': 'application/json' });
    expect(headers['X-PostHog-Session-Id']).toBe('01950000-0000-7000-8000-000000000001');
    expect(headers['X-PostHog-Distinct-Id']).toBe('user_42');
  });
});
