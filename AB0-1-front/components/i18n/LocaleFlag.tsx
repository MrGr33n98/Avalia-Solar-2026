import type { Locale } from '@/lib/i18n/navigation';

const flags: Record<Locale, string> = {
  'pt-BR': 'br',
  en: 'gb',
  es: 'es',
  'pt-PT': 'pt',
  'zh-CN': 'cn',
};

export default function LocaleFlag({ locale }: { locale: Locale }) {
  return (
    <span
      aria-hidden="true"
      data-testid={`locale-flag-${locale}`}
      className="inline-flex h-5 w-7 shrink-0 overflow-hidden rounded-[4px] ring-1 ring-black/10 dark:ring-white/20"
      style={{ backgroundImage: `url(/flags/${flags[locale]}.svg)`, backgroundSize: '100% 100%' }}
    />
  );
}
