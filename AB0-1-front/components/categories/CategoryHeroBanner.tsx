'use client';

import { useState } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { CategoryIcon } from './CategoryIcon';
import { resolveBannerFamily, bannerCopy } from './category-branding';
import { familyArtwork } from './category-branding-assets';

type Props = { name: string; slug?: string | null; parentSlug?: string | null };

export function CategoryHeroBanner({ name, slug, parentSlug }: Props) {
  const { locale } = useLocale();
  const family = resolveBannerFamily(slug, parentSlug);
  const artwork = familyArtwork[family];
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showArtwork = Boolean(artwork && failedSrc !== artwork.desktop);
  const copy = bannerCopy[locale];

  return (
    <div data-testid="category-branding-banner" data-branding-family={family}
      className="relative isolate grid h-[120px] w-full grid-cols-[minmax(0,65fr)_minmax(0,35fr)] overflow-hidden bg-white sm:h-[152px] md:h-[176px] md:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:h-[196px]">
      <div className="relative z-10 flex min-w-0 flex-col justify-center gap-1 px-3 sm:gap-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
          <BrandLogo priority className="max-w-full shrink-0 w-[100px] sm:w-[120px] lg:w-[144px]" sizes="(max-width: 639px) 100px, (max-width: 1023px) 120px, 144px" />
          <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block" />
          <span data-testid="category-branding-label" className="max-w-full min-w-0 break-words rounded-md bg-[#FFC400] px-2 py-1 text-[10px] font-bold leading-[12px] text-slate-950 sm:rounded-full sm:px-3 sm:py-1.5 sm:text-xs sm:leading-tight">{name}</span>
        </div>
        <p className="text-[15px] font-extrabold leading-tight tracking-tight text-slate-950 sm:text-xl lg:text-[28px]">{copy.headline}</p>
        <p className="hidden text-[11px] font-medium leading-snug text-slate-600 sm:block sm:text-sm">{copy.description}</p>
      </div>
      <div aria-hidden="true" className="relative min-w-0 overflow-hidden bg-slate-100">
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-white to-slate-200">
          {!showArtwork && <CategoryIcon slug={slug} name={name} parentSlug={parentSlug} size="fill" sizeVariant="512" imageClassName="!p-3 sm:!p-5" />}
        </div>
        {showArtwork && artwork && (
          <picture className="absolute inset-0">
            <source media="(max-width: 767px)" srcSet={artwork.mobile} />
            <source media="(max-width: 1023px)" srcSet={artwork.tablet} />
            {/* Assets are pre-optimized WebP with a fixed-size wrapper. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={artwork.desktop} alt="" width={620} height={300}
              fetchPriority="high" decoding="async" className="h-full w-full object-cover"
              onError={() => setFailedSrc(artwork.desktop)} />
          </picture>
        )}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[23%] bg-[#FFC400] [clip-path:polygon(0_0,100%_0,24%_100%,0_100%)]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[9%] bg-white [clip-path:polygon(0_0,100%_0,0_100%)]" />
      </div>
    </div>
  );
}
