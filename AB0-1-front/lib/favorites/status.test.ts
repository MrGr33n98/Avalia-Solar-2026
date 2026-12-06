import { readFavoriteStatus } from './status';
import { favoritesApi } from '@/lib/api/favorites';

jest.mock('@/lib/api/favorites', () => ({ favoritesApi: { status: jest.fn() } }));

describe('favorite status batches', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (favoritesApi.status as jest.Mock).mockImplementation((_type, ids: number[]) => Promise.resolve({
      favorites: Object.fromEntries(ids.map(id => [String(id), id === 1])),
    }));
  });
  it('coalesces same-owner cards and deduplicates IDs', async () => {
    expect(await Promise.all([readFavoriteStatus('a', 'Company', 1), readFavoriteStatus('a', 'Company', 2), readFavoriteStatus('a', 'Company', 1)])).toEqual([true, false, true]);
    expect(favoritesApi.status).toHaveBeenCalledTimes(1);
    expect(favoritesApi.status).toHaveBeenCalledWith('Company', [1, 2]);
  });
  it('isolates owners and splits requests at 100 IDs', async () => {
    await Promise.all([...Array.from({ length: 101 }, (_, i) => readFavoriteStatus('a', 'Product', i + 1)), readFavoriteStatus('b', 'Product', 1)]);
    expect(favoritesApi.status).toHaveBeenCalledTimes(3);
    expect((favoritesApi.status as jest.Mock).mock.calls.every(([, ids]) => ids.length <= 100)).toBe(true);
  });
});
