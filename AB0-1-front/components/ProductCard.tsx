import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useProductImage } from '@/hooks/useProductImage';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Star, Info, ShieldCheck } from 'lucide-react';
import { CompanyVerifiedBadge } from '@/components/company/CompanyVerifiedBadge';
import type { Product } from '@/lib/api';
import { ProductQuickView } from '@/components/products/ProductQuickView';
import { track } from '@/lib/analytics/lazy';
import { resolveBrandContext } from '@/lib/analytics/brand';
import { cn } from '@/lib/utils';
import { canUsePaidConversion } from '@/lib/feature-access';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';

interface ProductCardProps {
  product: Product;
  layout?: 'vertical' | 'horizontal';
  density?: 'default' | 'compact';
}

export default function ProductCard({ product, layout = 'vertical', density = 'default' }: ProductCardProps) {
  const compact = density === 'compact';
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const brandContext = resolveBrandContext(product);
  const canRequestQuote = product.company ? canUsePaidConversion(product.company, 'quote') : false;

  const [visible, setVisible] = useState(false);
  const cardRef = React.useCallback(
    (node: HTMLElement | null) => {
      if (node !== null) {
        const observer = new IntersectionObserver(
          (entries) => {
            if (entries[0].isIntersecting && !visible) {
              setVisible(true);
              track('product_impression', {
                product_id: product.id,
                product_name: product.name,
                category: product.categories?.[0]?.name || product.category?.name,
                company_id: product.company?.id,
                company_name: product.company?.name,
                ...brandContext,
              });
            }
          },
          { threshold: 0.5 }
        );
        observer.observe(node);
      }
    },
    [product, visible, brandContext]
  );

  const priceValue = Number(product.price || 0);
  const priceAvailable = Number.isFinite(priceValue) && priceValue > 0;

  const statusLabel =
    product.status === 'active'
      ? 'Disponível'
      : product.status === 'disabled' || product.status === 'archived'
        ? 'Indisponível'
        : 'Sob Consulta';

  const { src: displayImage, direct: directImage, onError: handleImageError } = useProductImage(product);

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const friendlyUrl = useMemo(() => {
    const base = slugify(product.name || String(product.id));
    return `/products/${product.id}-${base}`;
  }, [product.id, product.name]);

  const companyName = product.company?.name || 'Fornecedor não informado';
  const supplierVerified = product.company?.verified === true;
  // Technical certification is independent from supplier verification and featured placement.
  const certification = product.certification;
  const certified = certification?.status === 'verified' &&
    certification.product_id === product.id &&
    Boolean(certification.issuer?.trim() && certification.reference?.trim() && certification.verified_at?.trim()) &&
    Number.isFinite(Date.parse(certification.verified_at)) &&
    Date.parse(certification.verified_at) <= Date.now() &&
    (certification.expires_at == null || Date.parse(certification.expires_at) > Date.now());
  const certificationBadge = certified ? (
    <span role="img" aria-label="Produto certificado" title="Produto certificado — certificação técnica validada" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-blue-200 bg-white text-blue-700">
      <ShieldCheck aria-hidden="true" className="h-4 w-4" />
    </span>
  ) : null;
  const supplierBadge = supplierVerified ? (
    <CompanyVerifiedBadge size="sm" tooltipText="Fornecedor marcado como verificado pelo Avalia Solar. Não representa certificação técnica do produto." triggerClassName="!min-h-0 !min-w-0" />
  ) : null;
  const categoryName = product.categories?.[0]?.name || product.category?.name || 'Geral';

  // Extract rating & reviews (no mock)
  const ratingAvgValue = Number(product.company?.rating_avg);
  const ratingAvg = Number.isFinite(ratingAvgValue) && ratingAvgValue > 0 ? ratingAvgValue : null;
  const reviewsCount = product.company?.reviews_count;

  // Extract real specifications (no mock)

  const installments = useMemo(() => {
    if (!priceAvailable) return null;
    const instVal = priceValue / 12;
    return instVal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }, [priceValue, priceAvailable]);

  const ldJson = useMemo(
    () => ({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      image: displayImage || undefined,
      description: product.short_description || product.description || '',
      brand: {
        '@type': 'Brand',
        name: companyName,
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'BRL',
        ...(priceAvailable ? { price: priceValue } : {}),
        availability:
          statusLabel === 'Disponível'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'Organization',
          name: companyName,
        },
      },
    }),
    [product, displayImage, priceValue, priceAvailable, statusLabel, companyName]
  );

  if (layout === 'horizontal') {
    const specPills =
      product.specs && product.specs.length > 0
        ? product.specs.slice(0, 4).map((spec, idx) => (
            <span
              key={idx}
              className="inline-flex items-center rounded-md bg-[#f1f5f9] px-2.5 py-1 text-xs font-bold text-[#475569] shadow-sm"
            >
              {spec.value}
            </span>
          ))
        : null;

    return (
      <>
        <article
          itemScope
          itemType="https://schema.org/Product"
          className="w-full relative text-left"
        >
          <Card
            ref={cardRef}
            className="w-full flex flex-col md:flex-row overflow-hidden border-slate-200/80 hover:border-blue-500/20 hover:shadow-lg transition-all duration-300 bg-white rounded-2xl relative"
          >
            {/* Left: Image Box */}
            <div className="relative w-full md:w-64 bg-slate-50/50 flex items-center justify-center p-4 flex-shrink-0 border-r border-slate-100/60">
              <Link href={friendlyUrl} className="block w-full h-44 relative min-h-[11rem]">
                <Image
                  src={displayImage || '/images/product-placeholder.svg'}
                  alt={product.name}
                  fill
                  className="object-contain p-4 transition-transform duration-500 hover:scale-105"
                  onError={handleImageError}
                  unoptimized={directImage || undefined}
                  sizes="(max-width: 640px) 100vw, 256px"
                  loading="lazy"
                />
              </Link>

              {/* Badges Overlay */}
              <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5">
                {product.featured && (
                  <span className="inline-flex items-center rounded-md bg-[#2563eb] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm">
                    Destaque
                  </span>
                )}
                {certificationBadge}
              </div>
            </div>

            {/* Center: Info Box */}
            <div className="flex-1 p-5 flex flex-col justify-center gap-3 relative pr-6">
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#2563eb] block">
                  {categoryName}
                </span>

                <Link href={friendlyUrl} className="hover:text-blue-600 transition-colors block">
                  <h2 itemProp="name" className="text-xl font-bold text-[#0f172a] leading-snug">
                    {product.name}
                  </h2>
                </Link>

                <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-slate-500">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{companyName}</span>
                  {supplierBadge}
                </div>

                {product.short_description && (
                  <p lang={product.translation?.translated_fields.includes('short_description') ? product.translation.requested_locale : undefined} className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {product.short_description}
                  </p>
                )}

                {specPills && <div className="flex flex-wrap gap-2 pt-2">{specPills}</div>}
              </div>
            </div>

            {/* Right: Price & CTA Box */}
            <div className="w-full md:w-64 border-t md:border-t-0 md:border-l border-slate-100 p-5 bg-white flex flex-col justify-center items-end gap-3 text-right relative pr-6">
              {/* Rating positioned above price */}
              {ratingAvg !== undefined && ratingAvg !== null ? (
                <div className="flex items-center gap-1 text-xs font-bold text-slate-700 w-full justify-end">
                  <span className="text-slate-800 font-extrabold">
                    {ratingAvg.toLocaleString('pt-BR', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  <div className="flex gap-0.5 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'w-3.5 h-3.5 fill-current',
                          i < Math.round(ratingAvg)
                            ? 'text-amber-500'
                            : 'text-slate-200 fill-transparent'
                        )}
                      />
                    ))}
                  </div>
                  {reviewsCount !== undefined && reviewsCount !== null && (
                    <span className="text-slate-400 font-medium">
                      ({reviewsCount.toLocaleString('pt-BR')})
                    </span>
                  )}
                </div>
              ) : null}

              <div className="space-y-1 w-full mt-1">
                {priceAvailable ? (
                  <>
                    <div className="text-2xl font-black text-slate-900 leading-none">
                      R$ {priceValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                    {!compact && installments && (
                      <div className="text-[10px] font-semibold text-slate-400">
                        10x de R$ {installments} sem juros
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm font-bold text-slate-500">Preço sob consulta</div>
                )}
              </div>

              {/* Action Buttons */}
              <Button
                asChild
                variant="outline"
                className="h-10 w-full rounded-lg border border-blue-600 bg-white text-xs font-bold text-blue-600 hover:bg-blue-50/50 hover:text-blue-700 hover:border-blue-700 transition-all shadow-sm"
              >
                <Link
                  href={friendlyUrl}
                  onClick={() =>
                    track('product_click', {
                      product_id: product.id,
                      product_name: product.name,
                      click_type: 'details',
                      ...brandContext,
                    })
                  }
                >
                  Ver detalhes
                </Link>
              </Button>
            </div>

            {/* Favorite Icon (Coração) no topo direito do card */}
            <div className="absolute right-4 top-4 z-10">
              <FavoriteButton
                favoritableType="Product"
                favoritableId={product.id}
                source="product_card"
                className="h-8 w-8 bg-white text-slate-400 shadow-sm hover:text-red-500"
              />
            </div>
          </Card>

          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(ldJson) }}
          />
        </article>

        <ProductQuickView product={product} open={quickViewOpen} onOpenChange={setQuickViewOpen} />
      </>
    );
  }

  return (
    <>
      <article
        itemScope
        itemType="https://schema.org/Product"
        className="group relative h-full min-w-0 text-left"
      >
        <Card
          ref={cardRef}
          className={cn("flex h-full min-w-0 flex-col overflow-hidden border border-slate-200 bg-white", compact ? "rounded-lg shadow-none transition-colors hover:border-blue-300" : "rounded-2xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg")}
        >
          {/* Image Section */}
          <div className="relative cursor-pointer">
            <Link
              href={friendlyUrl}
              aria-label={`Ver detalhes de ${product.name}`}
              className="block"
            >
              <div className={cn("relative w-full overflow-hidden bg-white", compact ? "h-36 sm:h-40 lg:h-44" : "aspect-[4/3]")}>
                {displayImage ? (
                  <Image
                    src={displayImage}
                    alt={product.name}
                    fill
                    className={cn("object-contain", compact ? "px-2 pb-1 pt-7" : "p-6 transition-transform duration-500 group-hover:scale-105")}
                    onError={handleImageError}
                  unoptimized={directImage || undefined}
                    sizes={compact ? "(max-width: 767px) 50vw, (max-width: 1279px) 33vw, 25vw" : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"}
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs font-medium text-slate-400">
                    Imagem indisponível
                  </div>
                )}
              </div>
            </Link>

            {/* Badges Overlay */}
            <div className={cn("absolute z-10 flex flex-col", compact ? "left-1.5 top-1.5 gap-0.5" : "left-3 top-3 gap-1.5")}>
              {product.featured && (
                <span className={cn("inline-flex items-center rounded-md border border-blue-200 bg-blue-50 py-0.5 text-[9px] font-semibold uppercase text-blue-700", compact ? "px-1 leading-3" : "px-2 tracking-wider shadow-sm")}>
                  Destaque
                </span>
              )}
              {certificationBadge}
            </div>

            {/* Favorite Icon (Coração) */}
            <div className={cn("absolute z-10", compact ? "right-1 top-1" : "right-3 top-3")}>
              <FavoriteButton
                favoritableType="Product"
                favoritableId={product.id}
                source="product_card"
                className={cn("bg-white/95 text-slate-400 hover:text-red-500", compact ? "h-11 w-11" : "h-8 w-8 shadow-sm")}
              />
            </div>
          </div>

          {/* Content Section */}
          <CardContent className={cn("flex min-w-0 flex-grow flex-col", compact ? "gap-1 p-2 pt-1.5 sm:p-3" : "gap-2 p-4 pt-3")}>
            {/* Category & Rating */}
            <div className={cn("flex min-w-0 items-start justify-between gap-1 text-[10px] text-slate-500", compact ? "font-medium leading-3.5" : "font-bold uppercase tracking-widest")}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{categoryName}</span>
              {ratingAvg !== undefined && ratingAvg !== null ? (
                <div title="Avaliação do fornecedor" className="flex shrink-0 items-center gap-0.5 normal-case font-semibold text-slate-700">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  <span>{ratingAvg.toFixed(1)}</span>
                </div>
              ) : null}
            </div>

            {/* Title */}
            <Link href={friendlyUrl} className="block transition-colors group-hover:text-blue-700">
              <h2
                itemProp="name"
                className={cn("text-sm font-bold leading-snug text-slate-900", compact ? "line-clamp-3 [overflow-wrap:anywhere]" : "line-clamp-2 min-h-[2.5rem]")}
              >
                {product.name}
              </h2>
            </Link>

            {/* Brand / Fornecedor */}
            <div className="flex min-w-0 items-center gap-1 text-[11px] font-semibold text-slate-500 mt-0.5">
              <span className="min-w-0 [overflow-wrap:anywhere]">{companyName}</span>
              {supplierBadge}
              {!compact && <button
                type="button"
                aria-label="Mais informações sobre a marca"
                className="text-slate-400 hover:text-slate-600"
              >
                <Info className="h-3 w-3" />
              </button>}
            </div>

            {/* Price block */}
            <div
              className={cn("mt-auto flex min-w-0 flex-col", compact ? "pt-1" : "pt-3")}
              itemProp="offers"
              itemScope
              itemType="https://schema.org/Offer"
            >
              {priceAvailable ? (
                <>
                  <div className="flex items-baseline gap-1">
                    <meta itemProp="priceCurrency" content="BRL" />
                    <span itemProp="price" className={cn("font-bold text-slate-900 tabular-nums", compact ? "text-sm [overflow-wrap:anywhere] sm:text-base" : "text-lg font-black")}>
                      R$ {priceValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {!compact && installments && (
                    <span className="text-[10px] font-medium text-slate-500 text-left mt-0.5">
                      10x de R$ {installments} sem juros
                    </span>
                  )}
                </>
              ) : (
                <span className={cn("font-semibold text-blue-700", compact ? "text-xs" : "text-sm bg-blue-50/50 border border-blue-100 rounded-lg px-2.5 py-1 w-fit")}>
                  {canRequestQuote ? 'Consultar Preço e Orçamento' : 'Ver detalhes do produto'}
                </span>
              )}
            </div>
          </CardContent>

          {/* Footer Section - CTA */}
          <CardFooter className={cn("mt-auto pt-0", compact ? "px-2 pb-2 sm:px-3 sm:pb-3" : "p-4 pt-0")}>
            <Button
              asChild
              className={cn("w-full border-slate-900 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-900 hover:text-white", compact ? "min-h-11 h-auto whitespace-normal rounded-lg border px-1.5 py-1 text-center leading-4 transition-colors" : "h-10 rounded-xl border-2 font-extrabold transition-all shadow-sm")}
            >
              <Link
                href={friendlyUrl}
                onClick={() =>
                  track('product_click', {
                    product_id: product.id,
                    product_name: product.name,
                    click_type: 'details',
                    ...brandContext,
                  })
                }
              >
                {canRequestQuote ? 'Ver Detalhes e Orçamento' : 'Ver Detalhes'}
              </Link>
            </Button>
          </CardFooter>
        </Card>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ldJson) }}
        />
      </article>

      {/* Quick View Modal */}
      <ProductQuickView product={product} open={quickViewOpen} onOpenChange={setQuickViewOpen} />
    </>
  );
}
