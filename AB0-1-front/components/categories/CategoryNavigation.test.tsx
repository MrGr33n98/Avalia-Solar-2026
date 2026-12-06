import { render, screen } from '@testing-library/react';
import CategoryNavigation, { type CategoryNavigationItem } from './CategoryNavigation';

const items: CategoryNavigationItem[] = [
  { id: 'companies', label: 'Empresas', href: '/categories/energia-solar' },
  { id: 'about', label: 'Sobre a categoria', href: '/categories/energia-solar#editorial-category-guide' },
  { id: 'faq', label: 'Dúvidas frequentes', href: '/categories/energia-solar#category-faq-section' },
  { id: 'project', label: 'Empresas para seu projeto', href: '/categories/energia-solar/matching' },
];

describe('CategoryNavigation mobile density', () => {
  it('highlights only the current category link without removing available destinations', () => {
    render(<CategoryNavigation items={items} activeHref={items[0].href} />);
    const companies = screen.getByRole('link', { name: 'Empresas' });
    expect(companies).toHaveAttribute('aria-current', 'page');
    expect(companies).toHaveClass('h-11', 'min-h-11', 'min-w-11');
    expect(companies.querySelector('[data-testid="category-navigation-surface"]')).toHaveClass('h-9', 'bg-blue-900');
    for (const item of items.slice(1)) {
      const link = screen.getByRole('link', { name: item.label });
      expect(link).toHaveAttribute('href', item.href);
      expect(link).not.toHaveAttribute('aria-current');
    }
  });

  it('does not highlight a link by default on other category surfaces', () => {
    render(<CategoryNavigation items={items} />);
    expect(screen.getByRole('link', { name: 'Empresas' })).not.toHaveAttribute('aria-current');
  });

  it('does not introduce a FAQ link when it is not available', () => {
    render(<CategoryNavigation items={items.filter(item => !item.href.includes('faq'))} activeHref={items[0].href} />);
    expect(screen.queryByRole('link', { name: 'Dúvidas frequentes' })).not.toBeInTheDocument();
  });
});
