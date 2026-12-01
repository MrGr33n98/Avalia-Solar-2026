import React, { createContext, useContext } from 'react';
export const LOCALES = ['pt-BR', 'en', 'es', 'pt-PT', 'zh-CN'] as const;
export type Locale = (typeof LOCALES)[number];
export function explicitLocale(value: unknown): Locale | undefined {
  return LOCALES.find((locale) => locale === value);
}
type Labels = Record<string, string>;
export function readUiCopy(payload: unknown, locale: Locale): Labels {
  if (!payload || typeof payload !== 'object') return {};
  const copy = (payload as { data?: { ui_copy?: { locale?: unknown; labels?: unknown } } }).data?.ui_copy;
  if (!copy || copy.locale !== locale || !copy.labels || typeof copy.labels !== 'object' || Array.isArray(copy.labels)) return {};
  const entries = Object.entries(copy.labels);
  if (entries.length > 250 || entries.some(([key, value]) => key.length > 300 || typeof value !== 'string' || value.length > 400)) return {};
  return Object.fromEntries(entries) as Labels;
}
export function localize(locale: Locale, source: string, labels: Labels = {}): string {
  return locale !== 'pt-BR' && Object.prototype.hasOwnProperty.call(labels, source) ? labels[source] : source;
}
export const LocaleContext = createContext<{ locale: Locale; labels: Labels }>({ locale: 'pt-BR', labels: {} });
export function useWidgetCopy() {
  const { locale, labels } = useContext(LocaleContext);
  return { locale, t: (source: string) => localize(locale, source, labels) };
}
