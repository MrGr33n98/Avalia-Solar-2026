import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Cabeçalho único das telas do dashboard (padrão Carbon).
 *
 * Fica direto no fundo da página, sem cartão em volta: trilha de navegação,
 * título em `h1`, descrição curta e ações alinhadas à direita
 * (uma primária e no máximo duas secundárias).
 */

/** Classes de botão do dashboard: 40px de altura e raio de 4px. */
export const dashboardButtonClass = 'h-10 rounded px-4 text-sm font-semibold shadow-none';

/** Botão só com ícone no dashboard: 40×40px e raio de 4px. */
export const dashboardIconButtonClass = 'h-10 w-10 rounded shadow-none';

interface DashboardPageHeaderProps {
  /** Itens da trilha, do mais geral ao atual. O último é a página atual. */
  breadcrumb?: string[];
  title: string;
  description?: ReactNode;
  /** Conteúdo extra abaixo da descrição, como um aviso de aprovação pendente. */
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function DashboardPageHeader({
  breadcrumb = [],
  title,
  description,
  meta,
  actions,
  className,
}: DashboardPageHeaderProps) {
  return (
    <header
      className={cn(
        'flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className="min-w-0">
        {breadcrumb.length > 0 && (
          <nav aria-label="Trilha de navegação" className="mb-2">
            <ol className="flex flex-wrap items-center gap-1 text-sm leading-5 text-[hsl(var(--dashboard-muted))]">
              {breadcrumb.map((item, index) => {
                const isCurrent = index === breadcrumb.length - 1;

                return (
                  <li key={`${item}-${index}`} className="flex items-center gap-1">
                    {index > 0 && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                    <span
                      aria-current={isCurrent ? 'page' : undefined}
                      className={cn(isCurrent && 'text-[hsl(var(--dashboard-ink))]')}
                    >
                      {item}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <h1 className="text-xl font-semibold leading-7 text-[hsl(var(--dashboard-ink))]">
          {title}
        </h1>

        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-5 text-[hsl(var(--dashboard-muted))]">
            {description}
          </p>
        )}

        {meta && <div className="mt-2">{meta}</div>}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
