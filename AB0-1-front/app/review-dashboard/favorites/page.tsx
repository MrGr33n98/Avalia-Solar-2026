import type { Metadata } from 'next';
import { FavoritesClient } from '@/components/favorites/FavoritesClient';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function FavoritesPage() {
  return <FavoritesClient insideDashboard />;
}
