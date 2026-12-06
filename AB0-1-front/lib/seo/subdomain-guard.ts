import type { ProductSurface } from '@/lib/host-context';
import { SURFACE_ORIGINS } from '@/lib/routing/surface-origins';

const PUBLIC_CATALOG_PREFIXES = [
  '/companies',
  '/categories',
  '/products',
  '/blog',
  '/melhores-empresas',
  '/solucoes',
  '/storefront',
] as const;

export function isPublicCatalogPath(pathname: string): boolean {
  return PUBLIC_CATALOG_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isPrivateSurface(surface: ProductSurface): boolean {
  return surface === 'crm' || surface === 'company_app';
}

export interface SubdomainSeoDecision {
  redirectUrl: string | null;
  noindexHeader: boolean;
}

/**
 * Isola os subdomínios operacionais (app. e crm.) do índice público:
 * - Rotas públicas de diretório/catálogo batendo em app./crm. recebem redirect 308 para www.
 * - Demais rotas em app./crm. recebem header X-Robots-Tag: noindex, nofollow.
 */
export function resolveSubdomainSeoDecision(
  surface: ProductSurface,
  pathname: string,
  search = ''
): SubdomainSeoDecision {
  if (!isPrivateSurface(surface)) {
    return { redirectUrl: null, noindexHeader: false };
  }

  if (isPublicCatalogPath(pathname)) {
    const publicOrigin = SURFACE_ORIGINS.public.replace(/\/+$/, '');
    return {
      redirectUrl: `${publicOrigin}${pathname}${search}`,
      noindexHeader: true,
    };
  }

  return { redirectUrl: null, noindexHeader: true };
}
