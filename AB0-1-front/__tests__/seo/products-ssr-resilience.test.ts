import { ApiError } from '@/lib/api-error';

jest.mock('server-only', () => ({}));
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

const mockNoStore = jest.fn();
jest.mock('next/cache', () => ({
  unstable_noStore: (...args: unknown[]) => mockNoStore(...args),
}));

const mockFetchApiPublic = jest.fn();
jest.mock('@/lib/api-public', () => ({
  fetchApiPublic: (...args: unknown[]) => mockFetchApiPublic(...args),
}));

jest.mock('@/app/products/ProductsPageClient', () => ({
  __esModule: true,
  default: () => null,
}));

import {
  getInitialProductsResult,
  __resetProductsSsrFallbackCacheForTests,
} from '@/lib/server/performance/products';
import ProductsPage, { generateMetadata } from '@/app/products/page';

const sampleProduct = {
  id: 101,
  name: 'Painel Solar Monocristalino 550W',
  description: 'Alta eficiência',
  price: 980,
  sku: 'PS-550',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('SSR Products Resilience (RCA-03, GAP-04, GAP-05, GAP-06, GAP-07)', () => {
  const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

  beforeEach(() => {
    jest.clearAllMocks();
    __resetProductsSsrFallbackCacheForTests();
  });

  afterAll(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('retorna ok quando produtos e filtros respondem normalmente', async () => {
    mockFetchApiPublic.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith('products/filters')) {
        return Promise.resolve({ categories: [{ id: 1, name: 'Painéis', products_count: 10 }] });
      }
      return Promise.resolve({
        data: [sampleProduct],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });
    });

    const result = await getInitialProductsResult('');
    expect(result.status).toBe('ok');
    expect(result.data?.data).toHaveLength(1);
    expect(result.data?.source).toBe('live');
    if (result.status === 'ok') {
      expect(result.filtersDegraded).toBe(false);
    }
  });

  it('GAP-04 / GAP-05: falha isolada nos filtros não derruba os produtos no SSR e registra log estruturado', async () => {
    mockFetchApiPublic.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith('products/filters')) {
        return Promise.reject(new ApiError('Timeout', { isTimeout: true, url: endpoint }));
      }
      return Promise.resolve({
        data: [sampleProduct],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });
    });

    const result = await getInitialProductsResult('');
    expect(result.status).toBe('ok');
    expect(result.data?.data).toHaveLength(1);
    expect(result.data?.filtersDegraded).toBe(true);
    expect(result.data?.filtersErrorKind).toBe('timeout');
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[SSR Products] Filters unavailable'),
      expect.objectContaining({ errorKind: 'timeout' })
    );
  });

  it('GAP-07: serve o último catálogo válido (stale_fallback) quando a API falha após carga anterior bem-sucedida', async () => {
    // 1. Primeira carga válida popula o cache de resiliência
    mockFetchApiPublic.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith('products/filters')) {
        return Promise.resolve({ categories: [{ id: 1, name: 'Painéis', products_count: 10 }] });
      }
      return Promise.resolve({
        data: [sampleProduct],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });
    });

    const first = await getInitialProductsResult('');
    expect(first.status).toBe('ok');

    // 2. Falha subsequente 503 da API
    mockFetchApiPublic.mockRejectedValue(
      new ApiError('[503] Service Unavailable', { status: 503, url: 'products' })
    );

    const second = await getInitialProductsResult('');
    expect(second.status).toBe('stale_fallback');
    expect(second.data?.data).toHaveLength(1);
    expect(second.data?.source).toBe('stale_cache');
    expect(second.data?.staleSince).toBeTruthy();
    if (second.status === 'stale_fallback') {
      expect(second.error.kind).toBe('http_5xx');
      expect(second.error.status).toBe(503);
    }
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Serving last valid catalog snapshot'),
      expect.objectContaining({ errorKind: 'http_5xx', httpStatus: 503 })
    );
  });

  it('GAP-05: distingue query inválida de indisponibilidade real da API', async () => {
    const invalid = await getInitialProductsResult('category_id=nao-numerico');
    expect(invalid.status).toBe('invalid_query');
    expect(mockFetchApiPublic).not.toHaveBeenCalled();

    mockFetchApiPublic.mockRejectedValue(new TypeError('fetch failed'));
    const unavailable = await getInitialProductsResult('');
    expect(unavailable.status).toBe('unavailable');
    if (unavailable.status === 'unavailable') {
      expect(unavailable.error.kind).toBe('network');
    }
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Catalog unavailable'),
      expect.objectContaining({ errorKind: 'network' })
    );
  });

  it('GAP-06: generateMetadata emite index:true quando saudável, noindex com filtros e noindex + noStore em indisponibilidade total', async () => {
    // 1. Saudável sem filtros -> indexável
    mockFetchApiPublic.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith('products/filters')) return Promise.resolve({ filters: [] });
      return Promise.resolve({
        data: [sampleProduct],
        meta: { total: 1, page: 1, per_page: 12, total_pages: 1 },
      });
    });

    const okMeta = await generateMetadata({ searchParams: {} });
    expect(okMeta.robots).toEqual({ index: true, follow: true });
    expect(okMeta.alternates?.canonical).toContain('/products');

    // 2. Com filtro não-tracking -> noindex
    const filteredMeta = await generateMetadata({ searchParams: { category_id: '2' } });
    expect(filteredMeta.robots).toEqual({ index: false, follow: true });

    // 3. Indisponibilidade total sem fallback -> noindex e chama unstable_noStore()
    __resetProductsSsrFallbackCacheForTests();
    mockFetchApiPublic.mockRejectedValue(
      new ApiError('[503] Backend offline', { status: 503, url: 'products' })
    );

    const unavailableMeta = await generateMetadata({ searchParams: {} });
    expect(unavailableMeta.robots).toEqual({ index: false, follow: true });

    await ProductsPage({ searchParams: {} });
    expect(mockNoStore).toHaveBeenCalledTimes(1);
  });
});

