import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Briefcase, Clock, Star } from 'lucide-react';
import ComparisonToggleButton from '@/components/ComparisonToggleButton';
import { CompanyLogo } from '@/components/CompanyLogo';
import { CompanyIdentityLine } from '@/components/company/CompanyIdentityLine';
import type { Company } from '@/lib/api';
import type { RecommendationItem, RecommendationMeta } from '@/lib/api-public';
import { buildCompanyPath } from '@/lib/slug';
import { openQuoteWizard } from '@/lib/quote-wizard';
import {
  trackRecommendedCompanyImpression,
  trackRecommendedPrimaryCtaClicked,
  trackRecommendedProfileOpened,
} from '@/lib/analytics/recommendations';
import { useHomeCopy } from '@/components/i18n/useHomeCopy';

type RecommendedCompanyCardProps = {
  company: RecommendationItem;
  meta?: RecommendationMeta | null;
};

export default function RecommendedCompanyCard({ company, meta }: RecommendedCompanyCardProps) {
  const { t, formatRating, localizeResponse } = useHomeCopy();
  const cardRef = useRef<HTMLDivElement>(null);
  const impressionTracked = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window) || impressionTracked.current) {
      return;
    }

    let dwellTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !impressionTracked.current && !dwellTimer) {
            dwellTimer = setTimeout(() => {
              impressionTracked.current = true;
              trackRecommendedCompanyImpression(company, meta);
              observer.disconnect();
              dwellTimer = null;
            }, 1000);
          } else if (!entry.isIntersecting && dwellTimer) {
            clearTimeout(dwellTimer);
            dwellTimer = null;
          }
        });
      },
      { threshold: 0.5 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => {
      if (dwellTimer) clearTimeout(dwellTimer);
      observer.disconnect();
    };
  }, [company, meta]);

  // Profile identity must never point to an external or untrusted CTA URL.
  const href = buildCompanyPath(company.slug, company.name, company.id);
  const isPaid = company.has_paid_plan === true;
  const effective = company.cta_visibility?.effective;
  const canQuote = isPaid && effective?.quote === true &&
    company.primary_cta?.type === 'request_quote';
  const whatsAppUrl = isPaid && effective?.whatsapp === true &&
    company.primary_cta?.type === 'whatsapp' &&
    /^https:\/\/wa\.me\/55\d{10,11}$/.test(company.primary_cta.url || '')
    ? company.primary_cta.url : null;

  const comparisonCompany = {
    id: company.id,
    name: company.name,
    slug: company.slug || String(company.id),
    city: meta?.location?.city || '',
    state: meta?.location?.state || '',
    status: 'active',
    verified: Boolean(company.verified),
    category: company.segment || '',
    logo_url: company.logo_url,
    average_rating: company.rating?.average,
    rating_count: company.rating?.count,
    description: '',
    website: '',
    phone: '',
    address: '',
    created_at: '',
    updated_at: '',
  } as Company;

  const isSponsored = Boolean(company.sponsored);
  const ratingAvg = company.rating?.average;
  const ratingCount = company.rating?.count ?? 0;

  const responseLabel = localizeResponse(company.response_time?.value || company.response_time?.label);
  const projectsLabel = company.projects?.count
    ? `${company.projects.count}`
    : localizeResponse(company.projects?.label || 'Não informado');

  const primaryCtaText = canQuote ? t('Solicitar orçamento') : whatsAppUrl ? 'WhatsApp' : t('Ver perfil');

  return (
    <article
      ref={cardRef}
      className={`group relative flex h-full flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        isSponsored ? 'border-amber-200 bg-gradient-to-b from-amber-50/20 via-white to-white' : 'border-slate-200 hover:border-blue-200'
      }`}
    >
      {/* Header: Logo + Title + Verified + Location */}
      <div className="flex items-start gap-3.5">
        <Link
          href={href}
          className="shrink-0"
          aria-label={t('Ver perfil de {name}', { name: company.name })}
          onClick={() => trackRecommendedProfileOpened(company, meta)}
        >
          <CompanyLogo
            logoUrl={company.logo_url}
            name={company.name}
            size="md"
          />
        </Link>

        <CompanyIdentityLine
          name={company.name}
          href={href}
          verified={Boolean(company.verified)}
          sponsored={isSponsored}
          className="flex-1 min-w-0"
          nameClassName="text-base font-bold text-slate-950 transition group-hover:text-blue-700"
        />
      </div>

      {/* 3 Metric Columns: Avaliação | Resposta Média | Projetos */}
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center text-xs">
        <div>
          <div className="flex items-center justify-center gap-1 font-extrabold text-slate-900">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span className={ratingAvg && ratingAvg > 0 ? '' : 'text-[11px] font-semibold text-slate-500'}>
              {ratingAvg && ratingAvg > 0 ? formatRating(ratingAvg) : t('Sem avaliações')}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-400 truncate">
            {ratingCount > 0 ? t('Avaliação ({count})', { count: ratingCount }) : t('Avaliação')}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-center gap-1 font-extrabold text-slate-900">
            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className={company.response_time?.value ? '' : 'text-[10px] font-semibold text-slate-500'}>
              {responseLabel}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-400 truncate">{t('Resposta média')}</p>
        </div>

        <div>
          <div className="flex items-center justify-center gap-1 font-extrabold text-slate-900">
            <Briefcase className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className={company.projects?.count ? '' : 'text-[11px] font-semibold text-slate-500'}>
              {projectsLabel}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-400 truncate">{t('Projetos')}</p>
        </div>
      </div>

      {/* Bottom Actions: Checkbox Comparar e CTA Dinâmico */}
      <div className="mt-auto pt-5 flex items-center justify-between gap-2">
        <ComparisonToggleButton
          company={comparisonCompany}
          variant="card"
          size="sm"
        />
        {canQuote ? (
          <button
            type="button"
            onClick={() => {
              trackRecommendedPrimaryCtaClicked(company, meta);
              openQuoteWizard({ preferredCompanyId: company.id, source: 'home-recommendations' });
            }}
            className="inline-flex h-10 min-h-[40px] px-3 items-center justify-center rounded-xl border border-blue-600 bg-blue-600 text-xs font-bold text-white transition hover:bg-blue-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-blue-500 flex-1 max-w-[140px]"
          >
            {primaryCtaText}
          </button>
        ) : (
          <Link
            href={whatsAppUrl || href}
            target={whatsAppUrl ? '_blank' : undefined}
            rel={whatsAppUrl ? 'noopener noreferrer' : undefined}
            onClick={() => trackRecommendedPrimaryCtaClicked(company, meta)}
            className="inline-flex h-10 min-h-[40px] px-3 items-center justify-center rounded-xl border border-blue-600 bg-blue-600 text-xs font-bold text-white transition hover:bg-blue-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-blue-500 flex-1 max-w-[140px]"
          >
            {primaryCtaText}
          </Link>
        )}
      </div>
    </article>
  );
}
