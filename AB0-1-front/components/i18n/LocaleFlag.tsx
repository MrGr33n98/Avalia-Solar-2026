import type { Locale } from '@/lib/i18n/navigation';

const flags: Record<Locale, string> = {
  'pt-BR': '/assets/icons/avalia-3d/bandeira-brasil.webp',
  en: '/assets/icons/avalia-3d/bandeira-estados-unidos.webp',
  es: '/assets/icons/avalia-3d/bandeira-espanha.webp',
  'pt-PT': '/flags/pt.svg',
  'zh-CN': '/assets/icons/avalia-3d/bandeira-china.webp',
};

export default function LocaleFlag({ locale }: { locale: Locale }) {
  return (
    <span
      aria-hidden="true"
      data-testid={`locale-flag-${locale}`}
      className="inline-flex h-5 w-7 shrink-0 overflow-hidden rounded-[4px]"
      style={{ backgroundImage: `url(${flags[locale]})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }}
    />
  );
}
