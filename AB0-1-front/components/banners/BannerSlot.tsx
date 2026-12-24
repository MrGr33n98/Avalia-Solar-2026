'use client';

import React from 'react';
import { useBannersQuery } from '@/hooks/useBannersQuery';
import { BannerContainer } from '@/components/BannerContainer';
import { resolveBannerAspectRatio } from '@/lib/banners/aspect-ratio';
import { getPlacementDisplaySpec } from '@/lib/banners/placements';
import { normalizeBannerImageUrl } from '@/lib/banners/url';
import { cn } from '@/lib/utils';
import type { Banner } from '@/lib/api-banner-types';

const COMPARISON_MODAL_CANDIDATE_LIMIT = 8;

function positiveCategoryId(value: unknown): number | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function targetCategoryIds(banner: Banner): number[] {
  return [banner.category_id, ...(Array.isArray(banner.category_ids) ? banner.category_ids : [])]
    .map(positiveCategoryId).filter((id): id is number => id !== undefined);
}

function comparisonCampaignPriority(banner: Banner): number {
  // Keep server rotation within each tier; paid relevant, paid global, then institutional.
  return (banner.sponsored ? 0 : 2) + (targetCategoryIds(banner).length ? 0 : 1);
}

interface BannerSlotProps {
  placement: string;
  /** Explicitly permitted alternate inventory; primary placement is always preferred. */
  fallbackPositions?: string[];
  /** Targeting comes from the visible location selection, never inferred from company ID. */
  state?: string;
  city?: string;
  /** Surface for click/impression analytics; delivery retains the actual campaign placement. */
  page?: string;
  /** Render the disclosure only with an eligible banner; no empty ad shell. */
  showDisclosure?: boolean;
  className?: string;
  fallback?: React.ReactNode;
  limit?: number;
  priority?: boolean;
  lazy?: boolean;
  companyId?: number;
  categoryId?: number;
  blockCompetitors?: boolean;
  showLoadingSkeleton?: boolean;
  /** Split one delivered campaign by creative format, never by paid status. */
  creativeSurface?: 'background' | 'legacy';
  /** Visual contract only; campaign placement and delivery identity remain unchanged. */
  presentation?: 'comparison-modal';
}

export function BannerSlot({
  placement,
  fallbackPositions,
  state,
  city,
  page,
  showDisclosure = false,
  className,
  fallback,
  limit = 3,
  priority = false,
  lazy,
  companyId,
  categoryId,
  blockCompetitors = false,
  showLoadingSkeleton = true,
  creativeSurface,
  presentation,
}: BannerSlotProps) {
  // Banners que estão comprovadamente no topo da tela carregam imediatamente (e.g. hero)
  const isTopPlacement =
    priority ||
    placement.startsWith('hero_') ||
    placement === 'categories_top' ||
    placement === 'home_top';

  const shouldLazyLoad = lazy ?? !isTopPlacement;
  const isComparisonModal = presentation === 'comparison-modal';
  const candidateLimit = isComparisonModal ? Math.max(limit, COMPARISON_MODAL_CANDIDATE_LIMIT) : limit;
  const normalizedCategoryId = isComparisonModal ? positiveCategoryId(categoryId) : categoryId;

  const containerRef = React.useRef<HTMLDivElement>(null);
  const [inView, setInView] = React.useState(!shouldLazyLoad);

  React.useEffect(() => {
    if (!shouldLazyLoad || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const element = containerRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [shouldLazyLoad, inView]);

  const {
    data: banners,
    isLoading,
    error,
  } = useBannersQuery({
    position: placement,
    fallbackPositions,
    state,
    city,
    limit: candidateLimit,
    category_id: normalizedCategoryId,
    company_id: companyId,
    profile_company_id: companyId,
    block_competitors: blockCompetitors,
    enabled: inView,
  });

  const displaySpec = getPlacementDisplaySpec(placement);

  // Se ainda não estiver próximo da viewport, reserva apenas o marcador para o observer
  if (!inView) {
    return (
      <div
        ref={containerRef}
        className={cn('w-full', className)}
        style={{ minHeight: '1px' }}
      />
    );
  }

  // Renderiza um skeleton discreto e translúcido durante o carregamento (sem spinner agressivo)
  if (isLoading) {
    if (!showLoadingSkeleton) {
      return !isComparisonModal && fallback ? <>{fallback}</> : null;
    }
    return (
      <div ref={containerRef} className={cn('w-full py-2', className)}>
        <div
          className={cn(
            'w-full rounded-2xl border border-slate-100/60 bg-slate-100/50 animate-pulse',
            displaySpec?.aspectRatioClass || 'mb-[26px] md:mb-0'
          )}
          style={displaySpec?.aspectRatioClass ? undefined : { aspectRatio: resolveBannerAspectRatio({ position: placement }) }}
        />
      </div>
    );
  }

  // GAP-01 / GAP-03: Filtra anúncios sem arte pública renderizável
  const allowedPositions = new Set([placement, ...(fallbackPositions || [])]);
  const renderableBanners = (banners || []).filter((b) => {
    // Defence in depth: only placements explicitly requested by this component.
    if (b.position && !allowedPositions.has(b.position)) return false;
    if (isComparisonModal) {
      const targets = targetCategoryIds(b);
      // Unknown or mixed product categories may receive only untargeted campaigns.
      if (targets.length > 0 && !targets.some(id => id === normalizedCategoryId)) return false;
    }
    const isEditorial =
      b.creative_mode === 'photo_with_html' &&
      Boolean(b.headline?.trim() || b.title?.trim() || b.image_url);
    const hasImage = Boolean(b.image_url && b.image_url.trim().length > 0);
    return isEditorial || hasImage;
  });

  let finalBanners = renderableBanners;

  if (blockCompetitors && companyId) {
    finalBanners = finalBanners.filter(
      (b) => b.company_id === null || b.company_id === undefined || b.company_id === companyId
    );
  }

  // Filter and rank before selecting the visible modal campaign. Keep bounded alternatives
  // for media failures; the renderer displays only one at a time.
  if (isComparisonModal) {
    finalBanners = [...finalBanners].sort((a, b) => comparisonCampaignPriority(a) - comparisonCampaignPriority(b));
  } else {
    finalBanners = finalBanners.slice(0, limit);
  }
  if (creativeSurface) {
    finalBanners = finalBanners.filter(banner => {
      const background = banner.creative_mode === 'photo_with_html' && Boolean(normalizeBannerImageUrl(banner.image_url));
      return creativeSurface === 'background' ? background : !background;
    });
  }
  if (isComparisonModal) finalBanners = finalBanners.slice(0, candidateLimit);
  // Se houver erros na API ou não houver banners elegíveis com arte renderizável
  if (error || finalBanners.length === 0) {
    return fallback ? <>{fallback}</> : null;
  }

  // Adapter seguro para mapear chaves completas e evitar erros TypeScript no build de produção
  const formattedBanners = finalBanners.map((b) => ({
    id: b.id,
    delivery_id: b.delivery_id ?? null,
    alt_text: b.alt_text ?? null,
    banner_type: b.banner_type,
    position: b.position,
    image_url: normalizeBannerImageUrl(b.image_url),
    image_mobile_url: normalizeBannerImageUrl(b.image_mobile_url),
    title: b.title,
    link: b.link ?? null,
    link_url: b.link_url ?? null,
    sponsored: b.sponsored,
    company_id: b.company_id,
    width: b.width,
    height: b.height,
    headline: b.headline ?? null,
    subtitle: b.subtitle ?? null,
    cta_label: b.cta_label ?? null,
    cta_href: b.cta_href ?? null,
    cta_enabled: b.cta_enabled ?? true,
    cta_variant: b.cta_variant ?? 'outline',
    theme: b.theme ?? 'light',
    creative_mode: b.creative_mode ?? 'image_only',
    benefits: b.benefits ?? null,
  }));

  // Reused 300×600 inventory must retain its own aspect ratio and delivery identity.
  // The page metadata distinguishes an impression on select-company from a profile view.
  const deliveredPosition = finalBanners[0]?.position &&
    allowedPositions.has(finalBanners[0].position)
    ? finalBanners[0].position
    : placement;

  return (
    <BannerContainer
      banners={formattedBanners}
      position={deliveredPosition}
      priority={priority}
      page={page || (placement.startsWith('compare_') ? 'compare' : undefined)}
      className={className}
      showDisclosure={showDisclosure}
      heroBackground={creativeSurface === 'background'}
      presentation={presentation}
      fallback={isComparisonModal ? fallback : undefined}
    />
  );
}
