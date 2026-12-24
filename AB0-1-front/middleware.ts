import { NextRequest, NextResponse } from 'next/server';
import { isInternationalPreviewPath, localeFromPath } from '@/lib/i18n/routes';
import { resolveSurfaceFromHost } from '@/lib/host-context';
import { SURFACE_ORIGINS, isCanonicalSurfaceHost } from '@/lib/routing/surface-origins';
import { resolveSubdomainSeoDecision } from '@/lib/seo/subdomain-guard';
import { suspendedSocialDestination } from '@/lib/mvp-reviews';
import { parseUsOrigin, isUsMarketHost, usHostDecision, US_PREVIEW_PATH } from '@/lib/markets/domain-registry';
import { usBrand } from '@/lib/markets/us-brand';
import {
  HOME_HERO_EXPERIMENT_COOKIE,
  HOME_HERO_EXPERIMENT_TTL_DAYS,
  isHomeHeroExperimentEnabled,
  resolveHomeHeroVariant,
  shouldAssignHomeHeroExperimentCookie,
} from '@/lib/experiments/homeHeroExperiment';

const LEGACY_COMPANIES_PATH = '/companies';
const COMPANIES_CATEGORIES_PATH = '/companies/categorias';
const FALLBACK_CATEGORY_SLUG = 'categoria';

interface CategoryTreeLike {
  id?: number;
  name?: string;
  seo_url?: string;
  slug?: string;
  children?: CategoryTreeLike[];
  subcategories?: CategoryTreeLike[];
}

function normalizeCategoryIds(value: string | null): number[] {
  if (!value) return [];

  const parsed = value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item > 0);

  return Array.from(new Set(parsed)).sort((a, b) => a - b);
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractCollection(payload: unknown): CategoryTreeLike[] {
  if (Array.isArray(payload)) return payload as CategoryTreeLike[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as CategoryTreeLike[];
    if (Array.isArray(obj.categories)) return obj.categories as CategoryTreeLike[];
  }
  return [];
}

function flattenCategoryIndex(categories: CategoryTreeLike[]): Record<number, string> {
  const queue = [...categories];
  const index: Record<number, string> = {};

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || typeof current.id !== 'number') continue;

    const candidate = slugify(String(current.seo_url || current.slug || current.name || ''));
    if (candidate) {
      index[current.id] = candidate;
    }

    if (Array.isArray(current.children)) queue.push(...current.children);
    if (Array.isArray(current.subcategories)) queue.push(...current.subcategories);
  }

  return index;
}

let cachedSlugIndex: Record<number, string> | null = null;
let cachedSlugIndexExpiresAt = 0;
const SLUG_CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutos em memória no worker

async function resolveCategorySlugIndex(request: NextRequest): Promise<Record<number, string>> {
  const now = Date.now();
  if (cachedSlugIndex && now < cachedSlugIndexExpiresAt) {
    return cachedSlugIndex;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const response = await fetch(`${request.nextUrl.origin}/api/v1/categories/tree`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) return cachedSlugIndex || {};
    const payload = await response.json();
    const index = flattenCategoryIndex(extractCollection(payload));
    if (Object.keys(index).length > 0) {
      cachedSlugIndex = index;
      cachedSlugIndexExpiresAt = now + SLUG_CACHE_TTL_MS;
    }
    return index;
  } catch {
    return cachedSlugIndex || {};
  }
}

function buildCompaniesCategoriesPath(
  categoryIds: number[],
  slugById: Record<number, string>
): string {
  if (categoryIds.length === 0) return LEGACY_COMPANIES_PATH;

  const segments = categoryIds.map((id) => {
    const slug = slugById[id] || `${FALLBACK_CATEGORY_SLUG}-${id}`;
    return `${slug}--${id}`;
  });

  return `${COMPANIES_CATEGORIES_PATH}/${segments.join('/')}`;
}

// This middleware runs on the edge
export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const marketHost = request.headers.get('host') || '';
  const usOrigin = process.env.NEXT_PUBLIC_US_MARKET_ORIGIN;
  const usPreview = process.env.US_MARKET_PREVIEW_ENABLED === 'true';
  const usDomain = usPreview && process.env.US_MARKET_DOMAIN_ENABLED === 'true';
  const marketHeaders = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  const decision = usHostDecision(pathname, request.method, marketHost, usOrigin, usDomain);

  // The internal shell marker is never accepted from an external request.
  if (request.headers.has('x-avalia-us-shell')) {
    return new NextResponse('Not Found', { status: 404, headers: marketHeaders });
  }
  // Only the configured canonical US origin may serve the dedicated PWA assets.
  const configuredUsOrigin = parseUsOrigin(usOrigin);
  const canonicalUs = usDomain && configuredUsOrigin &&
    marketHost.toLowerCase().replace(/:\d+$/, '') === new URL(configuredUsOrigin).hostname;
  if (['/us-market-manifest.webmanifest', '/us-market-sw.js'].includes(pathname)) {
    if (!canonicalUs || process.env.NEXT_PUBLIC_US_PWA_ENABLED !== 'true' ||
        !['GET', 'HEAD'].includes(request.method)) {
      return new NextResponse('Not Found', { status: 404, headers: marketHeaders });
    }
    if (pathname === '/us-market-sw.js') {
      const response = NextResponse.next();
      Object.entries(marketHeaders).forEach(([key, value]) => response.headers.set(key, value));
      return response;
    }
    const brand = usBrand();
    return NextResponse.json({
      id: '/', name: brand.name + ' US', short_name: brand.name, lang: 'en-US',
      start_url: '/', scope: '/', display: 'standalone', theme_color: brand.primary,
      background_color: '#ffffff', icons: [
        { src: '/icons/avalia-solar-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/avalia-solar-512x512.png', sizes: '512x512', type: 'image/png' }
      ]
    }, { headers: { ...marketHeaders, 'Content-Type': 'application/manifest+json' } });
  }
  if (isUsMarketHost(marketHost, usOrigin) && pathname === '/robots.txt') {
    return new NextResponse('User-agent: *\nDisallow: /\n', {
      headers: { ...marketHeaders, 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
  if (canonicalUs && ['/icons/avalia-solar-192x192.png', '/icons/avalia-solar-512x512.png',
      '/icons/avalia-solar-apple-touch-180x180.png'].includes(pathname) &&
      ['GET', 'HEAD'].includes(request.method)) {
    return NextResponse.next();
  }
  if (decision === 'deny') {
    return new NextResponse('Not Found', { status: 404, headers: marketHeaders });
  }
  if (decision === 'directory') {
    const origin = parseUsOrigin(usOrigin)!;
    const canonicalHost = new URL(origin).hostname;
    if (marketHost.toLowerCase().replace(/:\d+$/, '') !== canonicalHost || pathname !== '/') {
      const target = new URL('/', origin);
      request.nextUrl.searchParams.forEach((value, key) => {
        if (key === 'state' || key === 'city') target.searchParams.set(key, value);
      });
      return NextResponse.redirect(target, { status: 307, headers: marketHeaders });
    }
    const target = request.nextUrl.clone();
    target.pathname = US_PREVIEW_PATH;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-avalia-us-shell', '1');
    const response = NextResponse.rewrite(target, { request: { headers: requestHeaders } });
    Object.entries(marketHeaders).forEach(([key, value]) => response.headers.set(key, value));
    return response;
  }
  // Preserve existing API routing on BR, CRM, and app hosts.
  if (pathname === '/api' || pathname.startsWith('/api/')) return NextResponse.next();

  // Internal preview/import tools must not be exposed to anonymous production visitors.
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_EXPOSE_INTERNAL_TOOLS !== 'true' &&
      ['/admin/categories', '/debug-design', '/test-images', '/banner-studio']
        .some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }
  const socialDestination = suspendedSocialDestination(pathname);
  if (socialDestination) {
    const target = request.nextUrl.clone();
    target.pathname = socialDestination;
    target.search = '';
    const response = NextResponse.redirect(target, 307);
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }
  const experimentEnabled = isHomeHeroExperimentEnabled();
  const experimentCookieValue = request.cookies.get(HOME_HERO_EXPERIMENT_COOKIE)?.value;
  const resolvedExperimentVariant = resolveHomeHeroVariant({
    enabled: experimentEnabled,
    cookieValue: experimentCookieValue,
  });
  // Get the token from httpOnly cookie
  const token = request.cookies.get('jwt_token')?.value;
  const isRscRequest =
    request.headers.get('rsc') === '1' || request.nextUrl.searchParams.has('_rsc');
  const isServerActionRequest = request.headers.has('next-action');

  // Define protected routes
  const protectedPaths = [
    '/dashboard',
    '/profile',
    '/company-dashboard',
    '/review-dashboard',
    '/creator-studio',
  ];

  // Check if the current path is protected
  const isProtectedRoute = protectedPaths.some((path) =>
    pathname.startsWith(path.replace('[id]', ''))
  );

  const isCompanyFlowSubroute =
    pathname.startsWith('/companies/') &&
    /\/(review|quote|claim)(?:\/|$)/.test(pathname);

  const isPublicCacheableRoute =
    pathname === '/' ||
    pathname === '/founder' ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname === '/companies' ||
    pathname.startsWith('/companies/categorias') ||
    (pathname.startsWith('/companies/') && !isCompanyFlowSubroute) ||
    pathname === '/categories' ||
    pathname.startsWith('/categories/') ||
    pathname === '/products' ||
    pathname.startsWith('/products/');

  const shouldDisableCache =
    isServerActionRequest ||
    isProtectedRoute ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/company-dashboard') ||
    (isRscRequest && !isPublicCacheableRoute);

  if (process.env.NODE_ENV === 'development') {
    console.log(`[Middleware] Request to: ${pathname}`, {
      hasToken: !!token,
      cookieCount: request.cookies.getAll().length,
      isRscRequest,
      isServerActionRequest,
      shouldDisableCache,
    });
  }

  const applyNoStoreHeaders = (response: NextResponse) => {
    if (!shouldDisableCache) {
      if (isRscRequest && isPublicCacheableRoute) {
        response.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      }
      return response;
    }
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    return response;
  };

  const maybeAttachHomeHeroExperimentCookie = (response: NextResponse) => {
    if (
      !shouldAssignHomeHeroExperimentCookie({
        pathname,
        enabled: experimentEnabled,
        cookieValue: experimentCookieValue,
      })
    ) {
      return response;
    }

    response.cookies.set({
      name: HOME_HERO_EXPERIMENT_COOKIE,
      value: resolvedExperimentVariant,
      maxAge: HOME_HERO_EXPERIMENT_TTL_DAYS * 24 * 60 * 60,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  };

  // Resolve Product Surface (CRM vs Company App vs Public Platform)
  const host = request.headers.get('host') || '';
  const cleanHost = host.split(':')[0].toLowerCase().trim();

  // Redirecionamento canônico: apex domain (avaliasolar.com.br) -> www.avaliasolar.com.br (HTTP 308)
  if (cleanHost === 'avaliasolar.com.br') {
    const canonicalTarget = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      'https://www.avaliasolar.com.br'
    );
    return applyNoStoreHeaders(NextResponse.redirect(canonicalTarget, 308));
  }

  const surface = resolveSurfaceFromHost(host);
  const search = request.nextUrl.search;

  // Isolamento SEO dos subdomínios app. e crm.: redireciona rotas públicas para www e aplica X-Robots-Tag
  const subdomainSeo = resolveSubdomainSeoDecision(surface, pathname, search);
  const applySubdomainRobotsHeader = (response: NextResponse) => {
    if (subdomainSeo.noindexHeader) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }
    return response;
  };
  if (subdomainSeo.redirectUrl) {
    return applySubdomainRobotsHeader(
      applyNoStoreHeaders(NextResponse.redirect(subdomainSeo.redirectUrl, 308))
    );
  }

  if (pathname === '/markets/us' || pathname.startsWith('/markets/us/')) {
    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
    if (pathname !== '/markets/us' || surface !== 'public' || process.env.US_MARKET_PREVIEW_ENABLED !== 'true') {
      return new NextResponse('Not Found', { status: 404, headers });
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new NextResponse('Not Found', { status: 404, headers });
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-avalia-us-shell', '1');
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
    return response;
  }

  // International previews are separate routes, never rewrites of protected paths.
  if (localeFromPath(pathname)) {
    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
    if (surface !== 'public' || process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true' ||
        !isInternationalPreviewPath(pathname)) {
      return new NextResponse('Not Found', { status: 404, headers });
    }
    const response = NextResponse.next();
    Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
    return response;
  }

  // Links legados devem abrir o mesmo workspace da navegação empresarial.
  if (
    surface !== 'crm' &&
    pathname === '/dashboard' &&
    request.nextUrl.searchParams.get('tab') === 'proposals'
  ) {
    const target = request.nextUrl.clone();
    target.pathname = '/dashboard/proposals';
    target.searchParams.delete('tab');
    return applyNoStoreHeaders(NextResponse.redirect(target, 307));
  }

  // CANONICAL SURFACE HOST FIREWALL (308 Permanent Redirects for misrouted paths)
  // Only redirect when requests hit canonical production domains (e.g. www.avaliasolar.com.br),
  // never on localhost, 127.0.0.1, or local/CI test runners.
  if (
    surface === 'public' &&
    process.env.NODE_ENV === 'production' &&
    isCanonicalSurfaceHost(cleanHost)
  ) {
    // 1a. Sales CRM paths on www -> redirect to crm.avaliasolar.com.br
    if (pathname.startsWith('/dashboard/sales')) {
      const canonicalTarget = `${SURFACE_ORIGINS.crm}${pathname}${search}`;
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(canonicalTarget, 308))
      );
    }

    // 1b. Company Portal paths on www -> redirect to app.avaliasolar.com.br
    if (
      pathname === '/dashboard' ||
      pathname.startsWith('/dashboard/') ||
      pathname.startsWith('/company-dashboard') ||
      pathname === '/select-company'
    ) {
      const canonicalTarget = `${SURFACE_ORIGINS.company}${pathname}${search}`;
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(canonicalTarget, 308))
      );
    }
  }

  // 2. CRM Surface Routing (crm.avaliasolar.com.br)
  if (surface === 'crm') {
    if (!token && (pathname === '/' || pathname.startsWith('/dashboard'))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname + search);
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(loginUrl))
      );
    }

    if (pathname === '/' || pathname === '/dashboard' || pathname === '/dashboard/sales') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(new URL('/dashboard/sales/leads', request.url)))
      );
    }
    if (pathname === '/dashboard/companies' || pathname === '/dashboard/clients') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(
          NextResponse.redirect(new URL('/dashboard/sales/accounts', request.url))
        )
      );
    }
    if (pathname === '/dashboard/reports') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(new URL('/dashboard/sales/reports', request.url)))
      );
    }
    if (pathname === '/dashboard/import') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(new URL('/dashboard/sales/import', request.url)))
      );
    }
    if (pathname === '/dashboard/proposals') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(
          NextResponse.redirect(new URL('/dashboard/sales/pipeline', request.url))
        )
      );
    }
    if (pathname === '/today' || pathname === '/dashboard/today') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(new URL('/dashboard/sales/today', request.url)))
      );
    }
  }

  // 3. Company Application Surface Routing (app.avaliasolar.com.br)
  if (surface === 'company_app') {
    // 3a. CRM routes hit on app -> redirect 308 to crm
    if (pathname.startsWith('/dashboard/sales')) {
      const canonicalTarget = `${SURFACE_ORIGINS.crm}${pathname}${search}`;
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(canonicalTarget, 308))
      );
    }

    if (!token && (pathname === '/' || pathname.startsWith('/dashboard'))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname + search);
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(loginUrl))
      );
    }

    if (pathname === '/') {
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(new URL('/dashboard', request.url)))
      );
    }
  }

  if (pathname === LEGACY_COMPANIES_PATH) {
    const categoryIds = normalizeCategoryIds(request.nextUrl.searchParams.get('category_ids'));

    if (categoryIds.length > 0) {
      const slugById = await resolveCategorySlugIndex(request);
      const destinationPath = buildCompaniesCategoriesPath(categoryIds, slugById);

      const redirectUrl = new URL(destinationPath, request.url);
      request.nextUrl.searchParams.forEach((value, key) => {
        if (key === 'category_ids') return;
        redirectUrl.searchParams.append(key, value);
      });

      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(redirectUrl, 301))
      );
    }
  }

  if (isProtectedRoute) {
    if (!token) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(
          `[Middleware] Unauthorized access to protected route: ${pathname}. Redirecting to /login`
        );
      }
      const loginUrl = new URL('/login', request.url);
      const redirectTo = pathname + request.nextUrl.search;
      loginUrl.searchParams.set('redirect', redirectTo);
      return maybeAttachHomeHeroExperimentCookie(
        applyNoStoreHeaders(NextResponse.redirect(loginUrl))
      );
    }
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Middleware] Authorized access to: ${pathname}`);
    }
  }

  // Continue with the request
  return applySubdomainRobotsHeader(
    maybeAttachHomeHeroExperimentCookie(applyNoStoreHeaders(NextResponse.next()))
  );
}

// Configure which paths the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
    '/api/:path*',
  ],
};
