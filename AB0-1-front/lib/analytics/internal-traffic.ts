/**
 * Internal traffic detection & persistence helper for GA4 and PostHog.
 * Allows team members to opt into internal traffic classification via:
 *   - URL query param: ?internal=true / ?is_internal=true (or ?internal=false to clear)
 *   - localStorage flags: is_internal_team, is_admin_user, is_employee_user
 *   - local/staging hostnames or /admin routes
 *   - team email domains (@avaliasolar.com.br)
 */

export const INTERNAL_STORAGE_KEYS = [
  'is_internal_team',
  'is_admin_user',
  'is_employee_user',
] as const;

export const INTERNAL_EMAIL_DOMAINS = ['@avaliasolar.com.br'] as const;

export function isInternalEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return INTERNAL_EMAIL_DOMAINS.some((domain) => normalized.endsWith(domain));
}

export function getEmailDomain(email?: string | null): string | undefined {
  if (!email) return undefined;
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex === -1 || atIndex === normalized.length - 1) return undefined;
  return normalized.slice(atIndex + 1);
}

export function markDeviceAsInternal(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem('is_internal_team', 'true');
  } catch {
    // Ignore storage access failures
  }
}

export function isLocalHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    /^(\d{1,3}\.){3}\d{1,3}$/.test(h)
  );
}

export function syncInternalTrafficFlag(search?: string): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const params = new URLSearchParams(search ?? window.location.search);
    const param = params.get('internal') ?? params.get('is_internal');

    if (param === 'true' || param === '1') {
      window.localStorage.setItem('is_internal_team', 'true');
      return true;
    }

    if (param === 'false' || param === '0') {
      window.localStorage.removeItem('is_internal_team');
      return false;
    }
  } catch {
    // Ignore storage/URL access failures
  }

  return isInternalTraffic();
}

export function isInternalTraffic(options?: {
  email?: string | null;
  pathname?: string;
  hostname?: string;
}): boolean {
  if (isInternalEmail(options?.email)) {
    return true;
  }

  if (typeof window === 'undefined') {
    return false;
  }

  const host = options?.hostname ?? window.location.hostname;
  if (isLocalHostname(host)) {
    return true;
  }

  const path = options?.pathname ?? window.location.pathname;
  if (path.startsWith('/admin')) {
    return true;
  }

  try {
    return INTERNAL_STORAGE_KEYS.some(
      (key) => window.localStorage.getItem(key) === 'true'
    );
  } catch {
    return false;
  }
}
