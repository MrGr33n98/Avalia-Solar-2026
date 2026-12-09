import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { useCatalogUi } from '@/components/i18n/useCatalogUi';
import { catalogUi } from '@/lib/i18n/catalog-ui';
import { track } from '@/lib/analytics/lazy';
import { useProductNavigation } from '@/hooks/useProductNavigation';
import { ProductsMegaMenu } from './ProductsMegaMenu';

jest.mock('@/components/i18n/useCatalogUi');
jest.mock('@/lib/analytics/lazy', () => ({ track: jest.fn() }));
jest.mock('@/hooks/useProductNavigation', () => ({ useProductNavigation: jest.fn() }));
jest.mock('next/navigation', () => ({ usePathname: () => '/' }));
jest.mock('@/components/categories/CategoryIcon', () => ({
  CategoryIcon: ({ slug }: { slug?: string | null }) => (
    <span data-testid={`category-icon-${slug}`} />
  ),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    children,
    href,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </a>
  ),
}));
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({
    alt = '',
    unoptimized: _unoptimized,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} {...props} />
  ),
}));

const navigation = (overrides: Partial<ReturnType<typeof useProductNavigation>> = {}) => ({
  data: {
    categories: [
      { id: 41, name: 'Painéis Solares', slug: 'paineis-solares', products_count: 12 },
      { id: 17, name: 'Inversores', slug: 'inversores', products_count: 1 },
      { id: 90, name: 'Monitoramento', slug: 'monitoramento', products_count: 3 },
      { id: 91, name: 'Categoria Vazia', slug: 'vazia', products_count: 0 },
    ],
    brands: [
      {
        id: 7,
        name: 'Parceira',
        slug: 'parceira',
        logoUrl: null,
        initials: 'PA',
        featured: true,
        partnerTier: 'founding_partner' as const,
        productsCount: 4,
      },
      {
        id: 8,
        name: 'Comum',
        slug: 'comum',
        logoUrl: null,
        initials: 'CO',
        featured: false,
        partnerTier: null,
        productsCount: 9,
      },
    ],
  },
  status: 'ready' as const,
  retry: jest.fn(),
  ...overrides,
});

const renderMenu = (props: Partial<React.ComponentProps<typeof ProductsMegaMenu>> = {}) => {
  const onClose = jest.fn();
  const onNavigate = jest.fn();
  render(
    <ProductsMegaMenu
      id="products-mega-menu"
      isOpen
      onClose={onClose}
      onNavigate={onNavigate}
      {...props}
    />
  );
  return { onClose, onNavigate };
};

describe('ProductsMegaMenu', () => {
  beforeEach(() => {
    jest.mocked(useCatalogUi).mockReturnValue(catalogUi('pt-BR', true));
    jest.mocked(useProductNavigation).mockReturnValue(navigation());
    jest.mocked(track).mockClear();
  });

  it('lista categorias com IDs reais: registro visual primeiro, sem categorias vazias', () => {
    renderMenu();

    const links = screen.getByTestId('products-mega-menu-categories').querySelectorAll('a');
    expect(Array.from(links).map((link) => link.getAttribute('href'))).toEqual([
      '/products?category_id=41',
      '/products?category_id=17',
      '/products?category_id=90',
    ]);
    expect(screen.getByRole('link', { name: /Painéis solares\s*12 produtos/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Inversores\s*1 produto$/ })).toBeInTheDocument();
    expect(screen.getByTestId('category-icon-monitoramento')).toBeInTheDocument();
    expect(screen.queryByText('Categoria Vazia')).not.toBeInTheDocument();
  });

  it('mostra marcas com produtos e o selo apenas para parceiro fundador', () => {
    renderMenu();

    const brandLinks = screen.getByTestId('products-mega-menu-brands').querySelectorAll('a');
    expect(Array.from(brandLinks).map((link) => link.getAttribute('href'))).toEqual([
      '/products?brand_id=7',
      '/products?brand_id=8',
    ]);
    expect(screen.getAllByText('Parceiro fundador')).toHaveLength(1);
  });

  it('oculta a coluna de marcas quando não há marcas com produtos', () => {
    jest
      .mocked(useProductNavigation)
      .mockReturnValue(
        navigation({ data: { categories: navigation().data!.categories, brands: [] } })
      );
    renderMenu();

    expect(screen.queryByTestId('products-mega-menu-brands')).not.toBeInTheDocument();
  });

  it('mantém o catálogo geral acessível em loading e erro', () => {
    jest
      .mocked(useProductNavigation)
      .mockReturnValue(navigation({ data: null, status: 'loading' }));
    const { unmount } = render(
      <ProductsMegaMenu id="m" isOpen onClose={jest.fn()} onNavigate={jest.fn()} />
    );
    expect(screen.getByTestId('products-mega-menu-loading')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver todos os produtos/ })).toHaveAttribute(
      'href',
      '/products'
    );
    unmount();

    const retry = jest.fn();
    jest
      .mocked(useProductNavigation)
      .mockReturnValue(navigation({ data: null, status: 'error', retry }));
    renderMenu();
    expect(screen.getByText('Não foi possível carregar as categorias agora.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(retry).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Ver todos os produtos/ })).toHaveAttribute(
      'href',
      '/products'
    );
  });

  it('rastreia impressão uma vez por abertura e cliques com payload canônico', () => {
    const { onNavigate } = renderMenu();

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('product_menu_viewed', {
      source: 'desktop_navbar',
      surface: 'webapp',
      locale: 'pt-BR',
      menu_version: 'v1',
    });

    fireEvent.click(screen.getByRole('link', { name: /Painéis solares/ }));
    expect(track).toHaveBeenLastCalledWith(
      'product_category_clicked',
      expect.objectContaining({
        category_id: 41,
        category_slug: 'paineis-solares',
        source: 'desktop_navbar',
      })
    );

    fireEvent.click(screen.getByRole('link', { name: /Parceira/ }));
    expect(track).toHaveBeenLastCalledWith(
      'product_brand_clicked',
      expect.objectContaining({
        brand_id: 7,
        brand_slug: 'parceira',
        partner_tier: 'founding_partner',
      })
    );

    fireEvent.click(screen.getByRole('link', { name: /Ver todos os produtos/ }));
    expect(track).toHaveBeenLastCalledWith(
      'product_catalog_clicked',
      expect.objectContaining({
        source: 'desktop_navbar',
      })
    );
    expect(onNavigate).toHaveBeenCalledTimes(3);
  });

  it('fecha com Escape e não renderiza quando fechado', () => {
    const { onClose } = renderMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('não renderiza nada fechado', () => {
    const { container } = render(
      <ProductsMegaMenu id="m" isOpen={false} onClose={jest.fn()} onNavigate={jest.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
    expect(track).not.toHaveBeenCalled();
  });
});
