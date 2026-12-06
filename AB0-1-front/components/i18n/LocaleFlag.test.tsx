import { render, screen } from '@testing-library/react';
import LocaleFlag from './LocaleFlag';
import { LOCALES, type Locale } from '@/lib/i18n/navigation';

const expected: Record<Locale, string> = {
  'pt-BR': '/assets/icons/avalia-3d/bandeira-brasil.webp',
  en: '/assets/icons/avalia-3d/bandeira-estados-unidos.webp',
  es: '/assets/icons/avalia-3d/bandeira-espanha.webp',
  'pt-PT': '/flags/pt.svg',
  'zh-CN': '/assets/icons/avalia-3d/bandeira-china.webp',
};

describe('LocaleFlag', () => {
  it.each(LOCALES)('renders a decorative local flag for %s', (locale) => {
    render(<LocaleFlag locale={locale} />);
    const flag = screen.getByTestId(`locale-flag-${locale}`);
    expect(flag.getAttribute('aria-hidden')).toBe('true');
    expect(flag.style.backgroundImage).toContain(expected[locale]);
  });
});
