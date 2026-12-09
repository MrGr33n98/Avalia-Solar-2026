'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export type PaginationToken = number | 'ellipsis';

/**
 * Computes a bounded pagination window (max 7 tokens) so 12,000+ products (~992 pages)
 * never flood the DOM with hundreds of page buttons (RC10 / T12).
 */
export function getPaginationRange(
  currentPage: number,
  totalPages: number
): PaginationToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const tokens: PaginationToken[] = [1];

  const windowStart = Math.max(2, safeCurrent - 1);
  const windowEnd = Math.min(totalPages - 1, safeCurrent + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis');
  }

  for (let page = windowStart; page <= windowEnd; page += 1) {
    tokens.push(page);
  }

  if (windowEnd < totalPages - 1) {
    tokens.push('ellipsis');
  }

  tokens.push(totalPages);
  return tokens;
}

interface CompactPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function CompactPagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: CompactPaginationProps) {
  if (totalPages <= 1) return null;

  const tokens = getPaginationRange(currentPage, totalPages);

  return (
    <nav
      aria-label="Paginação de produtos"
      data-testid="compact-pagination"
      className={cn('flex items-center justify-center gap-1 pt-4', className)}
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        aria-label="Página anterior"
        className="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40 sm:px-3"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Anterior</span>
      </button>

      <div className="flex items-center gap-1">
        {tokens.map((token, index) =>
          token === 'ellipsis' ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="flex h-[44px] w-7 items-center justify-center text-xs font-semibold text-slate-400"
            >
              …
            </span>
          ) : (
            <button
              key={token}
              type="button"
              onClick={() => onPageChange(token)}
              aria-current={token === currentPage ? 'page' : undefined}
              className={cn(
                'flex h-[44px] min-w-[40px] items-center justify-center rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                token === currentPage
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              {token.toLocaleString('pt-BR')}
            </button>
          )
        )}
      </div>

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        aria-label="Próxima página"
        className="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40 sm:px-3"
      >
        <span className="hidden sm:inline">Próxima</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}

