import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Sparkline } from './Sparkline';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const toneText: Record<Tone, string> = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  neutral: 'text-muted-foreground',
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  hintTone?: Tone;
  trend?: Array<number | null | undefined>;
  trendTone?: Tone;
  href?: string;
  loading?: boolean;
  compact?: boolean;
}

/** Card de métrica compacto (padrão "card-sm + sparkline" do Tabler). */
export function StatCard({
  label,
  value,
  hint,
  hintTone = 'neutral',
  trend,
  trendTone = 'primary',
  href,
  loading = false,
  compact = false,
}: StatCardProps) {
  const body = (
    <>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className={cn("flex items-end justify-between", compact ? "mt-1 flex-wrap gap-1" : "mt-1.5 gap-3")}>
        <span className={cn("font-semibold leading-none tabular-nums tracking-tight text-foreground", compact ? "text-xl sm:text-2xl" : "text-2xl")}>
          {loading ? (
            <span className="inline-block h-6 w-12 animate-pulse rounded bg-muted" />
          ) : (
            value
          )}
        </span>
        {!loading && trend && <Sparkline values={trend} className={toneText[trendTone]} width={compact ? 44 : 88} height={compact ? 16 : 28} />}
      </span>
      {hint && !loading && (
        <span className={cn('text-xs font-medium', compact ? 'mt-1 break-words leading-tight' : 'mt-1.5', toneText[hintTone])}>{hint}</span>
      )}
    </>
  );

  const className = cn(
    'flex min-w-0 flex-col bg-card',
    compact ? 'min-h-11 p-2 sm:p-3' : 'rounded-xl border border-border/70 p-3.5 shadow-[0_1px_2px_0_rgb(15_23_42/0.04)] sm:p-4'
  );

  return href ? (
    <Link
      href={href}
      className={cn(
        className,
        'transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
