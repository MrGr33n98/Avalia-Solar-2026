import { render, screen } from '@testing-library/react';
import LocaleFlag from './LocaleFlag';
import { LOCALES } from '@/lib/i18n/navigation';

describe('LocaleFlag', () => {
  it.each(LOCALES)('renders a decorative local flag for %s', (locale) => {
    render(<LocaleFlag locale={locale} />);
    const flag = screen.getByTestId(`locale-flag-${locale}`);
    expect(flag.getAttribute('aria-hidden')).toBe('true');
    expect(flag.style.backgroundImage).toMatch(/\/flags\/(br|gb|es|pt|cn)\.svg/);
  });
});
