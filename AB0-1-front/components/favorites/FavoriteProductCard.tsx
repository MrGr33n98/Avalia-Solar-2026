'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useProductImage } from '@/hooks/useProductImage';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { favoritesText } from '@/lib/i18n/favorites-copy';
import { FavoriteButton } from './FavoriteButton';
import { buildProductPath } from '@/lib/slug';
import { cn } from '@/lib/utils';
import type { Favorite, FavoriteProduct } from '@/lib/api/favorites';

export function FavoriteProductCard({ favorite, onRemoved, layout = 'grid' }: {
  favorite: Favorite & { item: FavoriteProduct }; onRemoved?: () => void; layout?: 'grid' | 'list';
}) {
  const item = favorite?.item;
  const { src, direct, onError } = useProductImage(item || { id: 0 });
  const { locale, enabled } = useLocale();
  const t = (s: string) => favoritesText(enabled ? locale : 'pt-BR', s);
  if (!item?.name) return null;
  const href = buildProductPath(item.id, item.name);
  const price = Number(item.price);
  const amount = Number.isFinite(price) && price > 0 && ['fixed','starting_at'].includes(item.price_mode || '') ? new Intl.NumberFormat(enabled ? locale : 'pt-BR', { style: 'currency', currency: 'BRL' }).format(price) : null;
  return <article className={cn('relative min-w-0 rounded-lg border border-slate-200 bg-white p-2', layout === 'list' && 'flex items-center gap-2')}>
    <div className={cn('relative shrink-0 bg-slate-50 rounded-md', layout === 'list' ? 'h-16 w-16' : 'aspect-[5/3]')}>
      {src ? <Image src={src} alt={item.name} fill sizes={layout === 'list' ? '64px' : '(max-width: 640px) 50vw, 25vw'} className="object-contain p-1" unoptimized={direct || undefined} onError={onError}/> : <div className="flex h-full items-center justify-center text-center text-[10px] text-slate-500">{t('Imagem indisponível')}</div>}
    </div>
    <div className="min-w-0 flex-1 pr-8">
      {item.category && <p className="text-[10px] text-slate-500">{item.category.name}</p>}
      <Link href={href} className="block min-h-11 content-center"><h2 className="break-words text-sm font-semibold text-slate-950">{item.name}</h2></Link>
      {item.company && <p className="text-xs text-slate-500">{item.company.name}</p>}
      {amount && <p className="text-xs font-semibold">{item.price_mode === 'starting_at' ? t('A partir de') + ' ' : ''}{amount}</p>}
      {item.price_mode === 'on_request' && <p className="text-xs">{t('Sob consulta')}</p>}
    </div>
    <div className="absolute right-1 top-1"><FavoriteButton favoritableType="Product" favoritableId={item.id} initialFavorited source="favorites_page" loadStatusOnMount={false} onChange={next => { if (!next) onRemoved?.(); }}/></div>
  </article>;
}
