import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Company } from '@/lib/api';
import CompanyDetailClient from '@/app/companies/[id]/CompanyDetailClient';
import { productsApiSafe } from '@/lib/api-client';
import { trackDashboardViewed } from '@/lib/analytics/consolidated';
import { track } from '@/lib/analytics/lazy';

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false }),
}));

jest.mock('@/hooks/useLocalizedContent', () => ({
  useLocalizedContent: () => null,
}));

jest.mock('@/hooks/usePageTracking', () => ({
  usePageTracking: () => {},
}));

jest.mock('@/lib/analytics/consolidated', () => ({
  trackCompanyProfileViewed: jest.fn(),
  trackDashboardViewed: jest.fn(),
}));

jest.mock('@/lib/analytics/lazy', () => ({
  track: jest.fn(),
}));

jest.mock('@/lib/analytics/hooks/useIntentTracking', () => ({
  useScrollPause: jest.fn(),
  sendIntentSignal: jest.fn(),
}));

jest.mock('@/lib/api-client', () => ({
  productsApiSafe: {
    getByCompanyPaginated: jest.fn(),
  },
  reviewsApiSafe: {
    getAll: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('@/app/companies/[id]/components/CompanyProfileShell', () => ({
  __esModule: true,
  default: ({
    companyStats,
    products,
    productsError,
    onRetryProducts,
    productsPage,
    productsTotalPages,
    onProductsPageChange,
    onTabChange,
  }: {
    companyStats: { productCount: number };
    products: Array<{ id: number; name: string }>;
    productsError: boolean;
    onRetryProducts: () => void;
    productsPage: number;
    productsTotalPages: number;
    onProductsPageChange: (page: number) => void;
    onTabChange: (tab: string) => void;
  }) => (
    <div>
      <span data-testid="product-count">{companyStats.productCount}</span>
      <span data-testid="products-error">{String(productsError)}</span>
      <span data-testid="products-page">{`${productsPage}/${productsTotalPages}`}</span>
      <span data-testid="product-names">{products.map((p) => p.name).join(',')}</span>
      <button type="button" onClick={onRetryProducts}>
        Tentar novamente
      </button>
      <button type="button" onClick={() => onProductsPageChange(2)}>
        Próxima
      </button>
      <button type="button" onClick={() => onTabChange('products')}>
        Ir para produtos
      </button>
    </div>
  ),
}));

const mockCompany = {
  id: 5451,
  name: 'ZK Inverter',
  slug: 'zk-inverter',
  status: 'active',
  segment: 'manufacturer',
  verified: true,
} as unknown as Company;

describe('CompanyDetailClient — G09 erro vs vazio, G10 paginação e G11 telemetria', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sinaliza erro de API de produtos sem simular vazio e permite retry (G09)', async () => {
    const user = userEvent.setup();
    (productsApiSafe.getByCompanyPaginated as jest.Mock)
      .mockRejectedValueOnce(new Error('503 Upstream'))
      .mockResolvedValueOnce({
        data: [{ id: 1, name: 'Inversor FD600' }],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });

    render(<CompanyDetailClient company={mockCompany} initialReviews={[]} initialReviewsLoaded />);

    await waitFor(() => {
      expect(screen.getByTestId('products-error')).toHaveTextContent('true');
    });

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    await waitFor(() => {
      expect(screen.getByTestId('products-error')).toHaveTextContent('false');
      expect(screen.getByTestId('product-names')).toHaveTextContent('Inversor FD600');
    });
  });

  it('pagina produtos acima de 12 itens sem perder contagem total (G10) e não dispara trackDashboardViewed em aba pública (G11)', async () => {
    const user = userEvent.setup();
    (productsApiSafe.getByCompanyPaginated as jest.Mock)
      .mockResolvedValueOnce({
        data: [{ id: 1, name: 'Item 1' }],
        meta: { total: 15, page: 1, per_page: 12, total_pages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ id: 13, name: 'Item 13' }],
        meta: { total: 15, page: 2, per_page: 12, total_pages: 2 },
      });

    render(<CompanyDetailClient company={mockCompany} initialReviews={[]} initialReviewsLoaded />);

    await waitFor(() => {
      expect(screen.getByTestId('product-count')).toHaveTextContent('15');
      expect(screen.getByTestId('products-page')).toHaveTextContent('1/2');
    });

    await user.click(screen.getByRole('button', { name: 'Ir para produtos' }));
    expect(trackDashboardViewed).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith(
      'company_tab_change',
      expect.objectContaining({ company_id: 5451, tab_id: 'products' })
    );

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await waitFor(() => {
      expect(productsApiSafe.getByCompanyPaginated).toHaveBeenLastCalledWith(
        5451,
        expect.objectContaining({ page: 2, perPage: 12 })
      );
      expect(screen.getByTestId('product-names')).toHaveTextContent('Item 13');
    });
  });
});
