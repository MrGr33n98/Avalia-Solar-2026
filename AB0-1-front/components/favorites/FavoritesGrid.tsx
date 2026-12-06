'use client';

import { cn } from '@/lib/utils';
import { FavoriteCompanyCard } from './FavoriteCompanyCard';
import { FavoriteProductCard } from './FavoriteProductCard';
import type { Favorite, FavoriteCompany, FavoriteProduct } from '@/lib/api/favorites';

export function FavoritesGrid({ favorites, onRemoved, layout = 'grid' }: { favorites: Favorite[]; onRemoved?: (id: number) => void; layout?: 'grid' | 'list' }) {
  const validFavorites = (favorites || []).filter(
    (favorite) =>
      Boolean(favorite?.item) &&
      (favorite.favoritable_type === 'Company' || favorite.favoritable_type === 'Product')
  );

  return (
    <div className={cn("grid min-w-0 gap-2", layout === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" : "grid-cols-1")}>
      {validFavorites.map((favorite) => favorite.favoritable_type === 'Company' ? (
        <FavoriteCompanyCard key={favorite.id} layout={layout} favorite={favorite as Favorite & { item: FavoriteCompany }} onRemoved={() => onRemoved?.(favorite.id)} />
      ) : (
        <FavoriteProductCard key={favorite.id} layout={layout} favorite={favorite as Favorite & { item: FavoriteProduct }} onRemoved={() => onRemoved?.(favorite.id)} />
      ))}
    </div>
  );
}
