/**
 * Fonte única do status de uma avaliação no painel do avaliador.
 * Antes, rótulo e cor estavam duplicados em cada página.
 */

export type ReviewStatusKey = 'published' | 'in_review' | 'rejected' | 'archived' | 'registered';
export type ReviewStatusTone = 'success' | 'warning' | 'danger' | 'neutral';

export interface ReviewStatusInfo {
  key: ReviewStatusKey;
  label: string;
  tone: ReviewStatusTone;
}

export function getReviewStatus(status?: string | null): ReviewStatusInfo {
  switch (status) {
    case 'approved':
    case 'published':
      return { key: 'published', label: 'Publicada', tone: 'success' };
    case 'pending':
    case 'in_analysis':
      return { key: 'in_review', label: 'Em análise', tone: 'warning' };
    case 'rejected':
      return { key: 'rejected', label: 'Rejeitada', tone: 'danger' };
    case 'archived':
      return { key: 'archived', label: 'Arquivada', tone: 'neutral' };
    default:
      return { key: 'registered', label: 'Registrada', tone: 'neutral' };
  }
}

export type ReviewStepState = 'done' | 'current' | 'todo' | 'failed';

export interface ReviewStep {
  label: string;
  state: ReviewStepState;
}

/** Etapas da moderação: Enviada → Em análise → Publicada (ou Rejeitada). */
export function getReviewSteps(status?: string | null): ReviewStep[] {
  const { key } = getReviewStatus(status);
  if (key === 'published') {
    return [
      { label: 'Enviada', state: 'done' },
      { label: 'Em análise', state: 'done' },
      { label: 'Publicada', state: 'done' },
    ];
  }
  if (key === 'rejected') {
    return [
      { label: 'Enviada', state: 'done' },
      { label: 'Em análise', state: 'done' },
      { label: 'Rejeitada', state: 'failed' },
    ];
  }
  if (key === 'in_review') {
    return [
      { label: 'Enviada', state: 'done' },
      { label: 'Em análise', state: 'current' },
      { label: 'Publicada', state: 'todo' },
    ];
  }
  return [
    { label: 'Enviada', state: 'done' },
    { label: 'Em análise', state: 'todo' },
    { label: 'Publicada', state: 'todo' },
  ];
}

export const reviewToneClasses: Record<ReviewStatusTone, string> = {
  success: 'border-success/25 bg-success/10 text-success',
  warning: 'border-warning/25 bg-warning/10 text-warning',
  danger: 'border-danger/25 bg-danger/10 text-danger',
  neutral: 'border-border bg-muted text-muted-foreground',
};

export function formatReviewDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(
        date
      );
}

export function formatRating(rating?: number | null): string {
  return typeof rating === 'number' ? rating.toFixed(1).replace('.', ',') : '—';
}
