'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { getFullImageUrl } from '@/utils/image';
import { Button } from '@/components/ui/button';
import { companyDashboardApi, dashboardApi } from '@/lib/api';
import { track } from '@/lib/analytics/lazy';
import {
  MARKETING_WIDGETS, STAR_WIDGET_VARIANTS, STAR_WIDGET_DIMENSIONS, MARKETING_AVATAR_INSET_PX,
  createMarketingWidgetHtml, resolveLogoThemePreference, resolveVerifiedAt, safeCompanyLogoUrl,
  type LogoThemePreference, type MarketingWidgetKind, type MarketingWidgetTheme,
  type MarketingWidgetSnapshot, type StarWidgetVariant,
} from '@/lib/marketing-widgets/snapshot';

interface CompanyInfo {
  id?: string | number;
  name?: string;
  slug?: string;
  logo_url?: string | null;
  logo_theme_preference?: LogoThemePreference;
  identity?: { logo_url?: string | null; logo_theme_preference?: LogoThemePreference } | null;
}
interface MarketingWidgetsProps { company: CompanyInfo | null; companyId: string | number; }
interface StatsResponse { stats?: { approved_reviews?: number; average_rating?: number }; data_status?: string; }
interface ReviewItem { id: number; rating: number; comment: string; user_name?: string; featured: boolean; status: string; }
interface ReviewResponse {
  reviews?: ReviewItem[];
  permissions?: { can_feature_reviews?: boolean; social_proof_enabled?: boolean };
  data_status?: string;
}
interface RankingResponse {
  status?: string; mode?: string;
  official_ranking?: { position?: number | null; population?: number | null };
  ranking?: { position?: number | null; population?: number | null };
}

const STAR_PATHS_5 = [
  'M6 .6l1.62 3.28 3.62.53-2.62 2.55.62 3.61L6 8.86 2.76 10.57l.62-3.61L.76 4.41l3.62-.53L6 .6z',
  'M19 .6l1.62 3.28 3.62.53-2.62 2.55.62 3.61L19 8.86l-3.24 1.71.62-3.61-2.62-2.55 3.62-.53L19 .6z',
  'M32 .6l1.62 3.28 3.62.53-2.62 2.55.62 3.61L32 8.86l-3.24 1.71.62-3.61-2.62-2.55 3.62-.53L32 .6z',
  'M45 .6l1.62 3.28 3.62.53-2.62 2.55.62 3.61L45 8.86l-3.24 1.71.62-3.61-2.62-2.55 3.62-.53L45 .6z',
  'M58 .6l1.62 3.28 3.62.53-2.62 2.55.62 3.61L58 8.86l-3.24 1.71.62-3.61-2.62-2.55 3.62-.53L58 .6z',
] as const;

function BrandMark() {
  return (
    <span className="inline-flex h-6 w-[99px] shrink-0 items-center">
      <BrandLogo className="!h-auto !w-full max-w-full" sizes="99px" />
    </span>
  );
}

function VerifiedMicroSeal({ verifiedAt }: { verifiedAt: string }) {
  return (
    <div className="mt-2 flex items-center gap-1 border-t border-slate-100 pt-1.5 text-[10px] leading-tight text-slate-500">
      <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0 text-[#0B5FFF]">
        <path
          fill="currentColor"
          d="M8 1L2 3.5v4.2c0 3.7 2.56 6.96 6 7.8 3.44-.84 6-4.1 6-7.8V3.5L8 1zm-.7 9.7L4.6 8l1.06-1.06 1.64 1.64 3.44-3.44L11.8 6.2 7.3 10.7z"
        />
      </svg>
      <span>Auditado por Avalia Solar · Verificado em {verifiedAt}</span>
    </div>
  );
}

function Stars({ rating, small = false }: { rating: number | null; small?: boolean }) {
  const uid = useId().replace(/:/g, '');
  if (rating === null) return <span className="text-xs text-slate-500">Sem nota publicada</span>;
  const safeRating = Math.min(5, Math.max(0, rating));
  const size = small ? 11 : 15;
  const width = Math.round((size * 64) / 12);
  const partialIdx = STAR_PATHS_5.findIndex((_, i) => {
    const fill = Math.min(1, Math.max(0, safeRating - i));
    return fill > 0.01 && fill < 0.99;
  });
  const partialPct = partialIdx >= 0 ? Math.round((safeRating - partialIdx) * 100) : 0;
  const gradId = `star-${uid}-${partialIdx}-${partialPct}`;

  return (
    <span
      aria-label={'Nota ' + safeRating.toFixed(1).replace('.', ',') + ' de 5'}
      className="inline-flex items-center text-[#F3A000]"
    >
      <svg width={width} height={size} viewBox="0 0 64 12" aria-hidden="true" className="inline-block shrink-0">
        {partialIdx >= 0 && (
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset={`${partialPct}%`} stopColor="#FFC107" />
              <stop offset={`${partialPct}%`} stopColor="#BCC9DE" />
            </linearGradient>
          </defs>
        )}
        {STAR_PATHS_5.map((d, i) => {
          const fill = Math.min(1, Math.max(0, safeRating - i));
          return (
            <path
              key={i}
              fill={fill >= 0.99 ? '#FFC107' : fill <= 0.01 ? '#BCC9DE' : `url(#${gradId})`}
              d={d}
            />
          );
        })}
      </svg>
    </span>
  );
}

function isNum(n: unknown): n is number { return typeof n === 'number' && Number.isFinite(n); }
function isCount(n: unknown): n is number { return isNum(n) && Number.isSafeInteger(n) && n >= 0; }

/** Shared avatar geometry in every widget preview.
 * Uses configurable logoThemePreference (with fallback to WEG monochrome on navy).
 * Other companies retain their real logo colors on the neutral surface.
 */
function WidgetAvatar({
  snapshot,
  size,
  variant = 'neutral',
}: {
  snapshot: MarketingWidgetSnapshot;
  size: 22 | 36;
  variant?: 'neutral' | 'navy';
}) {
  const [failed, setFailed] = useState(false);
  const logo = safeCompanyLogoUrl(snapshot.logoUrl);
  const monochrome =
    variant === 'navy' &&
    resolveLogoThemePreference(snapshot) === 'monochrome' &&
    Boolean(logo) &&
    !failed;
  const initials = snapshot.companyName.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]).join('').toUpperCase() || 'AS';
  const inset = MARKETING_AVATAR_INSET_PX;

  return (
    <span
      data-testid="marketing-widget-company-avatar"
      aria-label={'Logo da empresa ' + snapshot.companyName}
      className={'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 font-bold ' +
        (monochrome ? 'bg-[#0B132B] text-white' : 'bg-white text-[#0A1F44]')}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        padding: inset,
        boxSizing: 'border-box',
        flex: '0 0 ' + size + 'px',
        fontSize: size === 22 ? 8 : 10,
      }}
    >
      {logo && !failed ? (
        // Logotipo do perfil da empresa. A imagem usa um quadrado interno fixo,
        // mas preserva a proporção original com contain e centralização.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          data-testid="marketing-widget-logo-image"
          src={logo}
          alt=""
          loading="lazy"
          decoding="async"
          width={size - 2 * inset}
          height={size - 2 * inset}
          onError={() => setFailed(true)}
          className={'block h-full w-full min-h-0 min-w-0 max-h-full max-w-full rounded-full object-contain object-center ' +
            (monochrome ? 'grayscale invert contrast-[3] mix-blend-screen' : '')}
        />
      ) : (
        <span aria-hidden="true">{initials.slice(0, 2)}</span>
      )}
    </span>
  );
}

function StarBadge({ variant, snapshot }: { variant: StarWidgetVariant; snapshot: MarketingWidgetSnapshot }) {
  const valid = isCount(snapshot.approvedCount) && snapshot.approvedCount > 0 &&
    isNum(snapshot.rating) && snapshot.rating >= 0 && snapshot.rating <= 5;
  const rating = valid ? snapshot.rating : null;
  const score = rating === null ? '—' : rating.toFixed(1).replace('.', ',');
  const tone = variant === 'blue'
    ? 'bg-[#0B5FFF] border-[#0B5FFF]'
    : variant === 'navy' ? 'bg-[#0A1F44] border-[#081630]' : 'bg-white border-slate-200';
  return (
    <div
      data-testid={'marketing-star-badge-' + variant}
      style={{ width: STAR_WIDGET_DIMENSIONS.width, height: STAR_WIDGET_DIMENSIONS.height }}
      className={'flex shrink-0 overflow-hidden border font-sans shadow-sm ' + tone +
        (variant === 'light' ? ' flex-row' : ' flex-col')}
      aria-label={variant === 'blue' ? 'Selo azul' : variant === 'navy' ? 'Selo azul-marinho' : 'Selo claro'}
    >
      {variant === 'light' ? (
        <>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-1">
            {rating === null ? <span className="text-[9px] font-semibold text-slate-500">Sem nota</span> : <Stars rating={rating} small />}
            <span className="text-[9px] font-semibold text-[#0A1F44]">{rating === null ? 'Sem avaliações' : 'Nota ' + score + '/5'}</span>
          </div>
          <div className="flex w-[42px] flex-col items-center justify-center gap-0.5 bg-[#0B5FFF]">
            <WidgetAvatar key={(snapshot.logoUrl || '') + snapshot.companyName} snapshot={snapshot} size={22} />
            <span className="text-[7px] font-bold leading-none text-white">Avalia Solar</span>
          </div>
        </>
      ) : (
        <>
          <div className={'flex h-[21px] shrink-0 items-center justify-between px-1 ' + (variant === 'navy' ? 'bg-[#09152C]' : 'bg-[#0B5FFF]')}>
            {rating === null ? <span className="text-[9px] text-white">Sem avaliações</span> : <Stars rating={rating} small />}
            <strong className="text-[11px] leading-none text-white">{score}</strong>
          </div>
          <div className={'flex flex-1 items-center gap-1 px-1 ' + (variant === 'navy' ? 'bg-[#0A1F44]' : 'bg-[#143DB7]')}>
            <WidgetAvatar key={(snapshot.logoUrl || '') + snapshot.companyName} snapshot={snapshot} size={22} variant={variant === 'navy' ? 'navy' : 'neutral'} />
            <span className="text-[9px] leading-[1.1] text-white">
              {variant === 'navy' ? 'Avaliações no' : 'Leia avaliações no'}<br />
              <b>Avalia Solar</b>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function WidgetIllustration({
  kind, snapshot, dense = false, starVariant = 'blue',
}: { kind: MarketingWidgetKind; snapshot: MarketingWidgetSnapshot; dense?: boolean; starVariant?: StarWidgetVariant }) {
  const hasReviews = isCount(snapshot.approvedCount) && snapshot.approvedCount > 0 && isNum(snapshot.rating);
  const testimonial = snapshot.testimonialAllowed ? snapshot.testimonial : null;
  const verifiedAt = resolveVerifiedAt(snapshot.verifiedAt);
  return (
    <div className={'flex w-full items-center justify-center rounded-xl border border-slate-100 bg-[#FBFCFF] ' +
      (dense ? (kind === 'stars' ? 'min-h-[96px] p-3' : 'min-h-[154px] p-3') : kind === 'stars' ? 'h-[192px] p-1.5' : 'h-[182px] p-3')}>
      {kind === 'ranking' && (
        <div className="relative grid h-40 w-full max-w-[220px] grid-cols-2 grid-rows-2 overflow-hidden rounded-lg border border-blue-200 bg-white text-[10px]">
          {['Desafiadores', 'Líderes', 'Nicho', 'Alta performance'].map((name, i) => (
            <div key={name} className={'flex p-2 font-semibold ' +
              (i === 0 ? 'items-start border-b border-r border-blue-100 text-blue-700' :
              i === 1 ? 'items-start justify-end border-b border-blue-100 text-[#0A1F44]' :
              i === 2 ? 'items-end border-r border-blue-100 text-slate-600' : 'items-end justify-end text-blue-700')}>
              {name}
            </div>
          ))}
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-md border bg-white/95 p-2 text-center text-xs font-bold text-[#0A1F44] shadow-sm">
            {snapshot.rankPosition ? 'Posição ' + snapshot.rankPosition + ' de ' + snapshot.rankPopulation : 'Posicionamento em apuração'}
          </div>
        </div>
      )}
      {kind === 'summary' && (
        <div className="w-full max-w-[245px] rounded-xl border border-blue-200 bg-white p-3 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <WidgetAvatar key={(snapshot.logoUrl || '') + snapshot.companyName} snapshot={snapshot} size={36} />
              <span className="line-clamp-2 text-xs font-bold leading-4 text-[#0A1F44]">{snapshot.companyName || 'Empresa'}</span>
            </span>
            <BrandMark />
          </div>
          <div className="my-2.5 flex items-center gap-2">
            <span className="text-2xl font-extrabold text-[#0A1F44]">
              {hasReviews ? snapshot.rating!.toFixed(1).replace('.', ',') : '—'}
            </span>
            <Stars rating={hasReviews ? snapshot.rating : null} small />
          </div>
          <div className="text-[11px] text-slate-600">
            {snapshot.approvedCount === null ? 'Dados indisponíveis' : snapshot.approvedCount + ' avaliações aprovadas'}
          </div>
          {hasReviews && <VerifiedMicroSeal verifiedAt={verifiedAt} />}
        </div>
      )}
      {kind === 'stars' && (
        <div className="flex w-full flex-col items-center justify-center gap-1.5">
          {(dense ? [starVariant] : STAR_WIDGET_VARIANTS.map((item) => item.id)).map((variant) => (
            <StarBadge key={variant} variant={variant} snapshot={snapshot} />
          ))}
        </div>
      )}
      {kind === 'testimonial' && (
        <div className="w-full max-w-[270px] rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          {testimonial ? (
            <>
              <p className="line-clamp-3 text-sm font-medium leading-snug text-[#0A1F44]">“{testimonial.quote}”</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-700">{testimonial.author}</span>
                <Stars rating={testimonial.rating} small />
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-[#0A1F44]">Depoimentos de clientes</div>
              <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                Nenhum depoimento aprovado e destacado disponível para publicação.
              </div>
            </>
          )}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <BrandMark />
            {testimonial && <span className="text-[10px] font-medium text-slate-500">Verificado {verifiedAt}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Marketing assets discovery + safe snapshot generator. Reuses existing moderation,
 * stats, ranking and entitlements, with NO synthetic rating/reviews or buyer claims.
 */
export default function ReputationMarketingWidgets({ company, companyId }: MarketingWidgetsProps) {
  const [active, setActive] = useState<MarketingWidgetKind>('summary');
  const [theme, setTheme] = useState<MarketingWidgetTheme>('light');
  const [starVariant, setStarVariant] = useState<StarWidgetVariant>('blue');
  const [includeJsonLd, setIncludeJsonLd] = useState(false);
  const [data, setData] = useState<{ count: number | null; rating: number | null; review: MarketingWidgetSnapshot['testimonial']; testimonialAllowed: boolean }>({
    count: null, rating: null, review: null, testimonialAllowed: false,
  });
  const [loading, setLoading] = useState(true);
  const [dataScope, setDataScope] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [rank, setRank] = useState<{ position: number; population: number } | null>(null);
  const [rankStatus, setRankStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [rankScope, setRankScope] = useState<string | null>(null);

  const id = String(company?.id ?? companyId ?? '').trim();
  const name = company?.name?.trim() || 'Empresa';
  const slug = company?.slug?.trim() || '';
  const logoUrl = safeCompanyLogoUrl(getFullImageUrl(company?.logo_url || company?.identity?.logo_url || null));
  const logoThemePreference = company?.logo_theme_preference ?? company?.identity?.logo_theme_preference;

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setLoadError(false);
    setData({ count: null, rating: null, review: null, testimonialAllowed: false });
    setDataScope(null);
    setRank(null); setRankScope(null); setRankStatus('idle');
    if (!id) {
      setLoading(false); setLoadError(true);
      return;
    }
    Promise.allSettled([
      dashboardApi.getSocialProofStats({ company_id: id }),
      dashboardApi.getSocialProofReviews({ company_id: id }),
    ]).then(([statsResult, reviewsResult]) => {
      if (cancelled) return;
      const stats = statsResult.status === 'fulfilled' ? statsResult.value as StatsResponse : null;
      const reviews = reviewsResult.status === 'fulfilled' ? reviewsResult.value as ReviewResponse : null;
      const s = stats?.data_status === 'degraded' ? null : stats?.stats;
      const count = isCount(s?.approved_reviews) ? s!.approved_reviews! : null;
      const rating = count !== null && count > 0 && isNum(s?.average_rating) &&
        s!.average_rating! >= 0 && s!.average_rating! <= 5 ? s!.average_rating! : null;
      const allowed = reviews?.data_status !== 'degraded' &&
        reviews?.permissions?.can_feature_reviews === true &&
        reviews?.permissions?.social_proof_enabled === true;
      const picked = allowed && Array.isArray(reviews?.reviews)
        ? reviews.reviews.find((item) => item.featured === true && item.status === 'approved' &&
          typeof item.comment === 'string' && Boolean(item.comment.trim()) &&
          isNum(item.rating) && item.rating >= 0 && item.rating <= 5)
        : undefined;
      setData({
        count, rating,
        review: picked ? {
          author: (picked.user_name || 'Cliente').slice(0, 80),
          quote: picked.comment.slice(0, 450),
          rating: picked.rating,
        } : null,
        testimonialAllowed: Boolean(allowed),
      });
      setLoadError(statsResult.status === 'rejected' || reviewsResult.status === 'rejected' || Boolean(!s));
      setDataScope(id);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [id, retry]);

  useEffect(() => {
    if (active !== 'ranking' || !id || loading || dataScope !== id || rankStatus !== 'idle') return;
    let cancelled = false;
    setRankStatus('loading');
    companyDashboardApi.getRanking(id).then((payload) => {
      if (cancelled) return;
      const response = payload as RankingResponse;
      const source = response.official_ranking ?? response.ranking;
      if (response.status === 'ready' && response.mode !== 'preview' &&
        isNum(source?.position) && source!.position! > 0 &&
        isNum(source?.population) && source!.population! >= source!.position!) {
        setRank({ position: source!.position!, population: source!.population! });
        setRankScope(id);
        setRankStatus('ready');
      } else {
        setRank(null); setRankStatus('unavailable');
      }
    }).catch(() => { if (!cancelled) { setRank(null); setRankStatus('unavailable'); } });
    return () => { cancelled = true; };
  }, [active, id, loading, dataScope, rankStatus]);

  const scopedData = dataScope === id ? data : { count: null, rating: null, review: null, testimonialAllowed: false };
  const scopedRank = rankScope === id ? rank : null;
  const snapshot: MarketingWidgetSnapshot = useMemo(() => ({
    companyName: name, slug, logoUrl, logoThemePreference,
    approvedCount: scopedData.count, rating: scopedData.rating,
    rankPosition: scopedRank?.position ?? null, rankPopulation: scopedRank?.population ?? null,
    testimonial: scopedData.review, testimonialAllowed: scopedData.testimonialAllowed,
  }), [name, slug, logoUrl, logoThemePreference, scopedData.count, scopedData.rating, scopedData.review, scopedData.testimonialAllowed, scopedRank]);
  const snippet = dataScope === id
    ? createMarketingWidgetHtml(active, snapshot, theme, starVariant, { includeJsonLd })
    : null;

  const copy = async () => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      toast.success('HTML estático copiado. Atualize-o quando os dados mudarem.');
      track('reputation_marketing_widget_snapshot_copied', {
        company_id: id,
        widget_type: active,
        theme,
        star_variant: active === 'stars' ? starVariant : undefined,
        include_json_ld: includeJsonLd,
        export_format: 'static_html',
      });
    } catch {
      toast.error('Não foi possível copiar o HTML.');
    }
  };

  return (
    <section data-testid="reputation-marketing-widgets" aria-labelledby="widgets-heading" className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
      <header className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-blue-700">Reputação / Marketing Assets</p>
        <h1 id="widgets-heading" className="mt-1 text-[22px] font-semibold tracking-tight text-[hsl(var(--dashboard-ink))]">Widgets de Reputação</h1>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[hsl(var(--dashboard-muted))]">
          Transforme avaliações autênticas em elementos visuais para seu site. Os dados exibidos são consultados na plataforma.
        </p>
      </header>

      <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[hsl(var(--dashboard-ink))]">Engaje compradores com widgets personalizados</h2>
          <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--dashboard-muted))]">
            Quatro formatos para explorar. A disponibilidade de dados e permissões determina o que pode ser publicado.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="widgets-catalog">
          {MARKETING_WIDGETS.map((item) => (
            <article key={item.id} className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-sm motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 hover:border-blue-300 hover:shadow-md sm:p-4">
              <WidgetIllustration kind={item.id} snapshot={snapshot} />
              <h3 className="mt-4 text-sm font-bold text-[#0A1F44]">{item.title}</h3>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">{item.summary}</p>
              <Button
                type="button" variant={item.id === active ? 'default' : 'outline'}
                aria-pressed={active === item.id} data-testid={'select-widget-' + item.id}
                onClick={() => { setActive(item.id); track('reputation_marketing_widget_selected', { widget_type: item.id, company_id: id }); }}
                className={'mt-4 h-11 w-full text-xs font-semibold ' + (item.id === active ? 'bg-[#0B5FFF] text-white hover:bg-blue-700' : 'border-blue-300 bg-white text-blue-700 hover:bg-blue-50')}
              >
                {item.action} <span aria-hidden="true" className="ml-1">→</span>
              </Button>
            </article>
          ))}
        </div>
      </div>

      <div id="widget-customizer" className="grid min-w-0 gap-[var(--dashboard-section-gap,8px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
          <h2 className="text-base font-semibold text-[hsl(var(--dashboard-ink))]">Personalizar · {MARKETING_WIDGETS.find((item) => item.id === active)?.title}</h2>
          <p className="mt-1 text-xs text-[hsl(var(--dashboard-muted))]">Prévia com informações reais da empresa, sem dados de demonstração.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {active !== 'stars' && (['light', 'dark'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTheme(t)} aria-pressed={theme === t}
                className={'inline-flex h-11 items-center rounded-lg border px-4 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ' +
                  (theme === t ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-[hsl(var(--dashboard-border))] text-[hsl(var(--dashboard-muted))]')}>
                Tema {t === 'light' ? 'claro' : 'escuro'}
              </button>
            ))}
            {active !== 'ranking' && (
              <button
                type="button"
                data-testid="toggle-widget-jsonld"
                aria-pressed={includeJsonLd}
                onClick={() => setIncludeJsonLd((prev) => !prev)}
                className={'inline-flex h-11 items-center rounded-lg border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ' +
                  (includeJsonLd ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-[hsl(var(--dashboard-border))] text-[hsl(var(--dashboard-muted))]')}
              >
                Incluir JSON-LD (SEO)
              </button>
            )}
          </div>
          {active === 'stars' && (
            <fieldset className="mt-4">
              <legend className="mb-2 text-xs font-semibold text-[hsl(var(--dashboard-ink))]">Modelo do selo · 120 × 54 px</legend>
              <div className="flex flex-wrap gap-2" data-testid="star-variant-chooser">
                {STAR_WIDGET_VARIANTS.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    data-testid={'choose-star-variant-' + variant.id}
                    aria-pressed={starVariant === variant.id}
                    onClick={() => setStarVariant(variant.id)}
                    className={'inline-flex h-11 items-center rounded-lg border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ' +
                      (starVariant === variant.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700')}
                  >
                    {variant.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div className={'mt-4 rounded-xl p-3 ' + (active !== 'stars' && theme === 'dark' ? 'bg-[#0A1F44]' : 'bg-[#F7F9FF]')}>
            <WidgetIllustration kind={active} snapshot={snapshot} dense starVariant={starVariant} />
          </div>
          {active === 'ranking' && (
            <Link href={'/dashboard?company_id=' + encodeURIComponent(id) + '&tab=ranking-performance'} className="mt-3 inline-flex h-11 items-center text-sm font-semibold text-[hsl(var(--dashboard-accent))] underline-offset-4 hover:underline">
              Consultar metodologia e posicionamento oficial →
            </Link>
          )}
          {active === 'testimonial' && !data.testimonialAllowed && (
            <p className="mt-3 text-xs text-amber-800" role="status">A publicação de depoimentos depende das permissões de prova social da empresa.</p>
          )}
        </div>

        <div className="flex min-w-0 flex-col rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
          <h2 className="text-base font-semibold text-[hsl(var(--dashboard-ink))]">Código de incorporação</h2>
          <p className="mt-1 text-xs leading-relaxed text-[hsl(var(--dashboard-muted))]">
            Exportação HTML <strong>estática</strong>, com link para o perfil oficial. Não sincroniza automaticamente avaliações ou ranking.
          </p>
          {loading || dataScope !== id ? (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-xs text-slate-600" role="status">Consultando avaliações e permissões...</p>
          ) : (
            <>
              {loadError && dataScope === id && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950" role="alert">
                  Algumas informações não puderam ser consultadas. Não publicaremos números incompletos.
                  <button type="button" onClick={() => setRetry((k) => k + 1)} className="ml-2 font-semibold underline">Tentar novamente</button>
                </p>
              )}
              {active === 'ranking' && rankStatus === 'loading' && <p className="mt-3 text-xs text-slate-500">Consultando posição oficial...</p>}
              <div className="mt-4 flex-1">
                <label htmlFor="marketing-widget-snippet" className="mb-2 block text-xs font-semibold text-[hsl(var(--dashboard-ink))]">HTML gerado</label>
                <textarea
                  id="marketing-widget-snippet"
                  readOnly value={snippet || ''}
                  placeholder="Sem dados publicados ou permissão suficiente para exportar este modelo."
                  className="h-40 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-[#0A1F44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                />
              </div>
              {!snippet && (
                <p className="mb-2 text-xs leading-relaxed text-[hsl(var(--dashboard-muted))]">
                  {active === 'ranking'
                    ? 'O ranking só pode ser exibido quando a API confirmar uma posição oficial, não uma prévia ou posição bloqueada.'
                    : active === 'testimonial'
                      ? 'Selecione uma avaliação aprovada e destacada na gestão de avaliações, com prova social habilitada.'
                      : 'É necessária ao menos uma avaliação aprovada com nota publicada.'}
                </p>
              )}
              <Button
                type="button"
                disabled={!snippet}
                onClick={() => { void copy(); }}
                className="mt-2 h-11 w-full bg-[#0B5FFF] text-white hover:bg-blue-700 sm:w-auto sm:self-end"
              >
                Copiar HTML estático
              </Button>
            </>
          )}
          <p className="mt-3 text-xs leading-relaxed text-[hsl(var(--dashboard-muted))]">
            A publicação dinâmica via Shadow DOM exigirá uma etapa separada de backend, cache, segurança e medição por impressão.
          </p>
        </div>
      </div>
    </section>
  );
}
