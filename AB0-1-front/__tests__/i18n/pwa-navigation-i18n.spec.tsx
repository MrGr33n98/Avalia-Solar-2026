import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MobileCategoriesDrawer } from '@/components/navigation/MobileCategoriesDrawer';
import { CategoriesMegaMenu } from '@/components/categories/CategoriesMegaMenu';
import { UserAvatarDropdown } from '@/components/navigation/UserAvatarDropdown';
import { HomeCompanyCard } from '@/components/home/HomeCompaniesRail';
import { CompanyDirectoryRow } from '@/components/companies/CompanyDirectoryRow';
import { publicNavigationText } from '@/lib/i18n/public-navigation-copy';
import { NAVIGATION_MESSAGES, type Locale } from '@/lib/i18n/navigation';

let mockLocaleState: { enabled: boolean; locale: Locale } = {
  enabled: true,
  locale: 'en',
};
let mockPathname = '/';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({
    fill: _fill,
    priority: _priority,
    unoptimized: _unoptimized,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement> & {
    fill?: boolean;
    priority?: boolean;
    unoptimized?: boolean;
  }) => React.createElement('img', props),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => mockPathname,
}));

jest.mock('@/components/i18n/LocaleProvider', () => ({
  useLocale: () => ({
    enabled: mockLocaleState.enabled,
    locale: mockLocaleState.locale,
    setLocale: jest.fn(),
    messages: NAVIGATION_MESSAGES[mockLocaleState.locale],
    availableLocales: [],
    registerPageLocales: () => () => undefined,
  }),
}));

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 7,
      name: 'Maria Silva',
      email: 'maria@example.com',
      role: 'user',
      created_at: '2026-03-15T12:00:00Z',
    },
    isAuthenticated: false,
    logout: jest.fn(),
    reviewerProfile: null,
  }),
}));

jest.mock('@/hooks/useComparison', () => ({
  useComparison: () => ({
    isInComparison: () => false,
    toggleComparison: jest.fn(),
    getCompanyPosition: () => null,
    canAddMore: true,
    count: 0,
    maxCompanies: 4,
  }),
}));

jest.mock('@/components/favorites/FavoriteButton', () => ({
  FavoriteButton: () => React.createElement('button', { type: 'button', 'aria-label': 'Favorite' }),
}));

jest.mock('@/components/companies/CompanyDirectoryConversionActions', () => ({
  CompanyDirectoryConversionActions: () => null,
}));

const mockCategories = [
  {
    id: 1,
    name: 'Energia Solar',
    slug: 'energia-solar',
    seo_url: 'energia-solar',
    parent_id: null,
    companies_count: 50,
    products_count: 10,
    children: [
      {
        id: 101,
        name: 'Baterias e Armazenamento de Energia',
        slug: 'baterias-e-armazenamento-de-energia',
        seo_url: 'baterias-e-armazenamento-de-energia',
        parent_id: 1,
        companies_count: 12,
        products_count: 5,
        children: [],
      },
    ],
  },
  {
    id: 2,
    name: 'Mobilidade Elétrica',
    slug: 'mobilidade-eletrica',
    seo_url: 'mobilidade-eletrica',
    parent_id: null,
    companies_count: 20,
    products_count: 4,
    children: [],
  },
];

jest.mock('@/hooks/useCategoriesTree', () => ({
  useCategoriesTree: () => ({
    categories: mockCategories,
    loading: false,
    error: null,
    filterCategories: () => mockCategories,
  }),
}));

describe('PWA navigation, mega menu, account menu, and company cards i18n', () => {
  beforeEach(() => {
    mockLocaleState = { enabled: true, locale: 'en' };
    mockPathname = '/';
  });

  it('renders MobileCategoriesDrawer natively in English without PT-BR labels', () => {
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    expect(
      screen.getByText('Sign in to save companies, compare proposals and follow reviews.')
    ).toBeInTheDocument();
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.getByText('Create account')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Companies')).toBeInTheDocument();
    expect(screen.getByText('Compare companies')).toBeInTheDocument();
    expect(screen.getByText('Categories')).toBeInTheDocument();
    expect(screen.getByText('Discover')).toBeInTheDocument();
    expect(screen.getByText('How it works')).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.getByText('For businesses')).toBeInTheDocument();
    expect(screen.getByText('Advertise on Avalia Solar')).toBeInTheDocument();
    expect(screen.getByText('Plans and benefits')).toBeInTheDocument();
    expect(screen.getByText('Help and support')).toBeInTheDocument();
    expect(screen.getByText('About Avalia Solar')).toBeInTheDocument();

    expect(screen.queryByText('Entrar na conta')).not.toBeInTheDocument();
    expect(screen.queryByText('Anunciar no Avalia Solar')).not.toBeInTheDocument();

    // Open categories view and drill into Solar Energy
    fireEvent.click(screen.getByTestId('mobile-drawer-categories'));
    expect(screen.getByPlaceholderText('Search categories')).toBeInTheDocument();
    expect(screen.getByText('Solar Energy')).toBeInTheDocument();
    expect(screen.getByText('Electric Mobility')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Solar Energy'));
    expect(screen.getByText('View all in Solar Energy')).toBeInTheDocument();
    expect(screen.getByText('Batteries & Energy Storage')).toBeInTheDocument();
  });

  it('renders MobileCategoriesDrawer in Spanish and Simplified Chinese', () => {
    mockLocaleState = { enabled: true, locale: 'es' };
    const { rerender } = render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByText('Iniciar sesión')).toBeInTheDocument();
    expect(screen.getByText('Anunciar en Avalia Solar')).toBeInTheDocument();
    expect(screen.getByText('Ayuda y soporte')).toBeInTheDocument();

    mockLocaleState = { enabled: true, locale: 'zh-CN' };
    rerender(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByText('登录账户')).toBeInTheDocument();
    expect(screen.getByText('在 Avalia Solar 投放广告')).toBeInTheDocument();
    expect(screen.getByText('帮助与支持')).toBeInTheDocument();
  });

  it('localizes CategoriesMegaMenu and CategorySearch in English', () => {
    render(<CategoriesMegaMenu isOpen={true} onClose={jest.fn()} />);

    expect(screen.getAllByText('Explore categories').length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText('Search category...')).toBeInTheDocument();
    expect(screen.getByText('Need help?')).toBeInTheDocument();
    expect(screen.getByText('Compare for free')).toBeInTheDocument();
    expect(screen.getByText('Trending now:')).toBeInTheDocument();
    expect(screen.getByText('Over 2 categories')).toBeInTheDocument();
    expect(screen.getAllByText('Solar Energy').length).toBeGreaterThan(0);
    expect(screen.getByText('Batteries & Energy Storage')).toBeInTheDocument();
    expect(screen.queryByText('Explorar categorias')).not.toBeInTheDocument();
  });

  it('localizes UserAvatarDropdown trigger aria-label in English', () => {
    render(<UserAvatarDropdown />);
    expect(screen.getByRole('button', { name: 'Open account menu' })).toBeInTheDocument();
  });

  it('localizes HomeCompanyCard and CompanyDirectoryRow rating fallback and coverage badges', () => {
    const company = {
      id: 42,
      name: 'Trends Solar',
      slug: 'trends-solar',
      state: 'SP',
      city: 'São Paulo',
      average_rating: 0,
      rating_count: 0,
      verified: true,
      sponsored: true,
    } as never;

    render(
      <>
        <HomeCompanyCard company={company} targetState="SC" />
        <CompanyDirectoryRow company={company} selectedState="SC" />
      </>
    );

    expect(screen.getAllByText('No reviews yet')).toHaveLength(2);
    expect(screen.getByText('Serves SC')).toBeInTheDocument();
    expect(screen.getByText('HQ in São Paulo, SP • Serves SC')).toBeInTheDocument();
    expect(screen.getByText('Sponsored')).toBeInTheDocument();
    expect(screen.queryByText('Sem avaliações')).not.toBeInTheDocument();
  });

  it('translates parameterized navigation strings across all supported locales', () => {
    expect(publicNavigationText('en', 'Todo {state}', { state: 'SC' })).toBe('All of SC');
    expect(publicNavigationText('es', 'Cidades de {state}', { state: 'SC' })).toBe('Ciudades de SC');
    expect(publicNavigationText('pt-PT', 'Configurações')).toBe('Definições');
    expect(publicNavigationText('zh-CN', 'Buscar em {category}', { category: '太阳能' })).toBe('在 太阳能 中搜索');
    expect(publicNavigationText('pt-BR', 'Entrar na conta')).toBe('Entrar na conta');
  });
});
