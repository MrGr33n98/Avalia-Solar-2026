import { act, renderHook, waitFor } from '@testing-library/react';
import { useBrandFacets } from '@/hooks/useBrandFacets';
import { fetchApiSafe } from '@/lib/api-client';

jest.mock('@/lib/api-client', () => ({ fetchApiSafe: jest.fn() }));
const fetchMock = jest.mocked(fetchApiSafe);
const response = { data: [{ id: 7, name: 'Marca Ágil', products_count: 2 }], selected: [], meta: { page: 1, has_next_page: true, context_total: 2 } };

describe('useBrandFacets', () => {
  beforeEach(() => fetchMock.mockReset());

  it('does not fetch while closed and sends independent product and brand search parameters', async () => {
    fetchMock.mockResolvedValue(response);
    const { result, rerender } = renderHook(({ active }) => useBrandFacets('category_id=91&q=painel', 'agil', 2, active), { initialProps: { active: false } });
    expect(fetchMock).not.toHaveBeenCalled();
    rerender({ active: true });
    await waitFor(() => expect(result.current.data).toEqual(response));
    const [url, options] = fetchMock.mock.calls[0];
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('q')).toBe('painel');
    expect(params.get('brand_q')).toBe('agil');
    expect(params.get('page')).toBe('2');
    expect(params.get('per_page')).toBe('30');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('aborts stale requests and keeps only the latest response', async () => {
    let resolveFirst: (value: unknown) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; }));
    fetchMock.mockResolvedValueOnce(response);
    const { result, rerender } = renderHook(({ query }) => useBrandFacets('category_id=92', query, 1, true), { initialProps: { query: 'old' } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const firstSignal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    rerender({ query: 'new' });
    expect(firstSignal.aborted).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(response));
    await act(async () => { resolveFirst({ ...response, data: [] }); });
    expect(result.current.data).toEqual(response);
  });

  it('distinguishes errors from empty results and retries', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...response, data: [] });
    const { result } = renderHook(() => useBrandFacets('category_id=93', '', 1, true));
    await waitFor(() => expect(result.current.error).toBe(true));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.data?.data).toEqual([]));
    expect(result.current.error).toBe(false);
  });
});
