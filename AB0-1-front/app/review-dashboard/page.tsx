'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Check, Circle, Plus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboardContext, type ReviewDashboardSummary } from './DashboardLayoutClient';
import { track } from '@/lib/analytics/lazy';
import type { Review } from '@/lib/api';
import { formatRating, formatReviewDate, getReviewStatus, reviewToneClasses } from '@/lib/review-status';
import { ReviewCompanyAvatar } from '@/components/review-dashboard/ReviewCompanyAvatar';
import { ReviewerPageHeader } from '@/components/review-dashboard/layout/ReviewerPageHeader';
import { Panel } from '@/components/review-dashboard/ui/Panel';
import { StatCard } from '@/components/review-dashboard/ui/StatCard';
import { ProgressBar } from '@/components/review-dashboard/ui/ProgressBar';
import { ReviewStatusSteps } from '@/components/review-dashboard/ui/ReviewStatusSteps';
import {
  ActivityTimeline,
  type ActivityItem,
} from '@/components/review-dashboard/ui/ActivityTimeline';

const DAY_MS = 24 * 60 * 60 * 1000;
const numberFormat = new Intl.NumberFormat('pt-BR');

const primaryLink =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const secondaryLink =
  'inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const textLink = 'text-sm font-semibold text-primary hover:underline underline-offset-4';

function formatCount(value?: number | null) {
  return typeof value === 'number' ? numberFormat.format(value) : '—';
}

/** Avaliações enviadas por semana nas últimas 8 semanas (dados reais da lista). */
function weeklyCounts(reviews: Review[], now: number) {
  const buckets = new Array(8).fill(0) as number[];
  for (const review of reviews) {
    const created = new Date(review.created_at).getTime();
    if (Number.isNaN(created)) continue;
    const weeksAgo = Math.floor((now - created) / (7 * DAY_MS));
    if (weeksAgo >= 0 && weeksAgo < 8) buckets[7 - weeksAgo] += 1;
  }
  return buckets;
}

function relativeTime(value?: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const days = Math.floor((Date.now() - date.getTime()) / DAY_MS);
  if (days <= 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  if (days < 30) return `Há ${days} dias`;
  return formatReviewDate(value);
}

function activityTone(type?: string): ActivityItem['tone'] {
  if (!type) return 'neutral';
  if (type.includes('approved') || type.includes('published')) return 'success';
  if (type.includes('rejected')) return 'danger';
  if (type.includes('answered') || type.includes('reply')) return 'primary';
  if (type.includes('achievement') || type.includes('badge')) return 'highlight';
  if (type.includes('created')) return 'warning';
  return 'neutral';
}

interface NextAction {
  eyebrow: string;
  title: string;
  description: string;
  cta: string;
  href: string;
}

function resolveNextAction(
  counts: { total: number; published: number; rejected: number },
  firstRejected: Review | undefined,
  profile: ReviewDashboardSummary['profile']
): NextAction {
  if (counts.total === 0) {
    return {
      eyebrow: 'Comece por aqui',
      title: 'Faça sua primeira avaliação',
      description:
        'Conte como foi a instalação ou o atendimento de uma empresa que você contratou.',
      cta: 'Encontrar empresa',
      href: '/companies',
    };
  }
  if (firstRejected) {
    return {
      eyebrow: 'Precisa de ajuste',
      title: 'Corrija a avaliação rejeitada',
      description: 'Ajuste o texto e reenvie para a moderação. Sua avaliação volta para análise.',
      cta: 'Corrigir e reenviar',
      href: `/review-dashboard/reviews?review=${firstRejected.id}`,
    };
  }
  const completion = profile?.completion_percent;
  if (typeof completion === 'number' && completion < 100) {
    return {
      eyebrow: 'Perfil',
      title: `Complete seu perfil (${completion}%)`,
      description: 'Um perfil completo deixa suas avaliações mais confiáveis para quem lê.',
      cta: 'Completar perfil',
      href: '/review-dashboard/profile',
    };
  }
  if (counts.published > 0) {
    return {
      eyebrow: 'Ajude mais pessoas',
      title: 'Compartilhe uma avaliação publicada',
      description: 'Quem está pesquisando uma empresa decide melhor com relatos reais.',
      cta: 'Ver avaliações',
      href: '/review-dashboard/reviews',
    };
  }
  return {
    eyebrow: 'Continue contribuindo',
    title: 'Avalie outra empresa que você contratou',
    description: 'Cada avaliação ajuda outras pessoas a escolher melhor.',
    cta: 'Avaliar empresa',
    href: '/companies',
  };
}

export default function ReviewerOverviewPage() {
  const { t } = useDashboardCopy();
  const { user } = useAuth();
  const { summary, reviews, summaryLoading, reviewsLoading, error, reviewsError, onRefresh } =
    useDashboardContext();
  const firstName = user?.name?.trim().split(/\s+/)[0] || '';
  const loadingCounts = summaryLoading || reviewsLoading;

  const overview = useMemo(() => {
    const local = {
      total: reviews.length,
      published: reviews.filter((review) => getReviewStatus(review.status).key === 'published')
        .length,
      pending: reviews.filter((review) => getReviewStatus(review.status).key === 'in_review')
        .length,
      rejected: reviews.filter((review) => getReviewStatus(review.status).key === 'rejected')
        .length,
    };
    const counts = summary?.kpis?.reviews;
    return {
      total: counts?.total ?? local.total,
      published: counts?.published ?? local.published,
      pending: counts?.pending ?? local.pending,
      rejected: counts?.rejected ?? local.rejected,
    };
  }, [reviews, summary]);

  const { trend, last30 } = useMemo(() => {
    const now = Date.now();
    return {
      trend: weeklyCounts(reviews, now),
      last30: reviews.filter((review) => now - new Date(review.created_at).getTime() <= 30 * DAY_MS)
        .length,
    };
  }, [reviews]);

  const recentReviews = useMemo(() => reviews.slice(0, 5), [reviews]);
  const firstRejected = useMemo(
    () => reviews.find((review) => getReviewStatus(review.status).key === 'rejected'),
    [reviews]
  );

  const activities: ActivityItem[] = useMemo(
    () =>
      (summary?.recent_activities ?? []).slice(0, 5).map((activity, index) => ({
        id: String(activity.id ?? `${activity.type ?? 'activity'}-${index}`),
        title: activity.title,
        time: relativeTime(activity.occurred_at) ?? activity.time,
        tone: activityTone(activity.type),
      })),
    [summary?.recent_activities]
  );

  const impact = summary?.impact;
  const gamification = summary?.gamification;
  const level = gamification?.level;
  const greenScore = gamification?.green_score;
  const pointsToNext =
    level?.next && typeof greenScore === 'number'
      ? Math.max(0, level.threshold - greenScore)
      : null;
  const profile = summary?.profile;
  const profileItems = profile?.items ?? [];
  const nextAction = resolveNextAction(overview, firstRejected, profile);
  const impacted = impact?.impacted_people;

  useEffect(() => {
    if (!summaryLoading) {
      track('review_dashboard_viewed', {
        experience: 'reviews_only_mvp',
        reviews_total: overview.total,
        reviews_pending: overview.pending,
      });
    }
  }, [summaryLoading, overview.total, overview.pending]);

  const title = firstName
    ? typeof impacted === 'number' && impacted > 0
      ? `${firstName}, suas avaliações já foram lidas ${formatCount(impacted)} vezes.`
      : `${firstName}, acompanhe suas avaliações.`
    : 'Acompanhe suas avaliações.';

  return (
    <div className="mx-auto w-full max-w-6xl space-y-3 pb-3 sm:space-y-5">
      <ReviewerPageHeader
        eyebrow="Central de avaliações"
        title={title}
        description="Veja o status, acompanhe a moderação e compartilhe experiências reais."
        action={
          <>
            <Link href="/review-dashboard/reviews" className={`${secondaryLink} max-lg:hidden`}>
              {t('Minhas avaliações')}
            </Link>
            <Link href="/companies" className={`${primaryLink} max-lg:hidden`}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('Avaliar empresa')}
            </Link>
          </>
        }
      />

      {(error || reviewsError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-4 py-2.5 text-sm text-foreground"
        >
          <span>{t('Parte dos dados não está disponível. Tente atualizar o painel.')}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-9 font-semibold text-primary underline underline-offset-2"
          >
            {t('Atualizar')}
          </button>
        </div>
      )}

      {firstRejected && (
        <Panel tone="primary" aria-label={t('Próxima melhor ação')} bodyClassName="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-danger">{t(nextAction.eyebrow)}</p>
            <h2 className="text-sm font-semibold text-foreground">{t(nextAction.title)}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t(nextAction.description)}</p>
          </div>
          <Link href={nextAction.href} className={primaryLink}>{t(nextAction.cta)}</Link>
        </Panel>
      )}

      <Link href="/companies" className={`${primaryLink} w-full lg:hidden`}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('Avaliar empresa')}
      </Link>

      <section
        aria-label={t('Métricas')}
        data-testid="reviewer-metrics"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/70 bg-border/50 min-[390px]:grid-cols-4"
      >
        <StatCard
          compact
          label={t("Publicadas")}
          value={formatCount(overview.published)}
          hint={
            last30 > 0 ? `${last30} ${last30 === 1 ? 'enviada' : 'enviadas'} em 30 dias` : undefined
          }
          hintTone="success"
          trend={trend}
          trendTone="primary"
          href="/review-dashboard/reviews"
          loading={loadingCounts}
        />
        <StatCard
          compact
          label={t("Em análise")}
          value={formatCount(overview.pending)}
          hint={
            overview.rejected > 0
              ? `${overview.rejected} para corrigir`
              : overview.pending > 0
                ? 'Aguardando moderação'
                : undefined
          }
          hintTone={overview.rejected > 0 ? 'danger' : 'warning'}
          href="/review-dashboard/reviews"
          loading={loadingCounts}
        />
        <StatCard
          compact
          label={t("Leituras")}
          value={formatCount(impact?.impacted_people)}
          hint="Das avaliações publicadas"
          loading={summaryLoading}
        />
        <StatCard
          compact
          label={t("Votos úteis")}
          value={formatCount(impact?.helpful_votes)}
          hint="Marcações de “útil”"
          loading={summaryLoading}
        />
      </section>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5">
        <div className="min-w-0 space-y-3 sm:space-y-5">
          <Panel
            flush
            title={t('Avaliações recentes')}
            action={
              <Link href="/review-dashboard/reviews" className={textLink}>
                {t('Ver todas')}
              </Link>
            }
          >
            {reviewsLoading ? (
              <div className="space-y-2 p-4" role="status" aria-label={t('Carregando avaliações')}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : recentReviews.length ? (
              <ul className="divide-y divide-border/60">
                {recentReviews.map((review) => {
                  const companyName =
                    typeof review.company === 'string'
                      ? review.company
                      : review.company?.name || 'Empresa avaliada';
                  const companyLogo =
                    typeof review.company === 'string' ? null : review.company?.logo_url;
                  return (
                    <li key={review.id}>
                      <Link
                        href={'/review-dashboard/reviews?review=' + review.id}
                        className="flex min-h-[56px] items-center gap-2 px-3 py-2 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:gap-3 sm:px-4"
                      >
                        <ReviewCompanyAvatar name={companyName} logoUrl={companyLogo} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {companyName}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            <span className="text-highlight" aria-hidden="true">
                              ★
                            </span>{' '}
                            <span className="sr-only">Nota </span>
                            {formatRating(review.rating)} · {formatReviewDate(review.created_at)}
                          </span>
                        </span>
                        <span className={cn("max-w-[40%] rounded-md border px-1.5 py-1 text-xs font-medium lg:hidden", reviewToneClasses[getReviewStatus(review.status).tone])}>
                          {t(getReviewStatus(review.status).label)}
                        </span>
                        <ReviewStatusSteps status={review.status} className="hidden shrink-0 lg:flex" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-5 py-8 text-center">
                <h3 className="text-sm font-semibold text-foreground">
                  {t('Você ainda não avaliou nenhuma empresa')}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('Compartilhe sua experiência para ajudar outras pessoas.')}
                </p>
                <Link href="/companies" className={`${primaryLink} mt-4`}>
                  {t('Encontrar empresa')}
                </Link>
              </div>
            )}
          </Panel>

          {activities.length > 0 && (
            <Panel title={t('Atividade')}>
              <ActivityTimeline items={activities} />
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-3 sm:space-y-5">
          {!firstRejected && <Panel tone="primary" aria-label={t('Próxima melhor ação')}>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
              {t(nextAction.eyebrow)}
            </p>
            <h2 className="mt-1 text-base font-semibold text-foreground">{t(nextAction.title)}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t(nextAction.description)}
            </p>
            <Link href={nextAction.href} className={`${primaryLink} mt-3`}>
              {t(nextAction.cta)}
            </Link>
          </Panel>}

          {level && (
            <Panel
              title={t('Seu nível')}
              action={
                <span className="rounded-full bg-highlight/20 px-2.5 py-0.5 text-xs font-semibold text-foreground">
                  {level.name}
                </span>
              }
            >
              <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                <span>
                  {pointsToNext !== null
                    ? `${formatCount(pointsToNext)} pontos para ${level.next}`
                    : t('Nível máximo alcançado')}
                </span>
                <span className="tabular-nums">{level.progress}%</span>
              </div>
              <ProgressBar
                className="mt-2"
                tone="highlight"
                value={level.progress}
                label={level.next ? `Progresso até o nível ${level.next}` : 'Nível máximo'}
              />
              <dl className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-muted/60 px-3 py-2">
                  <dt className="text-xs text-muted-foreground">Green score</dt>
                  <dd className="text-lg font-semibold tabular-nums text-success">
                    {formatCount(greenScore)}
                  </dd>
                </div>
                <div className="rounded-lg bg-muted/60 px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{t('Ranking regional')}</dt>
                  <dd className="text-lg font-semibold tabular-nums text-foreground">
                    {typeof gamification?.regional_ranking === 'number'
                      ? `#${gamification.regional_ranking}`
                      : '—'}
                  </dd>
                </div>
              </dl>
              <Link
                href="/review-dashboard/achievements"
                className={`${textLink} mt-3 inline-block`}
              >
                {t('Ver conquistas')}
              </Link>
            </Panel>
          )}

          {typeof profile?.completion_percent === 'number' && profile.completion_percent < 100 && (
            <Panel
              title={t('Perfil completo')}
              action={
                <span className="text-sm font-semibold tabular-nums text-foreground">
                  {profile.completion_percent}%
                </span>
              }
            >
              <ProgressBar
                value={profile.completion_percent}
                label={t('Perfil completo')}
                tone="success"
              />
              {profileItems.length > 0 && (
                <ul className="mt-3 space-y-2 text-sm">
                  {profileItems.slice(0, 5).map((item) => (
                    <li key={item.key} className="flex items-center gap-2">
                      {item.completed ? (
                        <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <Circle
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={item.completed ? 'text-muted-foreground' : 'text-foreground'}
                      >
                        <span className="sr-only">
                          {item.completed ? 'Concluído: ' : 'Pendente: '}
                        </span>
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/review-dashboard/profile" className={`${textLink} mt-3 inline-block`}>
                {t('Completar perfil')}
              </Link>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
