'use client';

import { useMemo, useState } from 'react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { COMPANY_PROFILE_COPY } from '@/lib/i18n/company-profile-copy';
import Link from 'next/link';
import { ReactNode } from 'react';
import { MapPin, Star, Truck, Calendar, Globe, ExternalLink, Heart, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { OptimizedImage } from '@/components/ui/optimized-image';
import { Company } from '@/lib/api';
import Image from 'next/image';
import { getFullImageUrl } from '@/utils/image';
import { useFavorites } from '@/hooks/useFavorites';
import { track } from '@/lib/analytics/lazy';
import { cn } from '@/lib/utils';
import { buildCompanySubPath } from '@/lib/slug';

import CompanyViewCounter from './CompanyViewCounter';
import { CompanyVerifiedBadge } from '@/components/company/CompanyVerifiedBadge';

interface CompanyIdentityCardProps {
  company: Company;
  companyStats: {
    rating: string;
    reviewCount: number;
  };
  logoUrl: string | null;
  logoError: boolean;
  setLogoError: (error: boolean) => void;
  children?: ReactNode;
  compareControl?: ReactNode;
}

export default function CompanyIdentityCard({
  company,
  companyStats,
  logoUrl,
  logoError,
  setLogoError,
  children,
  compareControl,
}: CompanyIdentityCardProps) {
  const { locale } = useLocale();
  const copy = COMPANY_PROFILE_COPY[locale];
  const [badgeImageError, setBadgeImageError] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const companyIdNum = Number(company.id);
  const isFav = isFavorite(companyIdNum);
  const reviewPath = buildCompanySubPath(company.slug, company.name, 'review', company.id);

  const handleToggleFavorite = () => {
    track('company_favorite_click', {
      company_id: company.id,
      company_name: company.name,
      action: isFav ? 'remove' : 'add',
    });
    toggleFavorite(companyIdNum);
    if (isFav) {
      toast.info('Empresa removida dos favoritos.');
    } else {
      toast.success('Empresa adicionada aos favoritos!');
    }
  };

  const handleShare = async () => {
    track('company_share_click', {
      company_id: company.id,
      company_name: company.name,
      element_type: 'button',
      action_type: 'click',
    });
    setIsSharing(true);
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: company.name,
          text: company.description,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Link copiado para a área de transferência!');
      }
    } catch (error) {
      console.error('Error sharing:', error);
    } finally {
      setIsSharing(false);
    }
  };
  const hasLogo = Boolean(logoUrl) && !logoError;
  const locationLabel = [company.city, company.state].filter(Boolean).join(', ');

  const companyBadges = Array.isArray(company.badges) ? company.badges : [];
  const badgeToRender = companyBadges.find((b) => b && b.image_url);
  const badgeImageUrl = badgeToRender?.image_url ? getFullImageUrl(badgeToRender.image_url) : null;

  const initialLetter = useMemo(() => {
    return company.name ? company.name.charAt(0).toUpperCase() : 'A';
  }, [company.name]);

  const companyNameParts = useMemo(() => {
    const normalizedName = company.name.trim().replace(/\s+/g, ' ');
    const lastSpaceIndex = normalizedName.lastIndexOf(' ');

    if (lastSpaceIndex === -1) {
      return { prefix: '', lastWord: normalizedName };
    }

    return {
      prefix: normalizedName.slice(0, lastSpaceIndex),
      lastWord: normalizedName.slice(lastSpaceIndex + 1),
    };
  }, [company.name]);

  const isVerified = Boolean(
    company.verified || company.trust?.verification_status === 'verified'
  );


  const cleanWebsite = useMemo(() => {
    if (!company.website) return null;
    return company.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }, [company.website]);

  const websiteHref = useMemo(() => {
    if (!company.website) return undefined;
    return company.website.startsWith('http') ? company.website : `https://${company.website}`;
  }, [company.website]);

  const coverageLabel = useMemo(() => {
    const extCompany = company as unknown as {
      coverage_national?: boolean;
      coverage_states?: string[] | string;
      coverage_cities?: string[] | string;
    };
    const serviceAreas = company.service_areas || [];
    const national = serviceAreas.some((area) => area.coverage_type === 'national') || Boolean(extCompany.coverage_national);
    if (national) return copy.national;

    const statesList: string[] = Array.isArray(extCompany.coverage_states)
      ? extCompany.coverage_states
      : typeof extCompany.coverage_states === 'string'
      ? [extCompany.coverage_states]
      : serviceAreas.filter((a) => a.coverage_type === 'state').map((a) => a.state_code).filter((s): s is string => Boolean(s));

    if (statesList.length > 0) return copy.serves.replace('{value}', statesList.slice(0, 3).join(', '));

    const citiesList: string[] = Array.isArray(extCompany.coverage_cities)
      ? extCompany.coverage_cities
      : typeof extCompany.coverage_cities === 'string'
      ? [extCompany.coverage_cities]
      : serviceAreas.filter((a) => a.coverage_type === 'city').map((a) => a.city_name).filter((c): c is string => Boolean(c));

    if (citiesList.length > 0) return copy.serves.replace('{value}', citiesList.slice(0, 2).join(', '));
    if (company.city && company.state) return 'Atuação regional';
    return null;
  }, [copy, company]);

  const numericRating = Number.parseFloat(companyStats.rating);
  const hasReviews = companyStats.reviewCount > 0;
  const ratingFormatted =
    hasReviews && !Number.isNaN(numericRating) && numericRating > 0 ? numericRating.toFixed(1) : null;

  return (
    <section
      id="company-identity-card"
      aria-label="Card da empresa com ações"
      className="relative overflow-visible bg-white px-3 py-2 min-[412px]:px-3.5 sm:px-5 sm:py-3.5 lg:px-6 lg:py-4"
    >
      {/* Silhueta com Curva Côncava na Shelf da Logo/Nome (Estilo WEG) */}
      <div className="pointer-events-none absolute -top-6 left-0 z-20 hidden h-6 lg:flex lg:items-end px-6">
        <div className="flex items-end">
          <div className="h-6 w-44 bg-white rounded-tl-2xl" />
          <svg viewBox="0 0 36 24" className="h-6 w-9 text-white fill-current shrink-0" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 0,0 C 18,0 18,24 36,24 L 0,24 Z" />
          </svg>
        </div>
      </div>

      {/* Linha Principal de Identidade: Logo + Nome/Badges (Esquerda) + Ações (Direita) */}
      <div className="flex w-full flex-row items-start justify-between gap-2 md:flex-col md:gap-1.5 lg:flex-row lg:gap-4">
        {/* Lado Esquerdo: Logo + Nome + Badges */}
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4 lg:gap-5">
          {/* Box da Logo (Overlapping no Banner) - Moldura única de 2px e 62px mobile */}
          <div className="relative shrink-0 -mt-6 sm:-mt-9 lg:-mt-12 overflow-visible z-30">
            <div className="relative h-[62px] w-[62px] max-[359px]:h-[52px] max-[359px]:w-[52px] sm:h-[84px] sm:w-[84px] lg:h-[96px] lg:w-[96px] overflow-hidden rounded-[14px] border-2 border-white bg-white shadow-sm flex items-center justify-center">
              {hasLogo ? (
                <OptimizedImage
                  src={logoUrl!}
                  alt={company.name}
                  fill
                  priority
                  imageContext="company-logo"
                  entityName={company.name}
                  locationLabel={locationLabel}
                  objectFit="contain"
                  className="object-contain p-0"
                  containerClassName="absolute inset-0 h-full w-full"
                  fallbackSrc="/images/logo-placeholder.svg"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <div className="flex h-full w-full select-none items-center justify-center rounded-[12px] bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-black text-white sm:text-2xl">
                  {initialLetter}
                </div>
              )}
            </div>
            {badgeImageUrl && !badgeImageError && (
              <div
                className="pointer-events-none absolute left-0 top-0 z-40 h-8 w-7 -translate-x-[18%] -translate-y-[28%] overflow-visible bg-transparent drop-shadow-[0_2px_4px_rgba(15,23,42,0.25)] sm:h-10 sm:w-8"
                title={badgeToRender?.name || 'Selo de conquista'}
              >
                <Image
                  src={badgeImageUrl}
                  alt={badgeToRender?.name || 'Selo'}
                  fill
                  className="object-contain bg-transparent"
                  sizes="(max-width: 640px) 28px, 36px"
                  unoptimized
                  onError={() => setBadgeImageError(true)}
                />
              </div>
            )}
          </div>

          {/* Mobile/PWA: name and fixed quick actions share the first row.
              The name is the only shrinking item; desktop keeps multiline names. */}
          <div className="flex min-h-11 min-w-0 flex-1 items-center pt-0.5 sm:pt-1.5 md:block md:min-h-0">
            <div className="min-w-0 max-w-full">
              <h1
                data-testid="company-name"
                title={company.name}
                aria-label={company.name}
                className="flex min-w-0 max-w-full items-center text-lg font-extrabold leading-tight tracking-tight text-slate-950 sm:text-2xl md:block md:break-words"
              >
                <span
                  data-testid="company-name-text"
                  className="min-w-0 truncate md:inline md:overflow-visible md:whitespace-normal md:break-words"
                >
                  {companyNameParts.prefix ? `${companyNameParts.prefix} ` : null}
                  <span data-testid="company-name-tail" className="inline">
                    {companyNameParts.lastWord}
                    {isVerified ? '\u00a0' : null}
                  </span>
                </span>
                {isVerified && (
                  <span className="inline-flex shrink-0 items-center md:inline">
                    <CompanyVerifiedBadge
                      size="lg"
                      triggerClassName="relative !min-h-0 !min-w-0 align-baseline after:absolute after:-inset-3 after:content-['']"
                    />
                  </span>
                )}
              </h1>
            </div>
          </div>
        </div>


        {/* Mobile: ícones na primeira linha e Comparar abaixo, à direita. Desktop mantém a ordem anterior. */}
        <div
          data-testid="company-quick-actions"
          className="ml-auto flex w-auto shrink-0 flex-col-reverse items-end gap-1 pt-0.5 sm:gap-1.5 md:w-full md:flex-row md:items-center md:justify-end lg:w-auto lg:pt-1.5"
        >
          {compareControl && (
            <div data-testid="company-compare-action" className="ml-auto flex min-w-0 shrink-0 items-center md:ml-0">
              {compareControl}
            </div>
          )}
          <div data-testid="company-quick-icon-actions" className="flex shrink-0 items-center gap-0 md:gap-1.5">
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-label={isFav ? copy.remove : copy.favorite}
              title={isFav ? copy.remove : copy.favorite}
              className="group inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl md:h-11 md:w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-[9px] border transition-colors md:h-9 md:w-9 md:rounded-xl',
                isFav
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : 'border-slate-200/90 bg-white text-slate-700 group-hover:border-slate-300 group-hover:bg-slate-50'
              )}>
                <Heart className={cn('h-3.5 w-3.5 md:h-[17px] md:w-[17px]', isFav ? 'fill-current text-red-600' : 'text-slate-600')} aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              aria-label={copy.share}
              title={copy.share}
              className="group inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl md:h-11 md:w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[9px] border border-slate-200/90 md:h-9 md:w-9 md:rounded-xl bg-white text-slate-700 transition-colors group-hover:border-slate-300 group-hover:bg-slate-50">
                <Share2 className="h-3.5 w-3.5 md:h-[17px] md:w-[17px] text-slate-600" aria-hidden="true" />
              </span>
            </button>
            <Link
              href={reviewPath}
              aria-label={`Avaliar empresa: ${company.name}`}
              title={`Avaliar empresa: ${company.name}`}
              data-testid="company-review-star"
              className="group inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl md:h-11 md:w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[9px] border border-amber-200 md:h-9 md:w-9 md:rounded-xl bg-amber-50 text-amber-500 transition-colors group-hover:border-amber-300 group-hover:bg-amber-100">
                <Star className="h-3.5 w-3.5 md:h-[17px] md:w-[17px] fill-amber-400 text-amber-500" aria-hidden="true" />
              </span>
            </Link>
            </div>
        </div>
      </div>

      {/* Linha 2: Metadados (Esquerda) + CTA Shelf (Direita no Desktop) */}
      <div className="mt-3 flex flex-col gap-1.5 sm:mt-2 sm:gap-3 lg:flex-row lg:items-end lg:justify-between">
        {/* Lado Esquerdo: Metadados */}
        <div className="flex flex-col min-w-0 flex-1">
          <div className="mt-1 space-y-1.5 w-full">
            {/* Descrição curta */}
            {(company.description || company.about) && (
              <p className="line-clamp-2 text-xs font-medium text-slate-500 max-w-2xl leading-tight">
                {company.description || company.about}
              </p>
            )}

            {/* Linha 1 de Metadados: Localização, Atuação e Fundação */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-slate-600 sm:text-xs">
              {locationLabel && (
                <div className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{locationLabel}</span>
                </div>
              )}

              {locationLabel && (coverageLabel || company.founded_year) && (
                <span className="text-slate-300 select-none" aria-hidden="true">·</span>
              )}

              {coverageLabel && (
                <div className="flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{coverageLabel}</span>
                </div>
              )}

              {coverageLabel && company.founded_year && (
                <span className="text-slate-300 select-none" aria-hidden="true">·</span>
              )}

              {company.founded_year && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{copy.founded.replace('{value}', String(company.founded_year))}</span>
                </div>
              )}
            </div>

            {/* Linha 2 de Metadados: Website, Avaliações e Visualizações */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500 sm:text-xs">
              {cleanWebsite && websiteHref && (
                <>
                  <div className="flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <a
                      href={`/api/v1/outbound/redirect?company_id=${encodeURIComponent(String(company.id))}&source_context=profile`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-blue-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      <span>{cleanWebsite}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                  <span className="text-slate-300 select-none" aria-hidden="true">·</span>
                </>
              )}

              {hasReviews && ratingFormatted ? (
                <div className="flex items-center gap-1 font-bold text-slate-950">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" strokeWidth={0} aria-hidden="true" />
                  <span>{ratingFormatted}</span>
                  <span className="font-normal text-slate-500">
                    ({companyStats.reviewCount})
                  </span>
                </div>
              ) : (
                <Link
                  href={reviewPath}
                  className="font-semibold text-blue-600 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Seja o primeiro a avaliar
                </Link>
              )}

              <CompanyViewCounter companyId={company.id} hideLowCount showSeparator />
            </div>
          </div>
        </div>

        {/* Lado Direito: CTA Shelf Estilo WEG (Todos os CTAs juntos abaixo da curva) */}
        {children && (
          <div data-testid="company-bottom-actions" className="w-full shrink-0 pt-1.5 lg:ml-auto lg:w-auto lg:pl-4 lg:pt-0">
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
