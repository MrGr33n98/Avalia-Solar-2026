'use client';

import { Globe } from 'lucide-react';
import { LOCALES, LOCALE_LABELS, LOCALE_SHORT_LABELS, resolveLocale } from '@/lib/i18n/navigation';
import { useLocale } from './LocaleProvider';

export default function LanguageSwitcher() {
  const { enabled, locale, setLocale, messages } = useLocale();
  if (!enabled) return null;

  return (
    <label className="relative inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 focus-within:ring-2 focus-within:ring-brand-blue">
      <Globe className="h-4 w-4" aria-hidden="true" />
      <span aria-hidden="true">{LOCALE_SHORT_LABELS[locale]}</span>
      <select
        aria-label={messages.language}
        title={messages.language}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={locale}
        onChange={(event) => setLocale(resolveLocale(event.target.value))}
        data-testid="language-switcher"
      >
        {LOCALES.map((item) => (
          <option key={item} value={item} lang={item}>{LOCALE_LABELS[item]}</option>
        ))}
      </select>
    </label>
  );
}
