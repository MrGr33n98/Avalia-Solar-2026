import { render, screen, within } from '@testing-library/react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { CATEGORY_NAVIGATION_COPY } from '@/lib/i18n/category-navigation-copy';
import { LOCALES } from '@/lib/i18n/navigation';
import CategoryNavigation, { type CategoryNavigationItem } from './CategoryNavigation';

jest.mock('@/components/i18n/LocaleProvider', () => ({ useLocale: jest.fn() }));
const mockLocale = jest.mocked(useLocale);

const items: CategoryNavigationItem[] = [
  { id: 'companies', label: 'Empresas', href: '/categories/a' },
  { id: 'about', label: 'Sobre a categoria', href: '/categories/a#editorial-category-guide' },
  { id: 'solutions', label: 'Tipos de soluções', href: '/categories/a/solutions' },
  { id: 'compare', label: 'Comparar soluções', href: '/categories/a/compare' },
  { id: 'faq', label: 'Dúvidas frequentes', href: '/categories/a#category-faq-section' },
  { id: 'project', label: 'Empresas para seu projeto', href: '/categories/a/matching' },
];

describe('CategoryNavigation compact mobile', () => {
  beforeEach(() => {
    mockLocale.mockReturnValue({ enabled: false, locale: 'pt-BR' } as ReturnType<typeof useLocale>);
  });

  it('keeps every destination with intrinsic widths and independent touch targets', () => {
    render(<CategoryNavigation items={items} activeHref={items[0].href} />);
    const navigation = screen.getByRole('navigation', { name: 'Navegação da categoria' });
    expect(navigation).toHaveClass('overflow-x-auto', 'gap-1.5', 'px-4');
    expect(navigation).not.toHaveClass('snap-mandatory');
    const links = within(navigation).getAllByRole('link');
    expect(links).toHaveLength(items.length);

    for (const [index, item] of items.entries()) {
      const link = links[index];
      expect(link).toHaveAttribute('aria-label', item.label);
      expect(link).toHaveAttribute('href', item.href);
      expect(link).toHaveClass('w-auto', 'basis-auto', 'h-11', 'min-h-11', 'min-w-11', 'shrink-0');
      expect(link.className).not.toContain('33.333%');
      const surface = within(link).getByTestId('category-navigation-surface');
      expect(surface).toHaveClass('h-9', 'px-3', 'rounded-lg');
      if (index === 0) {
        expect(surface).toHaveClass('bg-blue-900', 'text-white');
      } else {
        expect(surface).not.toHaveClass('bg-blue-900');
      }
    }
    expect(within(links[1]).getByText('Sobre')).toHaveClass('md:hidden');
    expect(within(links[4]).getByText('FAQ')).toHaveClass('md:hidden');
  });

  it.each(LOCALES)('localizes accessible and compact labels for %s without changing destinations', (locale) => {
    mockLocale.mockReturnValue({ enabled: true, locale } as ReturnType<typeof useLocale>);
    render(<CategoryNavigation items={items} />);
    const copy = CATEGORY_NAVIGATION_COPY[locale];
    const nav = screen.getByRole('navigation', { name: copy.navigation });
    for (const item of items) {
      const [shortLabel, fullLabel] = copy.labels[item.id];
      const link = within(nav).getByRole('link', { name: fullLabel });
      expect(link).toHaveAttribute('href', item.href);
      expect(within(link).getAllByText(shortLabel).some(el => el.classList.contains('md:hidden'))).toBe(true);
    }
  });

  it('preserves Portuguese when the locale preview is disabled', () => {
    mockLocale.mockReturnValue({ enabled: false, locale: 'en' } as ReturnType<typeof useLocale>);
    render(<CategoryNavigation items={items} />);
    expect(screen.getByRole('link', { name: 'Empresas' })).toBeInTheDocument();
  });
});
