import { act, renderHook, waitFor } from '@testing-library/react';
import { useProducts } from '@/hooks/useProducts';
import * as apiClient from '@/lib/api-client';
import type { Product } from '@/lib/api';

jest.mock('@/lib/api-client', () => ({
  productsApiSafe: {
    getAllPaginated: jest.fn(),
    getFilters: jest.fn(),
  },
}));

const mockApi = apiClient.productsApiSafe as jest.Mocked<typeof apiClient.productsApiSafe>;

const makeProduct = (id: number, name = `Painel ${id}W`): Product => ({
  id,
  name,
  description: 'Equipamento solar',
  price: 1500,
  sku: `SKU-${id}`,
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  company: { id: 1, name: 'SolarTech' },
  category: { id: 2, name: 'Painéis Solares' },
});

describe('useProducts resilience (RCA-02, GAP-04, GAP-07, GAP-09)', () => {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    errorSpy.mockRestore();
  });

  it('GAP-04: mantém a listagem funcionando quando products/filters falha e permite retry independente dos filtros', async () => {
    mockApi.getAllPaginated.mockResolvedValue({
      data: [makeProduct(1), makeProduct(2)],
      meta: { total: 2, page: 1, per_page: 12, total_pages: 1 },
    });
    mockApi.getFilters.mockRejectedValueOnce(new Error('Filters timeout'));

    const { result } = renderHook(() => useProducts());

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.products).toHaveLength(2);
    expect(result.current.filtersError).toBe('Filters timeout');

    // Retry independente apenas dos filtros (não chama getAllPaginated novamente)
    mockApi.getFilters.mockResolvedValueOnce({
      filters: [{ key: 'power', label: 'Potência', type: 'decimal' }],
      categories: [{ id: 2, name: 'Painéis Solares', products_count: 2 }],
      companies: [],
      brands: [],
      price_range: { min: 1000, max: 2000 },
    });

    act(() => {
      result.current.retryFilters();
    });

    await waitFor(() => expect(result.current.filtersError).toBeNull());
    expect(result.current.filtersMeta).toHaveLength(1);
    expect(result.current.categoriesMeta).toHaveLength(1);
    expect(mockApi.getAllPaginated).toHaveBeenCalledTimes(1);
    expect(mockApi.getFilters).toHaveBeenCalledTimes(2);
  });

  it('GAP-07 & GAP-09: preserva último catálogo válido durante falha de atualização e recupera via retry() sem reload', async () => {
    mockApi.getFilters.mockResolvedValue({ filters: [], categories: [] });
    mockApi.getAllPaginated
      .mockResolvedValueOnce({
        data: [makeProduct(10, 'Inversor 5kW')],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      })
      .mockRejectedValueOnce(new Error('[503] Upstream timeout'))
      .mockResolvedValueOnce({
        data: [makeProduct(20, 'Inversor 8kW')],
        meta: { total: 1, page: 2, per_page: 12, total_pages: 2 },
      });

    const { result, rerender } = renderHook(
      ({ page }) => useProducts({ page, per_page: 12 }),
      { initialProps: { page: 1 } }
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.products[0].id).toBe(10);
    expect(result.current.isStale).toBe(false);

    // Muda para página 2 -> API falha, mas preserva último catálogo válido (isStale = true)
    rerender({ page: 2 });
    await waitFor(() => expect(result.current.error).toBe('[503] Upstream timeout'));
    expect(result.current.products).toHaveLength(1);
    expect(result.current.products[0].id).toBe(10);
    expect(result.current.isStale).toBe(true);

    // Retry in-place recupera normalmente
    act(() => {
      result.current.retry();
    });

    await waitFor(() => expect(result.current.error).toBeNull());
    expect(result.current.products[0].id).toBe(20);
    expect(result.current.isStale).toBe(false);
    expect(mockApi.getAllPaginated).toHaveBeenCalledTimes(3);
  });
});

