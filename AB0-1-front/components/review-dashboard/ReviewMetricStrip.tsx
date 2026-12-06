'use client';

import { cn } from '@/lib/utils';

export type ReviewMetricKey = 'all' | 'approved' | 'in_review' | 'rejected';

interface ReviewMetricStripProps {
  total: number;
  published: number;
  pending: number;
  rejected: number;
  loading?: boolean;
  active?: ReviewMetricKey;
  onSelect?: (key: ReviewMetricKey) => void;
}

const definitions: Array<{
  key: ReviewMetricKey;
  short: string;
  label: string;
  indicator: string;
}> = [
  { key: 'all', short: 'Total', label: 'Total', indicator: 'bg-primary' },
  { key: 'approved', short: 'Publ.', label: 'Publicadas', indicator: 'bg-success' },
  { key: 'in_review', short: 'Anál.', label: 'Em análise', indicator: 'bg-warning' },
  { key: 'rejected', short: 'Rej.', label: 'Rejeitadas', indicator: 'bg-danger' },
];

/** Faixa compacta de contadores, usada como filtro na página de avaliações. */
export function ReviewMetricStrip({
  total,
  published,
  pending,
  rejected,
  loading = false,
  active,
  onSelect,
}: ReviewMetricStripProps) {
  const values = { all: total, approved: published, in_review: pending, rejected };

  return (
    <section aria-label="Resumo de avaliações" className="grid grid-cols-4 gap-1.5 sm:gap-2">
      {definitions.map((item) => {
        const content = (
          <span className="flex min-w-0 items-center justify-center gap-1.5 sm:gap-2">
            <span
              aria-hidden="true"
              className={cn('h-2 w-2 shrink-0 rounded-full', item.indicator)}
            />
            <strong className="text-sm font-semibold tabular-nums text-foreground sm:text-base">
              {loading ? '—' : values[item.key]}
            </strong>
            <span className="min-w-0 truncate text-xs font-medium text-muted-foreground sm:hidden">
              {item.short}
            </span>
            <span className="hidden min-w-0 truncate text-xs font-medium text-muted-foreground sm:inline">
              {item.label}
            </span>
          </span>
        );
        const styles = cn(
          'flex min-h-11 min-w-0 items-center justify-center rounded-lg border px-1.5 py-1.5 transition-colors sm:px-3',
          active === item.key
            ? 'border-primary/50 bg-primary/10'
            : 'border-border/70 bg-card hover:border-primary/30'
        );

        return onSelect ? (
          <button
            type="button"
            aria-pressed={active === item.key}
            key={item.key}
            className={cn(
              styles,
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
            )}
            onClick={() => onSelect(item.key)}
          >
            {content}
          </button>
        ) : (
          <div key={item.key} className={styles}>
            {content}
          </div>
        );
      })}
    </section>
  );
}
