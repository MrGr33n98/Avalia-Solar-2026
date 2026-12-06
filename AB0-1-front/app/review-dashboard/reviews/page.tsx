'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { reviewsApi, type Review } from '@/lib/api';
import { formatRating, formatReviewDate, getReviewStatus } from '@/lib/review-status';
import { useDashboardContext } from '../DashboardLayoutClient';
import { ReviewCompanyAvatar } from '@/components/review-dashboard/ReviewCompanyAvatar';
import {
  ReviewMetricStrip,
  type ReviewMetricKey,
} from '@/components/review-dashboard/ReviewMetricStrip';
import { ReviewerPageHeader } from '@/components/review-dashboard/layout/ReviewerPageHeader';
import { StatusBadge } from '@/components/review-dashboard/StatusBadge';
import { ReviewStatusSteps } from '@/components/review-dashboard/ui/ReviewStatusSteps';

const fieldClass =
  'h-10 min-w-0 rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';
const outlineButton =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

function companyNameOf(review: Review) {
  return typeof review.company === 'string'
    ? review.company
    : review.company?.name || 'Empresa avaliada';
}

function companyLogoOf(review: Review) {
  return typeof review.company === 'string' ? null : review.company?.logo_url;
}

function ReviewEditForm({
  review,
  onCancel,
  onSaved,
}: {
  review: Review;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [rating, setRating] = useState(review.rating);
  const [headline, setHeadline] = useState(review.headline || '');
  const [comment, setComment] = useState(review.comment || '');
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      toast.error('Escolha uma nota entre 1 e 5.');
      return;
    }
    if (!comment.trim()) {
      toast.error('Descreva sua experiência antes de reenviar.');
      return;
    }

    setSaving(true);
    try {
      await reviewsApi.update(review.id, {
        rating,
        headline: headline.trim(),
        comment: comment.trim(),
      });
      toast.success('Avaliação enviada novamente para moderação.');
      onSaved();
    } catch (error) {
      const payload = error as { message?: string };
      toast.error(payload.message || 'Não foi possível enviar a avaliação. Verifique os campos.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={save}
      className="mt-3 space-y-3 border-t border-border/60 pt-3"
      aria-label="Corrigir avaliação"
    >
      <div className="grid grid-cols-[108px_1fr] gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Nota
          <select
            value={rating}
            onChange={(event) => setRating(Number(event.target.value))}
            className={fieldClass}
            required
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value} / 5
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Título
          <input
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            maxLength={120}
            placeholder="Resuma sua experiência"
            className={fieldClass}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Sua experiência
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={500}
          minLength={1}
          required
          rows={4}
          className="w-full rounded-lg border border-input bg-card p-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span className="self-end text-xs tabular-nums text-muted-foreground">
          {comment.length} / 500
        </span>
      </label>
      <p className="text-xs leading-5 text-muted-foreground">
        Ao salvar, o status voltará para Em análise. A equipe fará uma nova moderação.
      </p>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? 'Enviando…' : 'Corrigir e reenviar'}
        </button>
        <button type="button" onClick={onCancel} className={outlineButton}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function AvaliacoesPage() {
  const { t } = useDashboardCopy();
  const { reviews, reviewsLoading, reviewsError, onRefresh } = useDashboardContext();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReviewMetricKey>('all');
  const [sortBy, setSortBy] = useState('recent');
  const [expandedReviewId, setExpandedReviewId] = useState<number | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);

  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get('review');
    if (target && /^\d+$/.test(target)) setExpandedReviewId(Number(target));
  }, []);

  const counts = useMemo(
    () => ({
      total: reviews.length,
      published: reviews.filter((review) => getReviewStatus(review.status).key === 'published')
        .length,
      pending: reviews.filter((review) => getReviewStatus(review.status).key === 'in_review')
        .length,
      rejected: reviews.filter((review) => getReviewStatus(review.status).key === 'rejected')
        .length,
    }),
    [reviews]
  );

  const visibleReviews = useMemo(
    () =>
      reviews
        .filter((review) => {
          const key = getReviewStatus(review.status).key;
          if (statusFilter === 'approved' && key !== 'published') return false;
          if (statusFilter === 'rejected' && key !== 'rejected') return false;
          if (statusFilter === 'in_review' && key !== 'in_review') return false;
          const query = search.trim().toLocaleLowerCase('pt-BR');
          return (
            !query ||
            (companyNameOf(review) + ' ' + (review.headline || ''))
              .toLocaleLowerCase('pt-BR')
              .includes(query)
          );
        })
        .sort((a, b) => {
          if (sortBy === 'oldest')
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          if (sortBy === 'rating_desc') return (b.rating || 0) - (a.rating || 0);
          if (sortBy === 'rating_asc') return (a.rating || 0) - (b.rating || 0);
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }),
    [reviews, search, sortBy, statusFilter]
  );

  async function shareReview(review: Review) {
    const slug = typeof review.company === 'string' ? null : review.company?.slug;
    if (!slug || getReviewStatus(review.status).key !== 'published') return;
    const url = new URL(
      '/companies/' + encodeURIComponent(slug) + '#reviews',
      window.location.origin
    ).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Minha avaliação no Avalia Solar', url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link da empresa copiado.');
      }
    } catch (error) {
      if ((error as { name?: string }).name !== 'AbortError') {
        toast.error('Não foi possível compartilhar.');
      }
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 pb-6">
      <ReviewerPageHeader
        eyebrow="Central de avaliações"
        title={t('Minhas avaliações')}
        description="Gerencie suas experiências e acompanhe a moderação."
        action={
          <Link href="/companies" className={primaryButton}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('Nova avaliação')}
          </Link>
        }
      />

      <ReviewMetricStrip
        total={counts.total}
        published={counts.published}
        pending={counts.pending}
        rejected={counts.rejected}
        loading={reviewsLoading}
        active={statusFilter}
        onSelect={setStatusFilter}
      />

      <section
        aria-label="Filtros de avaliações"
        className="grid grid-cols-[1fr_136px] gap-2 sm:grid-cols-[1fr_180px]"
      >
        <label className="sr-only" htmlFor="reviews-search">
          Buscar avaliações
        </label>
        <span className="relative min-w-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="reviews-search"
            type="search"
            value={search}
            placeholder="Buscar empresa ou título"
            onChange={(event) => setSearch(event.target.value)}
            className={`${fieldClass} w-full pl-9`}
          />
        </span>
        <label className="sr-only" htmlFor="reviews-sort">
          Ordenar avaliações
        </label>
        <select
          id="reviews-sort"
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
          className={fieldClass}
        >
          <option value="recent">Mais recentes</option>
          <option value="oldest">{t('Mais antigas')}</option>
          <option value="rating_desc">Maior nota</option>
          <option value="rating_asc">Menor nota</option>
        </select>
      </section>

      {reviewsError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-foreground"
        >
          <span>{reviewsError}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-9 shrink-0 font-semibold text-primary underline underline-offset-2"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {reviewsLoading ? (
        <div className="space-y-2" role="status" aria-label="Carregando suas avaliações">
          {[0, 1, 2].map((value) => (
            <div key={value} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : visibleReviews.length ? (
        <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card shadow-[0_1px_2px_0_rgb(15_23_42/0.04)]">
          {visibleReviews.map((review) => {
            const companyName = companyNameOf(review);
            const expanded = expandedReviewId === review.id;
            const editing = editingReviewId === review.id;
            const statusKey = getReviewStatus(review.status).key;
            const canEdit = statusKey === 'rejected' || statusKey === 'in_review';
            return (
              <article key={review.id} className="px-3 py-3 sm:px-4">
                <div className="flex items-center gap-3">
                  <ReviewCompanyAvatar
                    name={companyName}
                    logoUrl={companyLogoOf(review)}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-semibold text-foreground">
                      {companyName}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <span className="text-highlight" aria-hidden="true">
                        ★
                      </span>{' '}
                      <span className="sr-only">Nota </span>
                      {formatRating(review.rating)} / 5 · {formatReviewDate(review.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={review.status || ''} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 pl-12">
                  <p className="min-w-0 truncate text-sm text-muted-foreground">
                    {review.headline || 'Avaliação da experiência'}
                  </p>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={'review-detail-' + review.id}
                    onClick={() => {
                      setExpandedReviewId(expanded ? null : review.id);
                      setEditingReviewId(null);
                    }}
                    className="min-h-9 shrink-0 rounded-lg px-2.5 text-sm font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {expanded ? 'Fechar' : 'Ver detalhes'}
                  </button>
                </div>

                {expanded && (
                  <div
                    id={'review-detail-' + review.id}
                    className="mt-3 space-y-3 border-t border-border/60 pt-3 sm:pl-12"
                  >
                    <ReviewStatusSteps status={review.status} />
                    {statusKey === 'rejected' && (
                      <div className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-sm leading-5 text-foreground">
                        <strong className="block text-danger">
                          A avaliação precisa de ajustes
                        </strong>
                        {review.moderation_notes ||
                          'Consulte os critérios da plataforma antes de reenviar sua avaliação.'}
                        {review.moderated_at && (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            Decisão: {formatReviewDate(review.moderated_at)}
                          </span>
                        )}
                      </div>
                    )}
                    {editing ? (
                      <ReviewEditForm
                        key={review.id}
                        review={review}
                        onCancel={() => setEditingReviewId(null)}
                        onSaved={() => {
                          setEditingReviewId(null);
                          onRefresh();
                        }}
                      />
                    ) : (
                      <>
                        <p className="whitespace-pre-line text-sm leading-6 text-foreground">
                          {review.comment || 'Sem comentário registrado.'}
                        </p>
                        {review.reply && (
                          <div className="rounded-lg border border-primary/20 bg-primary/[0.06] px-3 py-2">
                            <strong className="block text-xs font-semibold text-primary">
                              Resposta da empresa
                            </strong>
                            <p className="mt-1 text-sm leading-5 text-foreground">{review.reply}</p>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setEditingReviewId(review.id)}
                              className={statusKey === 'rejected' ? primaryButton : outlineButton}
                            >
                              {statusKey === 'rejected'
                                ? 'Corrigir e reenviar'
                                : 'Editar avaliação'}
                            </button>
                          )}
                          {statusKey === 'published' &&
                            typeof review.company !== 'string' &&
                            review.company?.slug && (
                              <button
                                type="button"
                                onClick={() => void shareReview(review)}
                                className={outlineButton}
                              >
                                Compartilhar
                              </button>
                            )}
                          {statusKey === 'published' && (
                            <p className="text-xs text-muted-foreground">
                              Conteúdo publicado e protegido por moderação.
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-border/70 bg-card px-5 py-9 text-center">
          <h2 className="text-sm font-semibold text-foreground">Nenhuma avaliação encontrada</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ajuste os filtros ou avalie uma empresa.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setSearch('');
            }}
            className={`${outlineButton} mt-4`}
          >
            Limpar filtros
          </button>
        </div>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        Avaliações rejeitadas podem ser corrigidas e reenviadas. Alterações de avaliações publicadas
        exigem um fluxo versionado de moderação.
      </p>
    </div>
  );
}
