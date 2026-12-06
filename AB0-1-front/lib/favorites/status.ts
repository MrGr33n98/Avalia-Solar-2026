import { favoritesApi, type FavoritableType } from '@/lib/api/favorites';

export const FAVORITES_CHANGED = 'avalia:favorites-changed';
export type FavoriteChange = { owner: string; type: FavoritableType; id: number; favorited: boolean };
type Pending = { id: number; resolve: (value: boolean) => void; reject: (error: unknown) => void };
const batches = new Map<string, Pending[]>();

// Coalesce simultaneously mounted cards, never share results across accounts.
export function readFavoriteStatus(owner: string, type: FavoritableType, id: number): Promise<boolean> {
  const key = JSON.stringify([owner, type]);
  return new Promise((resolve, reject) => {
    const existing = batches.get(key);
    if (existing) { existing.push({ id, resolve, reject }); return; }
    const batch: Pending[] = [{ id, resolve, reject }];
    batches.set(key, batch);
    queueMicrotask(() => {
      batches.delete(key);
      const ids = [...new Set(batch.map(entry => entry.id))];
      for (let start = 0; start < ids.length; start += 100) {
        const chunk = ids.slice(start, start + 100);
        const entries = batch.filter(entry => chunk.includes(entry.id));
        Promise.resolve().then(() => favoritesApi.status(type, chunk)).then(result => {
          entries.forEach(entry => entry.resolve(result.favorites[String(entry.id)] === true));
        }).catch(error => entries.forEach(entry => entry.reject(error)));
      }
    });
  });
}

export function notifyFavoriteChange(change: FavoriteChange) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<FavoriteChange>(FAVORITES_CHANGED, { detail: change }));
  // Other tabs revalidate on focus; no private collection data in localStorage.
}
