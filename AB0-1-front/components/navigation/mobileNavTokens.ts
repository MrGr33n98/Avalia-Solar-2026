/**
 * Mobile Navigation Tokens & Configuration
 * Avalia Solar — PWA Mobile Bottom Navigation
 */

export const MOBILE_NAV_HEIGHT = 64; // pílula de vidro flutuante (sem safe-area); some 12px de margem inferior
export const MOBILE_NAV_FAB_SIZE = 44; // legacy token fallback
export const MOBILE_NAV_ICON_SIZE = 22; // ícones da barra pública
export const MOBILE_NAV_Z_INDEX = 50; // z-50 for proper overlay stacking

/**
 * Rotas onde a navegação inferior pública deve ser ocultada para evitar conflito
 * com shells especializadas (dashboard empresarial, reviewer, chat tela cheia).
 */
export const HIDDEN_MOBILE_NAV_PREFIXES = [
  '/dashboard',
  '/review-dashboard',
  '/creator-studio',
  '/chat',
] as const;

export const HIDDEN_MOBILE_NAV_EXACT_ROUTES = [
  '/profile', // redireciona para /review-dashboard/profile
] as const;

export function shouldHideMobileNav(pathname: string | null): boolean {
  if (!pathname) return false;

  if (HIDDEN_MOBILE_NAV_EXACT_ROUTES.some((route) => pathname === route)) {
    return true;
  }

  return HIDDEN_MOBILE_NAV_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
