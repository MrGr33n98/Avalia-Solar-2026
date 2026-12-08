'use client';

import { useProductImage } from '@/hooks/useProductImage';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { Package } from 'lucide-react';

export function ProductThumbnail({ product, className = '' }: { product: { id: number; name: string; image_url?: string | null; image_urls?: string[] | null }; className?: string }) {
  const { src, onError } = useProductImage(product);
  const { t } = useCompareCopy();
  return <span className={'relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50 ' + className}>
    {src ? <img src={src} alt={product.name} loading="lazy" decoding="async" onError={onError} className="h-full w-full object-contain p-1" /> :
      <span role="img" aria-label={t('Imagem indisponível')} className="text-slate-400"><Package size={20} aria-hidden="true" /></span>}
  </span>;
}

export function ProductBrandIdentity({ brand }: { brand?: { name: string; logo_url?: string | null; initials?: string } | null }) {
  const { src, onError } = useProductImage({ id: brand?.name || '', image_url: brand?.logo_url });
  if (!brand?.name) return null;
  const initials = brand.initials || brand.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <span className={"flex min-w-0 items-center gap-1.5 text-slate-600 " + MARKETPLACE_UI.metadata}>
    <span className={"flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white text-[10px] font-semibold " + MARKETPLACE_UI.avatar} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" decoding="async" onError={onError} className="h-full w-full object-contain p-0.5" /> : initials}
    </span><span className="truncate">{brand.name}</span>
  </span>;
}
