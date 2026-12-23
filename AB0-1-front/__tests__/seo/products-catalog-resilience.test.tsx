import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProductsPageClient from '@/app/products/ProductsPageClient';
import ProductsError from '@/app/products/error';
import { ProductGridErrorBoundary } from '@/components/products/ProductGridErrorBoundary';
import { productsApiSafe } from '@/lib/api-client';
import { track } from '@/lib/analytics/lazy';
import type { Product } from '@/lib/api';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => '/products',
}));

jest.mock('@/lib/api-client', () => ({
  productsApiSafe: {
    getAllPaginated: jest.fn(),
    getFilters: jest.fn(),
  },
}));

jest.mock('@/lib/analytics/lazy', () => ({
  track: jest.fn(),
}));

jest.mock('@/hooks/usePageTracking', () => ({
  usePageTracking: jest.fn(),
}));

jest.mock('@/lib/analytics/first-data-visible', () => ({
  useFirstDataVisible: jest.fn(),
}));

jest.mock('@/components/banners/BannerSlot', () => ({
  BannerSlot: () => null,
}));

jest.mock('@sentry/nextjs', () => ({
  captureException: jest.fn(),
}));

jest.mock('@/components/ProductCard', () => ({
  __esModule: true,
  default: ({ product }: { product: Product }) => (
    <article data-testid="product-card">
      <a href={`/products/${product.id}`}>{product.name}</a>
    </article>
  ),
}));

const mockApi = productsApiSafe as jest.Mocked<typeof productsApiSafe>;
const mockTrack = track as jest.Mock;

const sampleProduct: Product = {
  id: 42,
  name: 'Módulo Fotovoltaico 585W N-Type',
  description: 'Alta eficiência',
  price: 890,
  sku: 'MOD-585',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  company: { id: 1, name: 'Fabricante Solar' },
  category: { id: 10, name: 'Painéis Solares' },
};

describe('Products Catalog SEO & Failure Resilience (RCA-01, RCA-05, GAP-01..GAP-11)', () => {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    errorSpy.mockRestore();
  });

  it('GAP-01/02/08/09/11: preserva H1, navegação e links internos durante erro na API, oculta erro técnico, permite retry in-place e não contamina telemetria de sucesso', async () => {
    mockApi.getAllPaginated
      .mockRejectedValueOnce(new Error('[502] Upstream gateway exploded'))
      .mockResolvedValueOnce({
        data: [sampleProduct],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });
    mockApi.getFilters.mockResolvedValue({
      filters: [],
      categories: [{ id: 10, name: 'Painéis Solares', seo_url: 'paineis-solares', products_count: 1 }],
      companies: [],
      brands: [],
      price_range: { min: 0, max: 1000 },
    });

    render(
      <ProductsPageClient
        initialData={null}
        initialSearchParamsKey=""
        initialSsrStatus="unavailable"
        initialSsrErrorKind="http_5xx"
      />
    );

    await waitFor(() => expect(screen.getByTestId('products-catalog-error')).toBeInTheDocument());

    // GAP-01 & GAP-02: H1 semântico permanece no topo da página
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('Descubra equipamentos solares');

    // GAP-08: Mensagem técnica bruta NUNCA é exibida ao visitante
    expect(screen.queryByText(/Upstream gateway exploded/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[502\]/)).not.toBeInTheDocument();

    // Links internos de descoberta continuam presentes
    expect(screen.getByRole('link', { name: /Explorar categorias/i })).toHaveAttribute('href', '/categories');
    expect(screen.getByRole('link', { name: /Ver empresas/i })).toHaveAttribute('href', '/companies');

    // GAP-11: telemetria de sucesso NÃO dispara durante falha; telemetria de erro dispara
    expect(mockTrack).not.toHaveBeenCalledWith('search_results_loaded', expect.anything());
    expect(mockTrack).toHaveBeenCalledWith(
      'product_catalog_api_error',
      expect.objectContaining({
        surface: 'products_catalog',
        ssr_status: 'unavailable',
        has_stale_fallback: false,
      })
    );

    // GAP-09: retry in-place recupera os produtos sem recarregar a página
    const retryButton = screen.getByRole('button', { name: /Tentar Novamente/i });
    fireEvent.click(retryButton);

    await waitFor(() => expect(screen.getByText('Módulo Fotovoltaico 585W N-Type')).toBeInTheDocument());
    expect(screen.queryByTestId('products-catalog-error')).not.toBeInTheDocument();
    expect(mockTrack).toHaveBeenCalledWith(
      'search_results_loaded',
      expect.objectContaining({ results_count: 1 })
    );
  });

  it('GAP-04: exibe listagem de produtos mesmo quando apenas os filtros falham e oferece retry independente', async () => {
    mockApi.getAllPaginated.mockResolvedValue({
      data: [sampleProduct],
      meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
    });
    mockApi.getFilters
      .mockRejectedValueOnce(new Error('Filters service down'))
      .mockResolvedValueOnce({
        filters: [],
        categories: [{ id: 10, name: 'Painéis Solares', products_count: 1 }],
        companies: [],
        brands: [],
        price_range: { min: 0, max: 1000 },
      });

    render(<ProductsPageClient initialData={null} initialSearchParamsKey="" />);

    await waitFor(() => expect(screen.getByText('Módulo Fotovoltaico 585W N-Type')).toBeInTheDocument());
    expect(screen.getByTestId('products-filters-error-desktop')).toBeInTheDocument();
    expect(screen.queryByTestId('products-catalog-error')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Recarregar filtros/i }));
    await waitFor(() =>
      expect(screen.queryByTestId('products-filters-error-desktop')).not.toBeInTheDocument()
    );
  });

  it('GAP-07: mantém cards visíveis com aviso não-destrutivo quando SSR fornece fallback de último catálogo válido', async () => {
    mockApi.getAllPaginated.mockRejectedValue(new Error('Network down'));
    mockApi.getFilters.mockResolvedValue({ filters: [], categories: [] });

    render(
      <ProductsPageClient
        initialData={{
          data: [sampleProduct],
          meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
          filters: { filters: [], categories: [], companies: [], brands: [], price_range: { min: 0, max: 1000 } },
          source: 'stale_cache',
          staleSince: '2026-12-22T20:00:00.000Z',
        }}
        initialSearchParamsKey=""
        initialSsrStatus="stale_fallback"
        initialSsrErrorKind="timeout"
      />
    );

    await waitFor(() =>
      expect(screen.getByTestId('products-stale-fallback-notice')).toBeInTheDocument()
    );
    expect(screen.getByText('Módulo Fotovoltaico 585W N-Type')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Descubra equipamentos solares');
  });

  it('ProductGridErrorBoundary isola erro de renderização do grid sem substituir o H1 da página', () => {
    const Boom = () => {
      throw new Error('Card render crash');
    };
    const onRetry = jest.fn();

    render(
      <div>
        <h1>Descubra equipamentos solares</h1>
        <ProductGridErrorBoundary
          title="Falha na grade"
          description="Tente novamente"
          retryLabel="Recarregar grade"
          companiesLabel="Ver empresas"
          onRetry={onRetry}
        >
          <Boom />
        </ProductGridErrorBoundary>
      </div>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Descubra equipamentos solares');
    expect(screen.getByTestId('products-grid-error-boundary')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Falha na grade');

    fireEvent.click(screen.getByRole('button', { name: /Recarregar grade/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('RCA-05: app/products/error.tsx preserva H1 institucional do catálogo em vez de "Erro ao Carregar Produtos"', () => {
    const reset = jest.fn();
    render(<ProductsError error={new Error('Unexpected crash')} reset={reset} />);

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('Equipamentos e Produtos Solares');
    expect(h1).not.toHaveTextContent(/Erro ao Carregar Produtos/i);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Catálogo temporariamente indisponível'
    );
    expect(screen.queryByText(/Unexpected crash/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

