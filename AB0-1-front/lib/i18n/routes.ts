import type { Locale } from './navigation';

export const INTERNATIONAL_PREFIXES = {
  en: 'en', es: 'es', 'pt-pt': 'pt-PT', 'zh-cn': 'zh-CN',
} as const;

export type InternationalPrefix = keyof typeof INTERNATIONAL_PREFIXES;
export type InternationalLocale = (typeof INTERNATIONAL_PREFIXES)[InternationalPrefix];
export type InternationalResource = 'products' | 'companies' | 'categories' | 'blog';

export function parseInternationalPrefix(value: string): InternationalLocale | null {
  if (!Object.prototype.hasOwnProperty.call(INTERNATIONAL_PREFIXES, value)) return null;
  return INTERNATIONAL_PREFIXES[value as InternationalPrefix];
}

export function parseInternationalResource(value: string): InternationalResource | null {
  return ['products', 'companies', 'categories', 'blog'].includes(value) ? value as InternationalResource : null;
}

export function validInternationalSlug(value: string): boolean {
  return value.length <= 160 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function localeFromPath(path: string | null): InternationalLocale | null {
  return parseInternationalPrefix(path?.split('/')[1] || '');
}

export function internationalHome(locale: Locale): string {
  return locale === 'pt-BR' ? '/' : '/' + locale.toLowerCase();
}

export function isInternationalPreviewPath(path: string): boolean {
  const parts = path.split('/').slice(1);
  if (!parseInternationalPrefix(parts[0] || '')) return false;
  if (parts.length === 1 || (parts.length === 2 && parts[1] === '')) return true;
  if (parts.length === 2) return !!parseInternationalResource(parts[1]);
  return parts.length === 3 && !!parseInternationalResource(parts[1]) && validInternationalSlug(parts[2]);
}

// Never prefix authenticated routes, arbitrary paths, or unverified detail URLs.
export function localeSwitchDestination(
  pathname: string | null,
  next: Locale,
  previewEnabled: boolean,
  availableLocales: readonly Locale[] = [],
): string | null {
  if (!pathname || !previewEnabled) return null;
  const current = localeFromPath(pathname);
  const original = current ? pathname.slice(internationalHome(current).length) || '/' : pathname;
  if (original === '/') return internationalHome(next);
  const parts = original.split('/').slice(1);
  if (!parseInternationalResource(parts[0] || '')) return null;
  if (parts.length === 1) return next === 'pt-BR' ? original : internationalHome(next) + original;
  if (current && parts.length === 2 && validInternationalSlug(parts[1])) {
    if (next === 'pt-BR') return original;
    if (availableLocales.includes(next)) return internationalHome(next) + original;
  }
  // On the original detail page the existing inline translation preview remains available.
  return null;
}

export function publicNavigationPath(path: string, current: InternationalLocale | null): string {
  if (!current) return path;
  if (path === '/') return internationalHome(current);
  if (/^\/(companies|products|categories|blog)$/.test(path)) return internationalHome(current) + path;
  return path;
}
