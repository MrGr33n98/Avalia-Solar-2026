// Only trusted deployment configuration defines origins. Never derive redirects
// or commercial market from user supplied forwarding headers/query parameters.
export const BR_ORIGIN = 'https://www.avaliasolar.com.br';
export const US_PREVIEW_PATH = '/markets/us';
const RESERVED_US_HOSTS = ['avaliasolar.com', 'www.avaliasolar.com'];

export function parseUsOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        url.pathname !== '/' || url.search || url.hash) return null;
    if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(url.hostname) ||
        url.hostname === 'avaliasolar.com.br' || url.hostname.endsWith('.avaliasolar.com.br') ||
        /^(app|crm|api|auth|admin)\./.test(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function isUsMarketHost(host: string, configuredOrigin?: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/:\d+$/, '');
  const origin = parseUsOrigin(configuredOrigin);
  const hostname = origin ? new URL(origin).hostname : null;
  return RESERVED_US_HOSTS.includes(normalized) || Boolean(hostname &&
    (normalized === hostname || (hostname.startsWith('www.') && normalized === hostname.slice(4))));
}

export function marketDestination(market: 'BR' | 'US', currentIsUs: boolean, origin?: string, crossDomain = false): string {
  if (market === 'BR') return currentIsUs ? BR_ORIGIN : '/';
  return crossDomain ? (parseUsOrigin(origin) || US_PREVIEW_PATH) : US_PREVIEW_PATH;
}

export function usHostDecision(path: string, method: string, host: string, origin: string | undefined, enabled: boolean) {
  if (!isUsMarketHost(host, origin)) return 'legacy' as const;
  const canonical = parseUsOrigin(origin);
  if (!enabled || !canonical) return 'deny' as const;
  const hostname = new URL(canonical).hostname;
  const normalized = host.trim().toLowerCase().replace(/:\d+$/, '');
  if (normalized !== hostname && !(hostname.startsWith('www.') && normalized === hostname.slice(4))) {
    return 'deny' as const;
  }
  if (!['GET', 'HEAD'].includes(method)) return 'deny' as const;
  if (path !== '/' && path !== US_PREVIEW_PATH) return 'deny' as const;
  return 'directory' as const;
}
