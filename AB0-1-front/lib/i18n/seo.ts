import { DEFAULT_LOCALE, LOCALES } from './navigation';
import type { Locale } from './navigation';

// Somente caminhos do catálogo; nunca prefixar áreas autenticadas ou APIs.
const PUBLIC_CATALOG_PATH = /^(?:\/|\/(?:companies|products|categories|blog)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?)$/;

export function localizedCatalogPath(path: string, locale: Locale): string {
  if (!PUBLIC_CATALOG_PATH.test(path) || !LOCALES.includes(locale)) {
    throw new Error('Caminho ou idioma não permitido');
  }
  if (locale === DEFAULT_LOCALE) return path;
  return `/${locale.toLowerCase()}${path === '/' ? '' : path}`;
}

// O chamador deve fornecer exclusivamente traduções completas e publicadas.
// Não conectado aos metadados/sitemaps até que as rotas sejam realmente lançadas.
export function catalogAlternates(
  path: string,
  published: readonly Locale[]
): Record<string, string> {
  if (!published.includes(DEFAULT_LOCALE)) return {};
  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    if (published.includes(locale)) languages[locale] = localizedCatalogPath(path, locale);
  }
  languages['x-default'] = localizedCatalogPath(path, DEFAULT_LOCALE);
  return languages;
}
