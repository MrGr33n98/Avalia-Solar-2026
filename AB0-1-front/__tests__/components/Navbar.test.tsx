import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Navbar from '@/components/Navbar';
import { useCategories } from '@/hooks/useCategories';
import { Category } from '@/lib/api';

// Mock the next/image component
jest.mock('next/image', () => ({
  __esModule: true,
  default: Object.assign(
    ({
      src,
      alt,
      width,
      height,
      ...props
    }: {
      src: string;
      alt: string;
      width?: number;
      height?: number;
    }) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} width={width} height={height} {...props} data-testid="mock-image" />
    ),
    { displayName: 'MockNextImage' }
  ),
}));

// Mock the next/link component
jest.mock('next/link', () => ({
  __esModule: true,
  default: Object.assign(
    ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
      <a href={href} onClick={(e) => e.preventDefault()} {...props}>
        {children}
      </a>
    ),
    { displayName: 'MockNextLink' }
  ),
}));

// Mock the SearchBar component
jest.mock('@/components/SearchBar', () => {
  return {
    __esModule: true,
    default: ({ fullWidth, onClose }: { fullWidth?: boolean; onClose?: () => void }) => (
      <div data-testid="search-bar">
        {fullWidth && <span>Full Width Search</span>}
        {onClose && <button onClick={onClose}>Close</button>}
      </div>
    ),
  };
});

const mockUsePathname = jest.fn(() => '/');

// Mock the useRouter hook from next/navigation
jest.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
  useRouter: () => ({
    push: jest.fn(),
    pathname: '/',
    query: {},
  }),
}));

// Mock the useCategories hook
jest.mock('@/hooks/useCategories', () => ({
  __esModule: true,
  useCategories: jest.fn(),
}));

// Mock CategoriesMegaMenu
jest.mock('@/components/categories/CategoriesMegaMenu', () => ({
  CategoriesMegaMenu: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="categories-mega-menu">Mega Menu</div> : null,
}));

// Mock ProductsMegaMenu
jest.mock('@/components/products/ProductsMegaMenu', () => ({
  ProductsMegaMenu: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="products-mega-menu">Produtos Menu</div> : null,
}));

const mockPreloadProductNavigation = jest.fn();
jest.mock('@/hooks/useProductNavigation', () => ({
  preloadProductNavigation: () => mockPreloadProductNavigation(),
}));

// Mock MobileCategoriesDrawer
jest.mock('@/components/navigation/MobileCategoriesDrawer', () => ({
  MobileCategoriesDrawer: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="mobile-categories-drawer">Mobile Drawer</div> : null,
}));

// Mock LocationSearch
jest.mock('@/components/LocationSearch', () =>
  Object.assign(
    (props: {
      className?: string;
      onLocationSelect?: (location: { state: string; city: string }) => void;
    }) => (
      <div data-testid="location-search" className={props.className}>
        <button onClick={() => props.onLocationSelect?.({ state: 'SP', city: 'São Paulo' })}>
          Select Location
        </button>
      </div>
    ),
    { displayName: 'MockLocationSearch' }
  )
);

// O ticker possui rastreamento próprio testado isoladamente: aqui validamos a integração visual.
jest.mock('@/components/CompanyRegistrationTicker', () => ({
  __esModule: true,
  default: () => <div data-testid="company-registration-ticker" />,
}));

// Mock NavbarSearch
jest.mock('@/components/NavbarSearch', () =>
  Object.assign(
    (props: { className?: string; placeholder?: string }) => (
      <div data-testid="navbar-search" className={props.className}>
        <input placeholder={props.placeholder} />
      </div>
    ),
    { displayName: 'MockNavbarSearch' }
  )
);

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    nav: Object.assign(
      ({ children, ...props }: { children: React.ReactNode }) => <nav {...props}>{children}</nav>,
      { displayName: 'MockMotionNav' }
    ),
    div: Object.assign(
      ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
      { displayName: 'MockMotionDiv' }
    ),
  },
  AnimatePresence: Object.assign(({ children }: { children: React.ReactNode }) => <>{children}</>, {
    displayName: 'MockAnimatePresence',
  }),
}));

// Mock useAuth
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

import { useAuth } from '@/contexts/AuthContext';

describe('Navbar', () => {
  const mockCategories: Category[] = [
    {
      id: 1,
      name: 'Painéis Solares',
      description: 'Painéis solares de alta eficiência',
      seo_url: 'painel-solar',
      featured: true,
      active: true,
    },
    {
      id: 2,
      name: 'Inversores',
      description: 'Inversores para sistemas solares',
      seo_url: 'inversor',
      featured: true,
      active: true,
    },
  ];

  beforeEach(() => {
    (useCategories as jest.Mock).mockReturnValue({
      categories: mockCategories,
      loading: false,
      error: null,
    });

    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      logout: jest.fn(),
    });
  });

  it('renders the logo and home link', () => {
    render(<Navbar />);

    const logo = screen.getByRole('img', { name: /Avalia Solar/ });
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('src', '/images/avalia-solar-logo-horizontal.svg');

    const homeLink = screen.getByRole('link', { name: 'Home Avalia Solar' });
    expect(homeLink).toBeInTheDocument();
    expect(homeLink).toHaveAttribute('href', '/');
  });

  it('renders navigation links and new components', () => {
    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'Empresas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Produtos/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Como funciona' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conteúdo' })).toBeInTheDocument();

    // Check for new components (ticker desabilitado temporariamente acima da navbar)
    expect(screen.queryByTestId('company-registration-ticker')).not.toBeInTheDocument();
    expect(screen.getByTestId('navbar-search')).toBeInTheDocument();
    expect(screen.getAllByTestId('location-search')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Categorias/i })).toBeInTheDocument();
  });

  it('abre o menu Produtos pelo gatilho e pré-carrega os metadados do catálogo', async () => {
    render(<Navbar />);

    const trigger = screen.getByTestId('navbar-products-trigger');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(mockPreloadProductNavigation).toHaveBeenCalled();
    expect(await screen.findByTestId('products-mega-menu')).toBeInTheDocument();

    fireEvent.click(trigger);
    await waitFor(() => expect(screen.queryByTestId('products-mega-menu')).not.toBeInTheDocument());
  });

  it('nunca mantém Categorias e Produtos abertos ao mesmo tempo', async () => {
    render(<Navbar />);

    const productsTrigger = screen.getByTestId('navbar-products-trigger');
    const categoriesTrigger = screen.getByRole('button', { name: /Categorias/i });

    fireEvent.click(productsTrigger);
    expect(await screen.findByTestId('products-mega-menu')).toBeInTheDocument();

    fireEvent.click(categoriesTrigger);
    expect(await screen.findByTestId('categories-mega-menu')).toBeInTheDocument();
    expect(productsTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('products-mega-menu')).not.toBeInTheDocument();

    fireEvent.click(productsTrigger);
    expect(await screen.findByTestId('products-mega-menu')).toBeInTheDocument();
    expect(categoriesTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('mantém navegação principal e menu da conta para usuário autenticado', () => {
    const { rerender } = render(<Navbar />);

    expect(screen.getByRole('button', { name: 'Abrir menu principal' })).toBeInTheDocument();

    (useAuth as jest.Mock).mockReturnValue({
      user: {
        id: 7,
        name: 'Pessoa Autenticada',
        email: 'pessoa@example.com',
        role: 'review',
        avatar_url: null,
        created_at: '2026-01-01T00:00:00Z',
      },
      loading: false,
      isAuthenticated: true,
      logout: jest.fn(),
    });
    rerender(<Navbar />);

    expect(screen.getByRole('button', { name: 'Abrir menu da conta' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir menu principal' })).toBeInTheDocument();
  });

  it('renders login and register buttons', () => {
    render(<Navbar />);

    expect(screen.getAllByRole('link', { name: 'Entrar' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: 'Para empresas' }).length).toBeGreaterThanOrEqual(1);
  });

  it('renders public chrome outside of /dashboard', () => {
    mockUsePathname.mockReturnValue('/');
    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'Empresas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home Avalia Solar' })).toBeInTheDocument();
  });

  it('does not render inside /dashboard routes', () => {
    mockUsePathname.mockReturnValue('/dashboard');
    const { container } = render(<Navbar />);

    expect(container.firstChild).toBeNull();
  });

  it('does not render inside nested /dashboard routes', () => {
    mockUsePathname.mockReturnValue('/dashboard/settings');
    const { container } = render(<Navbar />);

    expect(container.firstChild).toBeNull();
  });

  it.each([
    '/review-dashboard',
    '/review-dashboard/profile',
    '/review-dashboard/reviews',
    '/review-dashboard/favorites',
    '/review-dashboard/solutions',
    '/review-dashboard/achievements',
    '/review-dashboard/rewards',
    '/review-dashboard/notifications',
    '/review-dashboard/settings',
    '/review-dashboard/help',
  ])('renders global chrome inside %s', (pathname) => {
    mockUsePathname.mockReturnValue(pathname);
    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'Home Avalia Solar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Empresas' })).toBeInTheDocument();
  });

  it('mantém ticker empresarial desabilitado acima da navbar (reservado para AS Watch)', () => {
    mockUsePathname.mockReturnValue('/review-dashboard/proposals');
    const { rerender } = render(<Navbar />);
    expect(screen.queryByTestId('company-registration-ticker')).not.toBeInTheDocument();

    mockUsePathname.mockReturnValue('/');
    rerender(<Navbar />);
    expect(screen.queryByTestId('company-registration-ticker')).not.toBeInTheDocument();
  });

  it('keeps /f routes without global chrome', () => {
    mockUsePathname.mockReturnValue('/f/convite');
    const { container } = render(<Navbar />);

    expect(container.firstChild).toBeNull();
  });
});
