'use client';

import React from 'react';
import Link from 'next/link';
import { analyticsApi } from '@/lib/api-analytics';
import { track } from '@/lib/analytics/lazy';
import { getSessionId } from '@/lib/analytics/session';
import { getBannerAudienceKey } from '@/lib/banner-audience';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { discoveryCopy } from '@/lib/i18n/discovery-copy';
import { cn } from '@/lib/utils';
import { resolveBannerAspectRatio } from '@/lib/banners/aspect-ratio';
import {
  BANNER_PLACEMENT_ASPECT_RATIOS,
  getPlacementDisplaySpec,
  isSidebarPlacement,
} from '@/lib/banners/placements';
import { PremiumBannerCarousel } from '@/components/PremiumBannerCarousel';
import { BannerMedia } from '@/components/banners/BannerMedia';
import { SponsoredBadge } from '@/components/banners/SponsoredBadge';
import { BannerCreative } from '@/components/banners/BannerCreative';
import { HorizontalBannerCreative } from '@/components/banners/HorizontalBannerCreative';

export interface BannerData {
  id: number | string;
  delivery_id?: string | null;
  alt_text?: string | null;
  banner_type?: string;
  position?: string;
  image_url: string | null;
  image_mobile_url?: string | null;
  title: string;
  link?: string | null;
  link_url?: string | null;
  sponsored?: boolean;
  company_id?: number | null;
  width?: number | null;
  height?: number | null;
  headline?: string | null;
  subtitle?: string | null;
  cta_label?: string | null;
  cta_href?: string | null;
  cta_enabled?: boolean;
  cta_variant?: string;
  theme?: string;
  creative_mode?: 'photo_with_html' | 'image_only' | string;
  benefits?: string[] | null;
}

export interface BannerContainerProps {
  banners: BannerData[];
  position?: string;
  className?: string;
  priority?: boolean;
  page?: string;
  showDisclosure?: boolean;
  heroBackground?: boolean;
  presentation?: 'comparison-modal';
  fallback?: React.ReactNode;
}

function BannerImage({
  banner,
  sizes,
  priority,
  ambientBackground,
  fit,
  onMediaError,
  onMediaLoad,
}: {
  banner: BannerData;
  sizes: string;
  priority?: boolean;
  ambientBackground?: boolean;
  fit?: 'contain' | 'cover';
  onMediaError?: () => void;
  onMediaLoad?: () => void;
}) {
  if (!banner.image_url) {
    return null;
  }

  return (
    <BannerMedia
      src={banner.image_url}
      mobileSrc={banner.image_mobile_url}
      alt={banner.alt_text?.trim() || banner.title || 'Banner promocional'}
      priority={priority}
      sizes={sizes}
      quality={80}
      ambientBackground={ambientBackground}
      fit={fit}
      onMediaError={onMediaError}
      onMediaLoad={onMediaLoad}
      className="absolute inset-0"
    />
  );
}

export function BannerContainer({
  banners,
  position,
  className,
  priority = false,
  page,
  showDisclosure = false,
  heroBackground = false,
  presentation,
  fallback,
}: BannerContainerProps) {
  const { locale } = useLocale();
  const copy = discoveryCopy(locale);
  const isComparisonModal = presentation === 'comparison-modal';
  const containerRef = React.useRef<HTMLDivElement>(null);
  const viewedBannerIdsRef = React.useRef<Set<string>>(new Set());
  const impressionIdsRef = React.useRef<Map<string, string>>(new Map());
  const failedMediaBannerIdsRef = React.useRef<Set<number | string>>(new Set());
  const activeIndexRef = React.useRef(0);
  const containerVisibleRef = React.useRef(false);
  const [failedMediaIds, setFailedMediaIds] = React.useState<Set<number | string>>(new Set());
  const [readyHeroMedia, setReadyHeroMedia] = React.useState<string | null>(null);

  const createEventId = React.useCallback(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
      return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }, []);

  const handleMediaError = React.useCallback(
    (banner: BannerData) => {
      failedMediaBannerIdsRef.current.add(banner.id);
      setFailedMediaIds((prev) => {
        const next = new Set(prev);
        next.add(banner.id);
        return next;
      });
      track('banner_media_error', {
        banner_id: Number(banner.id),
        banner_position: position || banner.position || 'unknown',
        error: 'image_load_failed',
      });
    },
    [position]
  );

  const handleMediaLoad = React.useCallback(
    (banner: BannerData) => {
      if (heroBackground) setReadyHeroMedia(`${banner.id}:${banner.image_url}:${banner.image_mobile_url}`);
      track('banner_media_ready', {
        banner_id: Number(banner.id),
        banner_position: position || banner.position || 'unknown',
      });
    },
    [position, heroBackground]
  );

  // Filtra banners não renderizáveis na camada pública
  const displayBanners = React.useMemo(() => {
    if (!Array.isArray(banners)) return [];
    const eligible = banners.filter((b) => {
      if (heroBackground && (b.creative_mode !== 'photo_with_html' || !b.image_url?.trim())) return false;
      if (failedMediaIds.has(b.id) && (isComparisonModal || heroBackground || b.creative_mode !== 'photo_with_html')) {
        return false;
      }
      if (b.creative_mode === 'photo_with_html') {
        return Boolean(b.headline?.trim() || b.title?.trim() || b.image_url);
      }
      return Boolean(b.image_url && b.image_url.trim().length > 0);
    });
    return isComparisonModal ? eligible.slice(0, 1) : eligible;
  }, [banners, failedMediaIds, heroBackground, isComparisonModal]);
  const heroBanner = heroBackground ? displayBanners[0] : undefined;
  const heroReady = Boolean(heroBanner && readyHeroMedia === `${heroBanner.id}:${heroBanner.image_url}:${heroBanner.image_mobile_url}`);

  const trackBannerView = React.useCallback(
    (banner: BannerData) => {
      const bannerId = Number(banner.id);
      if (!Number.isFinite(bannerId)) return;

      // GAP-02 / A09: Não registrar impressão publicitária de criativo cuja mídia falhou
      if (failedMediaBannerIdsRef.current.has(banner.id) && banner.creative_mode !== 'photo_with_html') {
        return;
      }

      const placement = position || banner.position || 'unknown';
      const eventKey = `${bannerId}:view:${placement}`;
      if (viewedBannerIdsRef.current.has(eventKey)) return;
      viewedBannerIdsRef.current.add(eventKey);
      const impressionKey = `${bannerId}:${placement}`;
      const impressionInstanceId = impressionIdsRef.current.get(impressionKey) || createEventId();
      impressionIdsRef.current.set(impressionKey, impressionInstanceId);

      analyticsApi.trackBannerEvent({
        banner_id: bannerId,
        company_id: banner.company_id || undefined,
        event_type: 'impression',
        impression_instance_id: impressionInstanceId,
        delivery_id: banner.delivery_id || undefined,
        metadata: {
          title: banner.title,
          position: position || banner.position,
          link: banner.cta_href || banner.link_url || banner.link || null,
          page,
          sponsored: Boolean(banner.sponsored),
          audience_key: getBannerAudienceKey(),
        },
        tracked_at: new Date().toISOString(),
      });

      track('banner_view', {
        banner_id: bannerId,
        banner_title: banner.title,
        banner_position: placement,
        element_type: 'banner',
        action_type: 'view',
        slot: placement,
        impression_stage: 'viewable_impression',
        occurrence_key: `banner_impression:${getSessionId()}:${bannerId}:${placement}`,
        page,
        sponsored: Boolean(banner.sponsored),
      }, {
        critical: true,
        occurrenceKey: `banner_impression:${getSessionId()}:${bannerId}:${placement}`,
        dedupeTtlMs: 24 * 60 * 60 * 1000,
      });
    },
    [createEventId, page, position]
  );

  const trackBannerClick = React.useCallback(
    (banner: BannerData, sharedClickId?: string) => {
      const bannerId = Number(banner.id);
      if (!Number.isFinite(bannerId)) return;

      const destinationUrl = banner.cta_href || banner.link_url || banner.link || null;
      const placement = position || banner.position || 'unknown';
      const clickInstanceId = sharedClickId || createEventId();

      void analyticsApi.trackBannerEvent({
        banner_id: bannerId,
        company_id: banner.company_id || undefined,
        event_type: 'click',
        click_instance_id: clickInstanceId,
        delivery_id: banner.delivery_id || undefined,
        metadata: {
          title: banner.title,
          position: placement,
          destination_url: destinationUrl,
          page,
          sponsored: Boolean(banner.sponsored),
          audience_key: getBannerAudienceKey(),
        },
        tracked_at: new Date().toISOString(),
      });

      track('banner_click', {
        banner_id: bannerId,
        banner_title: banner.title,
        banner_position: placement,
        element_type: 'banner',
        action_type: 'click',
        destination_url: destinationUrl,
        page,
        sponsored: Boolean(banner.sponsored),
        delivery_id: banner.delivery_id || undefined,
      });
    },
    [createEventId, page, position]
  );

  const trackActiveBannerView = React.useCallback(() => {
    if (!containerVisibleRef.current) return;
    const activeBanner = displayBanners[activeIndexRef.current];
    if (activeBanner) trackBannerView(activeBanner);
  }, [displayBanners, trackBannerView]);

  React.useEffect(() => {
    containerVisibleRef.current = false;
    const node = containerRef.current;
    if (!node || displayBanners.length === 0 || (heroBackground && !heroReady)) return;

    if (typeof IntersectionObserver === 'undefined') {
      containerVisibleRef.current = true;
      trackActiveBannerView();
      return;
    }

    let viewTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const isViewable = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5);
        if (!isViewable) {
          if (viewTimer) clearTimeout(viewTimer);
          viewTimer = null;
          return;
        }

        if (!viewTimer) {
          viewTimer = setTimeout(() => {
            containerVisibleRef.current = true;
            trackActiveBannerView();
            observer.disconnect();
          }, 1000);
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (viewTimer) clearTimeout(viewTimer);
    };
  }, [displayBanners, trackActiveBannerView, heroBackground, heroReady]);

  if (displayBanners.length === 0) {
    return isComparisonModal && fallback ? <>{fallback}</> : null;
  }

  if (heroBanner && heroBanner.image_url) {
    return (
      <div ref={containerRef} data-testid="products-hero-campaign" className="absolute inset-0 pointer-events-none">
        <div className={cn("absolute inset-0 overflow-hidden transition-opacity motion-reduce:transition-none", heroReady ? "opacity-100" : "opacity-0")} aria-hidden="true">
          <BannerMedia key={`${heroBanner.id}:${heroBanner.image_url}:${heroBanner.image_mobile_url}`}
            src={heroBanner.image_url} mobileSrc={heroBanner.image_mobile_url} alt=""
            sizes="100vw" fit="cover" position="right center" quality={80} priority={priority}
            className="absolute inset-0"
            onMediaLoad={() => handleMediaLoad(heroBanner)}
            onMediaError={() => handleMediaError(heroBanner)}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#081a32]/95 via-[#081a32]/85 to-[#081a32]/55 lg:bg-gradient-to-r lg:from-[#081a32] lg:via-[#081a32]/90 lg:to-[#081a32]/10" />
        </div>
        {heroReady && (
          <div className="absolute inset-x-4 bottom-3 z-20 mx-auto flex max-w-[1392px] justify-end sm:inset-x-6 lg:bottom-7">
            {heroBanner.cta_enabled !== false && (heroBanner.link_url || heroBanner.link || heroBanner.cta_href) ? (
              <Link href={`/api/v1/banner_clicks/${heroBanner.id}`} target="_blank" prefetch={false}
                rel="sponsored nofollow noopener noreferrer"
                className="pointer-events-auto flex min-h-[44px] max-w-full flex-col items-end justify-center gap-1 rounded-lg bg-[#081a32]/90 px-3 py-2 text-xs font-semibold text-white underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-white lg:max-w-[38%] lg:items-start lg:px-4"
                aria-label={`${copy.campaignAction}: ${heroBanner.title}`}
                onClick={event => {
                  const clickId = createEventId();
                  const params = new URLSearchParams({ click_instance_id: clickId });
                  if (heroBanner.delivery_id) params.set('delivery_id', heroBanner.delivery_id);
                  event.currentTarget.setAttribute('href', `/api/v1/banner_clicks/${heroBanner.id}?${params}`);
                  trackBannerClick(heroBanner, clickId);
                }}>
                {heroBanner.sponsored && <SponsoredBadge inline label={copy.sponsored} />}
                <span className="hidden break-words text-lg leading-tight lg:line-clamp-2">{heroBanner.headline?.trim() || heroBanner.title}</span>
                <span className="hidden break-words text-xs font-normal text-slate-200 lg:line-clamp-2">{heroBanner.subtitle}</span>
                <span className="flex max-w-full items-center gap-1"><span className="truncate">{heroBanner.cta_label?.trim() || copy.campaignAction}</span> <span aria-hidden="true">↗</span></span>
              </Link>
            ) : heroBanner.sponsored ? <SponsoredBadge inline label={copy.sponsored} /> : null}
          </div>
        )}
      </div>
    );
  }

  // Disclosure belongs to the media-aware renderer. On media failure the
  // creative disappears, so the "Publicidade" label must disappear with it.
  const withDisclosure = (creative: React.ReactNode) => {
    if (!showDisclosure) return creative;
    return (
      <section aria-label={copy.advertising} className={cn('space-y-2.5', isComparisonModal && 'min-w-0', className)}>
        <div className="flex items-center justify-between px-0.5 text-[10px] font-semibold tracking-wide">
          <span className="uppercase text-[#475569]">{copy.advertising}</span>
          <span className="text-[#64748b]">
            {displayBanners.some((banner) => banner.sponsored) ? copy.sponsored : copy.institutional}
          </span>
        </div>
        {creative}
      </section>
    );
  };

  try {
    const displaySpec = position ? getPlacementDisplaySpec(position) : undefined;
    const isCompaniesTop = position === 'companies_top';
    const isCompactControls = position ? [
      'company_profile_about_inline',
      'home_top',
      'search_mid',
      'companies_footer',
      'article_footer_cta',
      'compare_page_inline',
      'compare_page_bottom',
      'companies_top',
      'categories_top',
      'search_top',
      'navbar',
      'financing_simulator_micro_banner',
      'compare_page_top'
    ].includes(position) : false;

    const getSizes = (pos?: string) => {
      if (isComparisonModal) return '(max-width: 639px) 100vw, (max-width: 1023px) 90vw, 960px';
      switch (pos) {
        // O anúncio da Brand Page é visível na PWA e ocupa até 300px.
        // sizes=0px faz o next/image baixar uma variante minúscula e ampliá-la (blur).
        case 'company_profile_sidebar_sponsored':
          return '300px';
        case 'companies_right_rail':
        case 'categories_right_rail':
        case 'compare_page_sidebar':
        case 'company_access_sidebar':
          return '(max-width: 1023px) 0px, 300px';
        case 'categories_filter_sidebar':
          return '(max-width: 1023px) 0px, 280px';
        case 'sidebar':
          return '(max-width: 1023px) 100vw, 300px';
        case 'navbar':
          return '(max-width: 640px) 100vw, 200px';
        case 'compare_hero':
          return '(max-width: 767px) 100vw, 600px';
        case 'search_mid':
        case 'search_top':
        case 'categories_top':
        case 'companies_footer':
        case 'article_footer_cta':
        default:
          return '(max-width: 640px) 100vw, (max-width: 1280px) 90vw, 1200px';
      }
    };

    // A geometria é definida pelo placement; creative_mode define apenas a composição interna.
    const isSidebar = isSidebarPlacement(position);

    // Placements laterais (1:2) nunca usam fundo desfocado: evita faixa azul acima/abaixo da arte.
    const ambientBackground = isSidebar || isComparisonModal ? false : displaySpec?.ambientBackground;

    // Caso de card lateral único: renderiza diretamente o BannerCreative sem controles redundantes de carrossel
    // Restrito a placements laterais: nunca aplicar o card de 300px em placements horizontais.
    if (
      displayBanners.length === 1 &&
      isSidebar &&
      (position === 'compare_page_sidebar' ||
       position === 'company_access_sidebar' ||
       displayBanners[0].creative_mode === 'photo_with_html')
    ) {
      const singleBanner = displayBanners[0];
      return withDisclosure(
        <div
          ref={containerRef}
          className={cn('m-0 w-full min-w-0 max-w-[300px] mx-auto p-0', !showDisclosure && className)}
          style={singleBanner.creative_mode === 'photo_with_html'
            ? undefined
            : { aspectRatio: resolveBannerAspectRatio({
                position,
                sourcePosition: singleBanner.position,
                width: singleBanner.width,
                height: singleBanner.height,
              }) }}
        >
          <BannerCreative
            banner={singleBanner}
            priority={priority}
            sizes={getSizes(position)}
            ambientBackground={ambientBackground}
            onMediaError={() => handleMediaError(singleBanner)}
            onMediaLoad={() => handleMediaLoad(singleBanner)}
            onBannerClick={() => trackBannerClick(singleBanner)}
          />
        </div>
      );
    }

    const renderBannerContent = (banner: BannerData, isPriority = false) => (
      <>
        <BannerImage
          banner={banner}
          priority={isPriority}
          sizes={getSizes(position)}
          ambientBackground={ambientBackground}
          fit={isComparisonModal ? 'contain' : displaySpec?.fit || (banner.sponsored ? 'cover' : 'contain')}
          onMediaError={() => handleMediaError(banner)}
          onMediaLoad={() => handleMediaLoad(banner)}
        />
        {banner.sponsored && !isCompaniesTop && !(isComparisonModal && showDisclosure) && !(position === 'products_hero' && showDisclosure) && <SponsoredBadge />}
      </>
    );

    const renderBannerItem = (banner: BannerData, isPriority = false) => {
      const isEditorialCreative = banner.creative_mode === 'photo_with_html';

      // Placement horizontal com conteúdo editorial cadastrado: card horizontal em 100% da largura.
      if (!isSidebar && isEditorialCreative && (banner.headline?.trim() || banner.subtitle?.trim() ||
        (isComparisonModal && !banner.image_url && banner.title?.trim()))) {
        return (
          <HorizontalBannerCreative
            compact={isCompaniesTop || isComparisonModal}
            mediaFit={isComparisonModal ? 'contain' : undefined}
            banner={banner}
            priority={isPriority}
            sizes={getSizes(position)}
            ambientBackground={ambientBackground}
            onMediaError={() => handleMediaError(banner)}
            onMediaLoad={() => handleMediaLoad(banner)}
            onBannerClick={() => trackBannerClick(banner)}
          />
        );
      }

      // Placement lateral: mantém os criativos de sidebar (300px).
      if (isSidebar && isEditorialCreative && (banner.headline || banner.title)) {
        return (
          <BannerCreative
            banner={banner}
            priority={isPriority}
            sizes={getSizes(position)}
            ambientBackground={ambientBackground}
            onMediaError={() => handleMediaError(banner)}
            onMediaLoad={() => handleMediaLoad(banner)}
            onBannerClick={() => trackBannerClick(banner)}
            className="w-full h-full"
          />
        );
      }

      return (
        <div className={cn("w-full h-full bg-muted/20", isCompaniesTop ? "absolute inset-0" : "relative")}>
          {banner.link_url || banner.link ? (
            <Link
              href={`/api/v1/banner_clicks/${banner.id}`}
              prefetch={false}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              aria-label={
                banner.sponsored
                  ? `${copy.sponsored}: ${banner.alt_text?.trim() || banner.title || 'Abrir anúncio'}`
                  : banner.alt_text?.trim() || banner.title || 'Abrir anúncio'
              }
              onClick={() => trackBannerClick(banner)}
            >
              {renderBannerContent(banner, isPriority)}
            </Link>
          ) : (
            renderBannerContent(banner, isPriority)
          )}
        </div>
      );
    };

    // The dialog is not a page-sized carousel. Its disclosure and artwork have independent
    // geometry, and editorial copy can grow naturally without clipping.
    if (isComparisonModal) {
      const banner = displayBanners[0];
      const editorial = banner.creative_mode === 'photo_with_html' &&
        Boolean(banner.headline?.trim() || banner.subtitle?.trim() || (!banner.image_url && banner.title?.trim()));
      return withDisclosure(
        <div
          ref={containerRef}
          key={banner.id}
          data-testid="comparison-modal-banner-frame"
          className={cn('w-full min-w-0 rounded-lg bg-white sm:rounded-xl', !showDisclosure && className)}
        >
          <div
            data-testid="comparison-modal-banner-artwork"
            className={cn(
              'relative w-full min-w-0 rounded-lg bg-slate-50 sm:rounded-xl',
              editorial ? 'min-h-[74px]' : 'aspect-[4/1] overflow-hidden md:aspect-[6/1] lg:aspect-[15/2]'
            )}
          >
            {renderBannerItem(banner, priority)}
          </div>
        </div>
      );
    }

    const items = displayBanners.map((banner, idx) => {
      const creative = renderBannerItem(banner, priority && idx === 0);
      if (!isCompaniesTop) return creative;

      const editorial = banner.creative_mode === 'photo_with_html' &&
        Boolean(banner.headline?.trim() || banner.subtitle?.trim());

      return (
        <div data-testid="companies-top-banner-frame" className="w-full min-w-0 overflow-hidden rounded-lg bg-white">
          <div data-testid="companies-top-banner-disclosure" className="flex h-5 items-center justify-end px-2">
            {banner.sponsored && <SponsoredBadge inline />}
          </div>
          <div data-testid="companies-top-banner-artwork" className={cn(
            'relative w-full min-w-0 overflow-hidden bg-slate-50',
            editorial ? 'min-h-[74px]' : displaySpec?.aspectRatioClass
          )}>
            {creative}
          </div>
        </div>
      );
    });

    const aspectRatios = displaySpec?.aspectRatioClass
      ? undefined
      : displayBanners.map((banner) =>
          resolveBannerAspectRatio({
            position,
            sourcePosition: banner.position,
            width: banner.width,
            height: banner.height,
          })
        );

    return withDisclosure(
      <div
        ref={containerRef}
        className={cn(
          'm-0 w-full min-w-0 overflow-hidden p-0',
          isSidebar ? 'max-w-full' : 'max-w-none',
          !showDisclosure && className
        )}
      >
        <PremiumBannerCarousel
          items={items}
          aspectRatios={aspectRatios}
          aspectRatio={isCompaniesTop ? '' : displaySpec?.aspectRatioClass || BANNER_PLACEMENT_ASPECT_RATIOS[position || '']}
          className={isCompaniesTop ? 'rounded-none shadow-none hover:shadow-none' : undefined}
          controlsBelow={isCompaniesTop}
          autoplayDelay={4000}
          onActiveIndexChange={(index) => {
            activeIndexRef.current = index;
            trackActiveBannerView();
          }}
          compactControls={isCompactControls}
        />
      </div>
    );
  } catch (error) {
    console.error('[BannerContainer] Error rendering banners:', error);
    return null;
  }
}
