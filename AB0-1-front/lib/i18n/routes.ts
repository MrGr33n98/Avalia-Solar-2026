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
