import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useProductImage } from '@/hooks/useProductImage';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Star, ShieldCheck } from 'lucide-react';
import { CompanyVerifiedBadge } from '@/components/company/CompanyVerifiedBadge';
import { hasVerifiedProductCertification, hasVerifiedSupplier } from '@/lib/products/trust-badges';
import type { Product } from '@/lib/api';
import { ProductQuickView } from '@/components/products/ProductQuickView';
import { keySpecifications } from '@/lib/products/decision-specs';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { ProductBrandHeader, ProductBrandIdentity } from '@/components/products/ProductVisualIdentity';
import { resolveProductIllustrativeFallback } from '@/lib/products/solar-panel-visual-engine';
import { formatProductSpecificationValue } from '@/lib/product-specifications';
import { buildProductPath } from '@/lib/slug';
import { ProductComparisonToggle } from '@/components/products/ProductComparisonToggle';
import { track } from '@/lib/analytics/lazy';
import { resolveBrandContext } from '@/lib/analytics/brand';
import { cn } from '@/lib/utils';
import { canUsePaidConversion } from '@/lib/feature-access';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';

interface ProductCardProps {
  product: Product;
  layout?: 'vertical' | 'horizontal';
  density?: 'default' | 'compact';
  includeStructuredData?: boolean;
}

export default function ProductCard({
  product,
  layout = 'vertical',
  density = 'default',
  includeStructuredData = true,
}: ProductCardProps) {
  const compact = density === 'compact';
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const brandContext = resolveBrandContext(product);
  const canRequestQuote = product.company ? canUsePaidConversion(product.company, 'quote') : false;

  const observerRef = React.useRef<IntersectionObserver | null>(null);
  const lastImpression = React.useRef<number | null>(null);
  const cardRef = React.useCallback((node: HTMLElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node || typeof IntersectionObserver === 'undefined' || lastImpression.current === product.id) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5) || lastImpression.current === product.id) return;
      lastImpression.current = product.id;
      observer.disconnect();
      track('product_impression', { product_id: product.id, category_id: product.category_id ?? product.category?.id, company_id: product.company?.id, ...brandContext });
    }, { threshold: 0.5 });
    observerRef.current = observer;
    observer.observe(node);
  }, [product, brandContext]);
  React.useEffect(() => () => observerRef.current?.disconnect(), []);

  const priceValue = Number(product.price || 0);
  const priceAvailable = Number.isFinite(priceValue) && priceValue > 0 && product.price_mode !== 'hidden' && product.price_mode !== 'on_request';

  const { src: displayImage, direct: directImage, onError: handleImageError } = useProductImage(product);
  const illustrativeFallback = useMemo(
    () => (!displayImage ? resolveProductIllustrativeFallback(product) : null),
    [displayImage, product]
  );
  const effectiveImage = displayImage || illustrativeFallback?.src || '';
  const isIllustrativeImage = Boolean(!displayImage && illustrativeFallback);

  const friendlyUrl = useMemo(
    () => buildProductPath(product.id, product.name),
    [product.id, product.name]
  );

  const nominalPowerLabel = useMemo(() => {
    if (!Array.isArray(product.specs) || product.specs.length === 0) return null;
    const powerSpec = product.specs.find(
      (s) => s.key === 'potencia_wp' || s.key === 'power_range_wp'
    );
    if (!powerSpec || powerSpec.value === null || powerSpec.value === undefined) return null;
    const formatted = formatProductSpecificationValue(powerSpec.value);
    if (!formatted) return null;
    const unit = powerSpec.value_unit || powerSpec.unit || 'Wp';
    return `${formatted} ${unit}`.trim();
  }, [product.specs]);

  const cardTechnicalSpecs = useMemo(() => {
    if (!Array.isArray(product.specs) || product.specs.length === 0) return [];
    const preferredKeys = ['eficiencia_pct', 'efficiency_range_pct', 'cell_architectures', 'garantia_produto_anos'];
    const picked = preferredKeys
      .map((k) => product.specs?.find((s) => s.key === k))
      .filter((s): s is NonNullable<typeof s> => Boolean(s && s.value !== null && s.value !== undefined));
    return (picked.length > 0 ? picked : keySpecifications(product)).slice(0, 3);
  }, [product]);

  const companyName = product.company?.name || 'Fornecedor não informado';
  const supplierVerified = hasVerifiedSupplier(product);
  const certified = hasVerifiedProductCertification(product);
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


  const ldJson = useMemo(
    () => ({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      image: displayImage || undefined,
      description: product.short_description || product.description || '',
      ...(product.brand?.name ? { brand: { '@type': 'Brand', name: product.brand.name } } : {}),
      ...(priceAvailable && product.price_mode !== 'starting_at' ? { offers: { '@type': 'Offer', priceCurrency: 'BRL', price: priceValue, ...(product.company?.name ? { seller: { '@type': 'Organization', name: product.company.name } } : {}) } } : {}),
    }),
    [product, displayImage, priceValue, priceAvailable]
  );

  if (layout === 'horizontal') {
    const specPills =
      product.specs && product.specs.length > 0
        ? (compact ? keySpecifications(product).slice(0, 2) : product.specs.slice(0, 4)).map((spec, idx) => (
            <span
              key={idx}
              className="inline-flex items-center rounded-md bg-[#f1f5f9] px-2.5 py-1 text-xs font-bold text-[#475569] shadow-sm"
            >
              {spec.label}: {formatProductSpecificationValue(spec.value)}{spec.value_unit ? ' ' + spec.value_unit : ''}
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
            className={cn("w-full overflow-hidden border-slate-200 bg-white relative", compact ? "grid grid-cols-[96px_minmax(0,1fr)] gap-0 rounded-xl md:flex md:flex-row" : "flex flex-col md:flex-row rounded-2xl hover:shadow-lg")}
          >
            {/* Left: Image Box */}
            <div className={cn("relative flex shrink-0 flex-col items-center justify-center border-r border-slate-100 bg-slate-50/50", compact ? "w-full p-1 md:w-32" : "w-full p-4 md:w-64")}>
              <Link href={friendlyUrl} className={cn("relative block w-full", compact ? "h-[108px] md:h-28" : "h-44 min-h-[11rem]")}>
                <Image
                  src={effectiveImage || '/images/product-placeholder.svg'}
                  alt={isIllustrativeImage && illustrativeFallback ? illustrativeFallback.alt : product.name}
                  fill
                  className="object-contain p-4 transition-transform duration-500 hover:scale-105"
                  onError={displayImage ? handleImageError : undefined}
                  unoptimized={directImage || undefined}
                  sizes="(max-width: 640px) 100vw, 256px"
                  loading="lazy"
                />
              </Link>
              {isIllustrativeImage ? (
                <span
                  data-testid="illustrative-image-badge"
                  className="mt-1 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-slate-600"
                >
                  Imagem ilustrativa
                </span>
              ) : null}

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
            <div className={cn("relative flex min-w-0 flex-1 flex-col justify-center", compact ? "gap-1 p-2 pr-12" : "gap-3 p-5 pr-6")}>
              <div className="space-y-2">
                <span className={cn("block text-blue-700", compact ? MARKETPLACE_UI.metadata : "text-xs font-semibold")}>
                  {categoryName}
                </span>

                <Link href={friendlyUrl} className="hover:text-blue-600 transition-colors block">
                  <h2 itemProp="name" className={cn("text-slate-900", compact ? MARKETPLACE_UI.cardTitle + " line-clamp-2" : "text-xl font-semibold leading-snug")}>
                    {product.name}
                  </h2>
                </Link>

                <ProductBrandIdentity brand={product.brand} />
                <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-slate-500">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{companyName}</span>
                  {supplierBadge}
                </div>

                {!compact && product.short_description && (
                  <p lang={product.translation?.translated_fields.includes('short_description') ? product.translation.requested_locale : undefined} className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {product.short_description}
                  </p>
                )}

                {specPills && <div className="flex flex-wrap gap-1 pt-1">{specPills}</div>}
              </div>
            </div>

            {/* Right: Price & CTA Box */}
            <div className={cn("relative border-slate-100 bg-white", compact ? "col-span-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 border-t p-2 md:flex md:w-48 md:flex-col md:items-end md:border-l md:border-t-0" : "flex w-full flex-col items-end justify-center gap-3 border-t p-5 pr-6 text-right md:w-64 md:border-l md:border-t-0")}>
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
                    <div className={cn("text-slate-900", compact ? MARKETPLACE_UI.price : "text-2xl font-semibold leading-none")}>
                      {product.price_mode === 'starting_at' ? 'A partir de ' : ''}R$ {priceValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </div>
                  </>
                ) : (
                  <div className="text-sm font-bold text-slate-500">Preço sob consulta</div>
                )}
              </div>

              <ProductComparisonToggle product={product} />
              {/* Action Buttons */}
              <Button
                asChild
                variant="outline"
                className={cn("w-full rounded-lg border border-slate-200 bg-white text-xs font-semibold text-blue-700", compact ? "col-span-2 min-h-[44px]" : "h-10")}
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
            <div className={cn("absolute z-10", compact ? "right-1 top-1" : "right-4 top-4")}>
              <FavoriteButton
                favoritableType="Product"
                favoritableId={product.id}
                source="product_card"
                className="h-[44px] w-[44px] bg-white text-slate-400 hover:text-red-500"
              />
            </div>
          </Card>

          {includeStructuredData ? (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(ldJson).replace(/</g, '\\u003c') }}
            />
          ) : null}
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
          {/* Brand Identity V2 Header (W7): horizontal logo left + favorite right, zero overlap */}
          <ProductBrandHeader
            compact={compact}
            brand={product.brand}
            action={
              <FavoriteButton
                favoritableType="Product"
                favoritableId={product.id}
                source="product_card"
                className="h-11 w-11 -mr-1.5 bg-transparent text-slate-400 shadow-none hover:bg-slate-50 hover:text-red-500"
              />
            }
          />

          {/* Image Section (W6/W8): official image or deterministic template with visible illustrative label */}
          <div className="relative cursor-pointer bg-slate-50/40">
            <Link
              href={friendlyUrl}
              aria-label={`Ver detalhes de ${product.name}`}
              className="block"
            >
              <div className={cn("relative w-full overflow-hidden bg-white", compact ? "h-[112px] sm:h-[136px]" : "aspect-[4/3]")}>
                {effectiveImage ? (
                  <Image
                    src={effectiveImage}
                    alt={isIllustrativeImage && illustrativeFallback ? illustrativeFallback.alt : product.name}
                    fill
                    className={cn("object-contain", compact ? "p-2.5 sm:p-3" : "p-5 transition-transform duration-500 group-hover:scale-105")}
                    onError={displayImage ? handleImageError : undefined}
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

            {/* Badges Overlay (left only, never overlapping brand header or favorite) */}
            {(product.featured || certificationBadge) ? (
              <div className={cn("absolute z-10 flex flex-col", compact ? "left-2 top-2 gap-1" : "left-3 top-3 gap-1.5")}>
                {product.featured && (
                  <span className={cn("inline-flex items-center rounded-md border border-blue-200 bg-blue-50 py-0.5 text-[9px] font-semibold uppercase text-blue-700", compact ? "px-1.5 leading-3" : "px-2 tracking-wider shadow-sm")}>
                    Destaque
                  </span>
                )}
                {certificationBadge}
              </div>
            ) : null}

            {/* Mandatory illustrative caption (W6) */}
            {isIllustrativeImage ? (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-2.5 py-1 sm:px-3">
                <span
                  data-testid="illustrative-image-badge"
                  className="text-[11px] font-medium leading-4 text-slate-500"
                >
                  Imagem ilustrativa
                </span>
              </div>
            ) : null}
          </div>

          {/* Content Section */}
          <CardContent className={cn("flex min-w-0 flex-grow flex-col", compact ? "gap-1.5 p-2.5 sm:p-3" : "gap-2 p-4 pt-3")}>
            {/* Category & Rating */}
            <div className={cn("flex min-w-0 items-start justify-between gap-1 text-[11px] text-slate-500", compact ? "font-medium leading-4" : "font-bold uppercase tracking-widest")}>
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
                className={cn(MARKETPLACE_UI.cardTitle, "text-slate-900", compact ? "line-clamp-2 min-h-[2.25rem] [overflow-wrap:anywhere]" : "line-clamp-2 min-h-[2.5rem]")}
              >
                {product.name}
              </h2>
            </Link>

            {/* Nominal Power highlight (W8) */}
            {nominalPowerLabel ? (
              <div
                data-testid="product-nominal-power"
                className="text-[17px] font-semibold leading-6 tracking-tight text-[#0A1E3F] tabular-nums sm:text-[20px] sm:leading-[26px]"
              >
                {nominalPowerLabel}
              </div>
            ) : null}

            {/* Compact technical attributes (W8) */}
            {cardTechnicalSpecs.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {cardTechnicalSpecs.map((spec) => (
                  <span
                    key={spec.key}
                    className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-slate-700"
                  >
                    {formatProductSpecificationValue(spec.value)}
                    {spec.value_unit ? ` ${spec.value_unit}` : ''}
                  </span>
                ))}
              </div>
            ) : null}

            {/* Supplier row (only when a real company exists) */}
            {product.company?.name ? (
              <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] font-medium text-slate-500">
                <span className="min-w-0 [overflow-wrap:anywhere]">{companyName}</span>
                {supplierBadge}
              </div>
            ) : null}

            {/* Price block — never emits Offer microdata when no commercial price exists (W5/W9) */}
            {priceAvailable ? (
              <div
                className={cn("mt-auto flex min-w-0 flex-col", compact ? "pt-1" : "pt-3")}
                itemProp="offers"
                itemScope
                itemType="https://schema.org/Offer"
              >
                <div className="flex items-baseline gap-1">
                  <meta itemProp="priceCurrency" content="BRL" />
                  <span itemProp="price" className={cn("font-semibold text-slate-900 tabular-nums", compact ? MARKETPLACE_UI.price + " [overflow-wrap:anywhere]" : "text-lg font-black")}>
                    {product.price_mode === 'starting_at' ? 'A partir de ' : ''}R$ {priceValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            ) : (
              <div className={cn("mt-auto flex min-w-0 flex-col", compact ? "pt-1" : "pt-2")}>
                <span className={cn("font-medium text-slate-500", compact ? "text-[11px]" : "text-xs")}>
                  {canRequestQuote ? 'Preço sob consulta' : 'Catálogo técnico'}
                </span>
              </div>
            )}
          </CardContent>

          {/* Footer Section - CTA */}
          <CardFooter className={cn("mt-auto flex-col items-stretch pt-0", compact ? "px-2 pb-2 sm:px-3 sm:pb-3" : "p-4 pt-0")}>
            <ProductComparisonToggle product={product} />
            <Button
              asChild
              className={cn("w-full border-slate-900 text-xs font-semibold", compact ? "min-h-11 h-auto whitespace-normal rounded-lg border bg-slate-900 px-1.5 py-1 text-center leading-4 text-white shadow-none transition-colors hover:bg-slate-700" : "h-10 rounded-xl border-2 bg-white text-slate-900 font-extrabold transition-all shadow-sm hover:bg-slate-900 hover:text-white")}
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
                {compact ? 'Ver detalhes' : canRequestQuote ? 'Ver Detalhes e Orçamento' : 'Ver Detalhes'}
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {includeStructuredData ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(ldJson).replace(/</g, '\\u003c') }}
          />
        ) : null}
      </article>

      {/* Quick View Modal */}
      <ProductQuickView product={product} open={quickViewOpen} onOpenChange={setQuickViewOpen} />
    </>
  );
}
