const API_VERSION_PATH = '/api/v1';

type ApiRuntimeConfig = {
  baseUrl: string;
  origin: string;
  isInternal: boolean;
  isServer: boolean;
};

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const normalizeOrigin = (rawBase: string) => {
  const trimmed = stripTrailingSlash((rawBase || '').trim());
  if (!trimmed) {
    return '';
  }
  // Remove /api/v1 from the end of the string, recursively if necessary
  let result = trimmed;
  while (result.toLowerCase().endsWith('/api/v1')) {
    result = result.substring(0, result.length - 7);
    result = stripTrailingSlash(result);
  }
  return result;
};

export const getApiRuntimeConfig = (): ApiRuntimeConfig => {
  const isServer = typeof window === 'undefined';
  const isProduction = process.env.NODE_ENV === 'production';
  const useDirectApiInBrowser = process.env.NEXT_PUBLIC_USE_DIRECT_API === 'true';
  
  const internalBase = isServer ? process.env.API_URL_INTERNAL : '';
  const serverProxyBase = isServer ? (process.env.API_PROXY_TARGET || '') : '';
  
  // Sincronizar com next.config.js fallback
  const defaultServerProxy = isProduction ? 'http://ab0-backend:3001' : 'http://localhost:3001';
  
  // Browser should prefer same-origin proxy (/api/v1) by default to avoid CORS/network instability.
  // Set NEXT_PUBLIC_USE_DIRECT_API=true to force direct browser calls to NEXT_PUBLIC_API_BASE_URL.
  const browserBase = !isServer
    ? (process.env.NEXT_PUBLIC_BROWSER_API_BASE_URL || (useDirectApiInBrowser ? '' : '/api/v1'))
    : '';
  const defaultPublicBase =
    isProduction
      ? 'https://api.avaliasolar.com.br'
      : 'http://localhost:3001';
  const publicBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    defaultPublicBase;

  // Browser defaults to publicBase if browserBase is missing, to avoid CORS issues
  // or proxy failures on the same-origin.
  const rawBase = isServer 
    ? (internalBase || serverProxyBase || (publicBase.startsWith('http') ? publicBase : defaultServerProxy)) 
    : (browserBase || '/api/v1');
  const origin = normalizeOrigin(rawBase);

  return {
    origin,
    baseUrl: `${origin}${API_VERSION_PATH}`,
    isInternal: (Boolean(internalBase) || (isServer && isProduction && rawBase.includes('ab0-backend'))) && isServer,
    isServer,
  };
};

export const getApiBaseUrl = () => getApiRuntimeConfig().baseUrl;

export const getApiOrigin = () => getApiRuntimeConfig().origin;

export const buildApiUrl = (endpoint: string) => {
  const baseUrl = stripTrailingSlash(getApiBaseUrl());
  // Remove leading slashes and trailing punctuation (colons, dots, commas) that might cause 404
  let cleanEndpoint = endpoint.replace(/^\/+/, '').replace(/[:.,]+$/, '');
  
  // Se o endpoint já começar com api/v1, removemos para evitar duplicação
  if (cleanEndpoint.toLowerCase().startsWith('api/v1/')) {
    cleanEndpoint = cleanEndpoint.substring(7);
  } else if (cleanEndpoint.toLowerCase() === 'api/v1') {
    cleanEndpoint = '';
  }
  
  return cleanEndpoint ? `${baseUrl}/${cleanEndpoint}` : baseUrl;
};

export const getApiRequestHeaders = (extraHeaders: Record<string, string> = {}) => {
  const { isInternal, isServer } = getApiRuntimeConfig();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extraHeaders,
  };

  if (isServer && isInternal) {
    headers['X-Forwarded-Proto'] = 'https';
  }

  if (!isServer && typeof window !== 'undefined') {
    const posthogBridge = window.__analyticsPosthog;
    if (posthogBridge?.isLoaded?.()) {
      const sessionId = posthogBridge.getSessionId?.();
      const distinctId = posthogBridge.getDistinctId?.();
      if (sessionId && !headers['X-PostHog-Session-Id']) {
        headers['X-PostHog-Session-Id'] = sessionId;
      }
      if (distinctId && !headers['X-PostHog-Distinct-Id']) {
        headers['X-PostHog-Distinct-Id'] = distinctId;
      }
    }
  }

  return headers;
};
