import { createElement, type ImgHTMLAttributes } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MobileCategoriesDrawer } from './MobileCategoriesDrawer';
import { reviewerNavItems } from '@/components/review-dashboard/reviewerNavigation';

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({
    fill: _fill,
    priority: _priority,
    unoptimized: _unoptimized,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & {
    fill?: boolean;
    priority?: boolean;
    unoptimized?: boolean;
  }) => createElement('img', props),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
  usePathname: () => '/',
}));

let mockUser: { name: string; role: string } | null = null;
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    isAuthenticated: !!mockUser,
    logout: jest.fn(),
  }),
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
    children: [
      {
        id: 201,
        name: 'Carregadores Residenciais / Wallbox',
        slug: 'carregadores-residenciais-wallbox',
        seo_url: 'carregadores-residenciais-wallbox',
        parent_id: 2,
        companies_count: 8,
        products_count: 2,
        children: [],
      },
    ],
  },
];

jest.mock('@/hooks/useCategoriesTree', () => ({
  useCategoriesTree: () => ({
    categories: mockCategories,
    loading: false,
    error: null,
  }),
}));

describe('MobileCategoriesDrawer Component', () => {
  beforeEach(() => { mockUser = null; });
  it('exibe Favoritos no menu do avaliador sem duplicar Chat', () => {
    mockUser = { name: 'Avaliador Teste', role: 'review' };
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('href', '/favorites');
    expect(screen.getByTestId('mobile-main-menu').querySelector('a[href="/chat"]')).toBeNull();
  });

  it('consolida os destinos no drawer lateral expansível sem repetir Início e Chat', () => {
    mockUser = { name: 'Avaliador Teste', role: 'review' };
    render(<MobileCategoriesDrawer reviewerMore isOpen={true} onClose={jest.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    expect(screen.getByTestId('reviewer-menu-group-account')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Minhas avaliações' })).toHaveAttribute('href', '/review-dashboard/reviews');
    expect(screen.getByRole('link', { name: 'Detalhes do perfil' })).toHaveAttribute('href', '/review-dashboard/profile');
    expect(screen.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('href', '/review-dashboard/favorites');
    expect(screen.getByRole('link', { name: 'Produtos que uso' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Conquistas' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Empresas' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reviewer-menu-group-explore'));
    expect(screen.getByTestId('reviewer-menu-group-account')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: 'Empresas' })).toHaveAttribute('href', '/companies');
    expect(screen.getByRole('link', { name: 'Produtos', exact: true })).toHaveAttribute('href', '/products');
    fireEvent.click(screen.getByTestId('reviewer-menu-group-business'));
    expect(screen.getByTestId('mobile-drawer-advertise')).toBeVisible();
    expect(screen.getByTestId('mobile-drawer-advertise')).toHaveAttribute('href', '/pricing');
    expect(screen.getByTestId('mobile-drawer-logout')).toBeVisible();
    expect(screen.queryByTestId('mobile-drawer-user')).not.toBeInTheDocument();
    for (const label of ['Visão geral', 'Início', 'Chat']) {
      expect(screen.queryByRole('link', { name: label, exact: true })).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByTestId('reviewer-menu-group-explore'));
    fireEvent.click(screen.getByTestId('mobile-drawer-categories'));
    expect(screen.getByText('Energia Solar')).toBeInTheDocument();
  });

  it('oculta Chat no menu lateral autenticado sem remover a rota do registry', () => {
    mockUser = { name: 'Avaliador Teste', role: 'review' };
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    expect(screen.getByRole('link', { name: 'Minhas avaliações' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Produtos que uso' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Chat' })).not.toBeInTheDocument();
    expect(screen.getByTestId('mobile-main-menu').querySelector('a[href="/chat"]')).toBeNull();
    expect(reviewerNavItems.find(item => item.id === 'chat')?.href).toBe('/chat');
  });
  it('exibe acesso direto ao catálogo de produtos no menu lateral', () => {
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    expect(screen.getByRole('link', { name: 'Empresas' })).toHaveAttribute('href', '/companies');
    expect(screen.getByRole('link', { name: 'Produtos' })).toHaveAttribute('href', '/products');
  });

  it('não repete os destinos da barra inferior e unifica anúncio e planos', () => {
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    expect(screen.queryByRole('link', { name: 'Início' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Comparar empresas' })).not.toBeInTheDocument();
    expect(screen.getByTestId('mobile-drawer-advertise')).toHaveAttribute('href', '/pricing');
    expect(screen.getByText('Anunciar e planos')).toBeInTheDocument();
    expect(screen.getByText('Ajuda e sobre')).toBeInTheDocument();
  });

  it('renderiza categorias no drawer com os novos ícones 3D', () => {
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    // Clica no botão para abrir a visualização de categorias
    const catNavBtn = screen.getByText('Categorias');
    fireEvent.click(catNavBtn);

    const images = screen.getAllByRole('img', { hidden: true });
    const srcs = images.map((img) => img.getAttribute('src'));

    // Energia Solar é A11 no pacote 3D -> carrega WebP 256
    expect(srcs).toContain(
      '/3d-refined/A11_energia-solar-256.webp'
    );
    // Mobilidade Elétrica raiz agora mapeia para D06 3D -> carrega WebP 256
    expect(srcs).toContain(
      '/3d-refined/D06_veiculos-eletricos-256.webp'
    );
  });

  it('renderiza subcategorias com os novos ícones 3D sem precedência de iconUrl legado', () => {
    render(<MobileCategoriesDrawer isOpen={true} onClose={jest.fn()} />);

    // Abre categorias
    fireEvent.click(screen.getByText('Categorias'));

    // Clica na categoria Energia Solar para ver as subcategorias
    fireEvent.click(screen.getByText('Energia Solar'));

    const images = screen.getAllByRole('img', { hidden: true });
    const srcs = images.map((img) => img.getAttribute('src'));

    // Baterias e Armazenamento de Energia é A01 no pacote 3D -> carrega WebP 256
    expect(srcs).toContain(
      '/3d-refined/A01_baterias-e-armazenamento-de-energia-256.webp'
    );
  });
});
