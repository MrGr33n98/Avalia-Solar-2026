import { NextRequest } from 'next/server';

import { getApiBaseUrl, getApiRequestHeaders } from '@/lib/api-config';
import { normalizeUf } from '@/lib/geography/catalog';

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);
const UPSTREAM_FORWARDED_HEADERS = [
  'forwarded',
  'x-forwarded-host',
  'x-forwarded-port',
  'x-forwarded-proto',
  'x-forwarded-for',
  'x-real-ip',
];
const CONDITIONAL_REQUEST_HEADERS = [
  'if-match',
  'if-none-match',
  'if-modified-since',
  'if-unmodified-since',
  'cache-control',
  'pragma',
];
const CACHE_RESPONSE_HEADERS = [
  'cache-control',
  'etag',
  'expires',
  'last-modified',
  'pragma',
  'vary',
  'x-locations-version',
];
const GEOGRAPHY_CACHE_RESPONSE_HEADERS = [
  'cache-control',
  'etag',
  'expires',
  'last-modified',
  'vary',
  'x-locations-version',
];
const GEOGRAPHY_VALIDATOR_REQUEST_HEADERS = new Set(['if-none-match', 'if-modified-since']);
const RETRYABLE_UPSTREAM_STATUSES = new Set([502, 503, 504]);

type RouteContext = {
  params: {
    path?: string[];
  };
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function normalizeApiBase(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /\/api\/v1$/i.test(trimmed) ? trimmed : `${trimmed}/api/v1`;
}

// Hosts que só existem em produção. Fora de produção (ex.: DEPLOY_ENVIRONMENT=staging) o proxy
// nunca os usa, nem como fallback: falha fechado em vez de vazar requisições para a produção.
const PRODUCTION_ONLY_HOSTS = new Set(['api.avaliasolar.com.br', 'ab0-backend']);

function isNonProductionDeploy() {
  const deploy = (process.env.DEPLOY_ENVIRONMENT || '').trim().toLowerCase();
  return deploy !== '' && deploy !== 'production';
}

function isProductionOnlyBase(base: string) {
  try {
    return PRODUCTION_ONLY_HOSTS.has(new URL(base).hostname.toLowerCase());
  } catch {
    return false;
  }
}

function resolveProxyApiBases() {
  const isolateFromProduction = isNonProductionDeploy();
  const candidates = [
    process.env.API_URL_INTERNAL,
    process.env.API_PROXY_TARGET,
    process.env.NODE_ENV === 'production' ? 'http://ab0-backend:3001/api/v1' : '',
    getApiBaseUrl(),
    process.env.NEXT_PUBLIC_BROWSER_API_BASE_URL,
    process.env.NEXT_PUBLIC_API_BASE_URL,
    process.env.NEXT_PUBLIC_API_URL,
    process.env.NODE_ENV === 'production' ? 'https://api.avaliasolar.com.br/api/v1' : '',
  ];

  const resolved: string[] = [];
  const seen = new Set<string>();

  candidates.forEach((candidate) => {
    if (!candidate) return;
    const normalized = normalizeApiBase(candidate);
    if (!normalized) return;
    if (seen.has(normalized)) return;
    
    // Skip relative paths to avoid recursive proxy loops
    if (!normalized.startsWith('http')) return;
    if (isolateFromProduction && isProductionOnlyBase(normalized)) return;
    
    seen.add(normalized);
    resolved.push(normalized);
  });

  return resolved;
}

function buildUpstreamUrl(baseUrl: string, pathSegments: string[], search: string) {
  const encodedPath = pathSegments.map((segment) => encodeURIComponent(segment)).join('/');
  return `${baseUrl}/${encodedPath}${search}`;
}

const AUTH_COOKIE_PATTERN = /(?:^|;\s*)(?:jwt_token|better-auth[^=]*|_ab0_[^=]*|remember_user_token|session_token|__Secure-better-auth[^=]*)=/i;

function hasAuthCookie(cookieHeader: string | null) {
  if (!cookieHeader) return false;
  return AUTH_COOKIE_PATTERN.test(cookieHeader);
}

function buildUpstreamHeaders(
  request: NextRequest,
  bodyLength?: number,
  options: { forwardValidators?: boolean; stripCookies?: boolean } = {}
) {
  const { forwardValidators = false, stripCookies = false } = options;
  const headers = new Headers(request.headers);
  const forwardedFor = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const forwardedPort = request.headers.get('x-forwarded-port');
  const forwardedProto =
    request.headers.get('x-forwarded-proto') ||
    request.nextUrl.protocol.replace(':', '') ||
    'https';

  headers.delete('host');
  headers.delete('connection');
  headers.delete('content-length');
  if (stripCookies) {
    headers.delete('cookie');
    headers.delete('authorization');
  }
  UPSTREAM_FORWARDED_HEADERS.forEach((header) => headers.delete(header));
  CONDITIONAL_REQUEST_HEADERS.forEach((header) => {
    if (!forwardValidators || !GEOGRAPHY_VALIDATOR_REQUEST_HEADERS.has(header)) {
      headers.delete(header);
    }
  });

  if (typeof bodyLength === 'number' && bodyLength >= 0) {
    headers.set('content-length', bodyLength.toString());
  }

  const defaults = getApiRequestHeaders();
  Object.entries(defaults).forEach(([key, value]) => {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  });

  // Preserve client forwarding metadata so backend rate-limit/security rules
  // can evaluate real visitors instead of the frontend container IP.
  if (forwardedFor) headers.set('x-forwarded-for', forwardedFor);
  if (realIp) headers.set('x-real-ip', realIp);
  if (forwardedHost) headers.set('x-forwarded-host', forwardedHost);
  if (forwardedPort) headers.set('x-forwarded-port', forwardedPort);
  if (forwardedProto) headers.set('x-forwarded-proto', forwardedProto);

  return headers;
}

function isJsonContentType(contentType: string) {
  return (
    contentType.includes('application/json') ||
    contentType.includes('application/problem+json') ||
    contentType.includes('+json')
  );
}

function isPublicGetEndpoint(pathSegments: string[]) {
  const firstSegment = (pathSegments[0] || '').toLowerCase();
  return firstSegment === 'categories' || firstSegment === 'banners';
}

function isPublicCatalogRequest(request: NextRequest, pathSegments: string[]) {
  if (request.method.toUpperCase() !== 'GET') return false;
  if (request.headers.has('authorization') || hasAuthCookie(request.headers.get('cookie'))) {
    return false;
  }

  const [resource = '', second = '', ...rest] = pathSegments.map((s) => s.toLowerCase());
  if (resource === 'companies') {
    if (!second) {
      return request.nextUrl.searchParams.get('mine') !== 'true';
    }
    if (rest.length === 0 && (second === 'featured' || second === 'count')) {
      return true;
    }
    if (second === 'by_slug' && rest.length === 1) {
      return true;
    }
    return false;
  }

  return (
    resource === 'categories' ||
    resource === 'banners' ||
    resource === 'products' ||
    resource === 'articles'
  );
}

function isPublicGeographyRequest(request: NextRequest, pathSegments: string[]) {
  if (request.method.toUpperCase() !== 'GET') return false;
  if (request.headers.has('cookie') || request.headers.has('authorization')) return false;

  const [resource, endpoint, ...extraSegments] = pathSegments;
  if (resource !== 'companies' || extraSegments.length > 0) return false;

  const queryKeys = Array.from(request.nextUrl.searchParams.keys());
  if (endpoint === 'states') return queryKeys.length === 0;
  if (endpoint !== 'cities' || queryKeys.length !== 1 || queryKeys[0] !== 'state') return false;

  const states = request.nextUrl.searchParams.getAll('state');
  return states.length === 1 && normalizeUf(states[0]) === states[0];
}

function hasPublicGeographyCacheHeaders(response: Response) {
  if (![200, 304].includes(response.status) || response.headers.has('set-cookie')) return false;

  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (!cacheControl.includes('public') || /\b(private|no-store)\b/.test(cacheControl)) return false;

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (response.status === 200 && !isJsonContentType(contentType)) return false;
  if (response.status === 304 && contentType && !isJsonContentType(contentType)) return false;

  const vary = (response.headers.get('vary') || '').toLowerCase();
  return !vary.split(',').some((value) => ['*', 'cookie', 'authorization'].includes(value.trim()));
}

function shouldRetryWithFallback(upstreamResponse: Response, method: string, pathSegments: string[]) {
  if (RETRYABLE_UPSTREAM_STATUSES.has(upstreamResponse.status)) {
    return true;
  }

  if (upstreamResponse.status !== 403) {
    return false;
  }

  // Public home data endpoints are safe to retry across fallback upstreams.
  if (method === 'GET' && isPublicGetEndpoint(pathSegments)) {
    return true;
  }

  const contentType = (upstreamResponse.headers.get('content-type') || '').toLowerCase();

  // Business/security 403s from API come as JSON and should be returned as-is.
  // Non-JSON 403s are usually infra blocks (host/proxy/waf), so try next upstream.
  return !isJsonContentType(contentType);
}

async function discardResponseBody(response: Response) {
  try {
    await response.body?.cancel();
  } catch {
    // Best-effort cleanup before retrying another upstream.
  }
}

const UPSTREAM_PUBLIC_TIMEOUT_MS = 8000;
const UPSTREAM_DEFAULT_TIMEOUT_MS = 15000;

async function proxyRequest(request: NextRequest, context: RouteContext): Promise<Response> {
  const pathSegments = context.params.path ?? [];
  const cacheableGeographyRequest = isPublicGeographyRequest(request, pathSegments);
  const cacheableCatalogRequest = !cacheableGeographyRequest && isPublicCatalogRequest(request, pathSegments);
  const cacheablePublicRequest = cacheableGeographyRequest || cacheableCatalogRequest;
  const upstreamBases = resolveProxyApiBases();
  const method = request.method.toUpperCase();
  const requestBody =
    method === 'GET' || method === 'HEAD'
      ? undefined
      : await request.arrayBuffer();

  const timeoutMs = isPublicGetEndpoint(pathSegments)
    ? UPSTREAM_PUBLIC_TIMEOUT_MS
    : UPSTREAM_DEFAULT_TIMEOUT_MS;

  let lastError: unknown;
  let isTimeout = false;

  for (let index = 0; index < upstreamBases.length; index += 1) {
    const upstreamBase = upstreamBases[index];
    const upstreamUrl = buildUpstreamUrl(upstreamBase, pathSegments, request.nextUrl.search);
    const hasFallback = index < upstreamBases.length - 1;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      isTimeout = true;
      controller.abort(new Error(`Upstream timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    const onClientAbort = () => {
      controller.abort(new Error('Client aborted'));
    };
    if (request.signal) {
      request.signal.addEventListener('abort', onClientAbort, { once: true });
    }

    try {
      const init: RequestInit & { duplex?: 'half' } = {
        method,
        headers: buildUpstreamHeaders(request, requestBody?.byteLength, {
          forwardValidators: cacheablePublicRequest,
          stripCookies: cacheableCatalogRequest,
        }),
        cache: 'no-store',
        redirect: 'manual',
        signal: controller.signal,
      };

      if (requestBody) {
        init.body = requestBody.slice(0);
        init.duplex = 'half';
      }

      const upstreamResponse = await fetch(upstreamUrl, init);

      if (hasFallback && shouldRetryWithFallback(upstreamResponse, method, pathSegments)) {
        await discardResponseBody(upstreamResponse);
        continue;
      }

      const responseHeaders = new Headers(upstreamResponse.headers);
      HOP_BY_HOP_RESPONSE_HEADERS.forEach((header) => responseHeaders.delete(header));
      CACHE_RESPONSE_HEADERS.forEach((header) => responseHeaders.delete(header));

      const preservePublicCacheHeaders =
        cacheablePublicRequest && hasPublicGeographyCacheHeaders(upstreamResponse);
      if (preservePublicCacheHeaders) {
        GEOGRAPHY_CACHE_RESPONSE_HEADERS.forEach((header) => {
          const value = upstreamResponse.headers.get(header);
          if (value) responseHeaders.set(header, value);
        });
      } else {
        responseHeaders.set('cache-control', 'no-store, max-age=0');
      }

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      lastError = error;
      if (hasFallback && !request.signal.aborted) {
        continue;
      }
    } finally {
      clearTimeout(timeoutId);
      if (request.signal) {
        request.signal.removeEventListener('abort', onClientAbort);
      }
    }
  }

  const message = lastError instanceof Error ? lastError.message : 'Upstream request failed';
  const status = isTimeout ? 504 : 502;
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function OPTIONS(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}

export async function HEAD(request: NextRequest, context: RouteContext) {
  return proxyRequest(request, context);
}
