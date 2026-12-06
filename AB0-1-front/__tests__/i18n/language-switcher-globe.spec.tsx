import { fireEvent, render, screen } from '@testing-library/react';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { NAVIGATION_MESSAGES, type Locale } from '@/lib/i18n/navigation';

let mockEnabled = true;
const mockSetLocale = jest.fn();
const mockLocale: Locale = 'pt-BR';

jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

jest.mock('@/components/i18n/LocaleProvider', () => ({
  useLocale: () => ({
    enabled: mockEnabled,
    locale: mockLocale,
    setLocale: mockSetLocale,
    messages: NAVIGATION_MESSAGES[mockLocale],
    availableLocales: [],
  }),
}));

describe('LanguageSwitcher globe microinteraction', () => {
  beforeEach(() => {
    mockEnabled = true;
    mockSetLocale.mockClear();
  });

  it.each([true, false])('keeps a decorative fixed-size globe (compact=%s)', (compact) => {
    render(<LanguageSwitcher compact={compact} />);
    const trigger = screen.getByRole('button', { name: /idioma/i });
    const globe = screen.getByTestId('language-globe');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(globe).toHaveAttribute('aria-hidden', 'true');
    expect(globe).toHaveAttribute('focusable', 'false');
    expect(globe).toHaveClass('h-4', 'w-4', 'shrink-0');
    expect(globe.querySelector('circle')).toHaveAttribute('r', '10');
  });

  it('opens the menu immediately using its existing keyboard interaction', () => {
    render(<LanguageSwitcher compact />);
    const trigger = screen.getByTestId('language-switcher');
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(trigger).toHaveAttribute('data-state', 'open');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(5);
    expect(screen.getByTestId('language-option-pt-BR')).toHaveAttribute('aria-checked', 'true');
    expect(mockSetLocale).not.toHaveBeenCalled();
  });

  it('does not render the icon when internationalization is disabled', () => {
    mockEnabled = false;
    render(<LanguageSwitcher />);
    expect(screen.queryByTestId('language-switcher')).not.toBeInTheDocument();
    expect(screen.queryByTestId('language-globe')).not.toBeInTheDocument();
  });
});
