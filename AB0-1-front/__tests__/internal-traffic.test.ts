import {
  getEmailDomain,
  isInternalEmail,
  isInternalTraffic,
  isLocalHostname,
  markDeviceAsInternal,
  syncInternalTrafficFlag,
} from '@/lib/analytics/internal-traffic';

describe('internal-traffic analytics classification', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('detects internal team email domains', () => {
    expect(isInternalEmail('felipe@avaliasolar.com.br')).toBe(true);
    expect(isInternalEmail('FELIPE@AVALIASOLAR.COM.BR')).toBe(true);
    expect(isInternalEmail('cliente@gmail.com')).toBe(false);
    expect(isInternalEmail(null)).toBe(false);
  });

  it('detects localhost and IP hostnames', () => {
    expect(isLocalHostname('localhost')).toBe(true);
    expect(isLocalHostname('127.0.0.1')).toBe(true);
    expect(isLocalHostname('64.225.59.107')).toBe(true);
    expect(isLocalHostname('www.avaliasolar.com.br')).toBe(false);
  });

  it('persists and clears internal flag via URL query parameters', () => {
    expect(syncInternalTrafficFlag('?internal=true')).toBe(true);
    expect(window.localStorage.getItem('is_internal_team')).toBe('true');
    expect(
      isInternalTraffic({ hostname: 'www.avaliasolar.com.br', pathname: '/companies' })
    ).toBe(true);

    expect(syncInternalTrafficFlag('?internal=false')).toBe(false);
    expect(window.localStorage.getItem('is_internal_team')).toBeNull();
    expect(
      isInternalTraffic({ hostname: 'www.avaliasolar.com.br', pathname: '/companies' })
    ).toBe(false);
  });

  it('classifies /admin paths as internal traffic', () => {
    expect(
      isInternalTraffic({ hostname: 'www.avaliasolar.com.br', pathname: '/admin/companies' })
    ).toBe(true);
  });

  it('extracts non-PII email domain and persists device internal marker', () => {
    expect(getEmailDomain('felipe@AvaliaSolar.com.br')).toBe('avaliasolar.com.br');
    expect(getEmailDomain('invalid-email')).toBeUndefined();
    expect(getEmailDomain(null)).toBeUndefined();

    markDeviceAsInternal();
    expect(window.localStorage.getItem('is_internal_team')).toBe('true');
  });
});
