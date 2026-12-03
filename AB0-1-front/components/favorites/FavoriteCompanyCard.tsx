'use client';
import Link from 'next/link';
import { MapPin, Star } from 'lucide-react';
import { CompanyLogo } from '@/components/CompanyLogo';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { favoritesText } from '@/lib/i18n/favorites-copy';
import { FavoriteButton } from './FavoriteButton';
import { buildCompanyPath } from '@/lib/slug';
import { cn } from '@/lib/utils';
import type { Favorite, FavoriteCompany } from '@/lib/api/favorites';

export function FavoriteCompanyCard({ favorite, onRemoved, layout = 'grid' }: {
  favorite: Favorite & { item: FavoriteCompany }; onRemoved?: () => void; layout?: 'grid' | 'list';
}) {
  const item = favorite?.item;
  const { locale, enabled } = useLocale();
  const t = (s: string) => favoritesText(enabled ? locale : 'pt-BR', s);
  if (!item?.name) return null;
  const href = buildCompanyPath(item.slug, item.name, item.id);
  return <article className={cn('relative min-w-0 rounded-lg border border-slate-200 bg-white p-2', layout === 'list' && 'flex items-center gap-2')}>
    <CompanyLogo logoUrl={item.logo_url} name={item.name} size="sm" />
    <div className="min-w-0 flex-1 pr-8">
      <Link href={href} className="block min-h-11 content-center"><h2 className="break-words text-sm font-semibold text-slate-950">{item.name}</h2></Link>
      <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5 shrink-0"/>{[item.city,item.state].filter(Boolean).join(', ') || t('Localização não informada')}</p>
      <p className="flex items-center gap-1 text-xs text-slate-500">{Number(item.average_rating) > 0 ? <><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400"/>{Number(item.average_rating).toFixed(1)} · {item.rating_count || 0}</> : t('Sem avaliações')}</p>
    </div>
    <div className="absolute right-1 top-1"><FavoriteButton favoritableType="Company" favoritableId={item.id} initialFavorited source="favorites_page" loadStatusOnMount={false} onChange={next => { if (!next) onRemoved?.(); }}/></div>
  </article>;
}
