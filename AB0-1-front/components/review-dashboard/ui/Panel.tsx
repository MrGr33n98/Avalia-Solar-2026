import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelProps {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Remove o padding do corpo (listas com divisórias de borda a borda). */
  flush?: boolean;
  tone?: 'default' | 'primary';
  'aria-label'?: string;
}

/**
 * Superfície compacta do painel (padrão "card" do Tabler portado para tokens).
 * Cabeçalho opcional de 48px, corpo com padding de 16px.
 */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  flush = false,
  tone = 'default',
  'aria-label': ariaLabel,
}: PanelProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        'min-w-0 overflow-hidden rounded-xl border shadow-[0_1px_2px_0_rgb(15_23_42/0.04)]',
        tone === 'primary'
          ? 'border-primary/20 bg-primary/[0.06]'
          : 'border-border/70 bg-card text-card-foreground',
        className
      )}
    >
      {(title || action) && (
        <header
          className={cn(
            'flex min-h-12 items-center justify-between gap-3 px-4',
            !flush && 'pt-3',
            flush && 'border-b border-border/60 py-2.5'
          )}
        >
          <div className="min-w-0">
            {title && <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(!flush && 'p-4', !flush && (title || action) && 'pt-3', bodyClassName)}>
        {children}
      </div>
    </section>
  );
}
