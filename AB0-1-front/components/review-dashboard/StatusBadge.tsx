'use client';

import { cn } from '@/lib/utils';
import { getReviewStatus, reviewToneClasses } from '@/lib/review-status';

interface StatusBadgeProps {
  status:
    | 'active'
    | 'pending'
    | 'draft'
    | 'approved'
    | 'rejected'
    | 'in_analysis'
    | 'archived'
    | string;
  label?: string;
  className?: string;
}

/** Badge de status de avaliação; rótulo e cor vêm de `lib/review-status`. */
export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const info = getReviewStatus(status);

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium',
        reviewToneClasses[info.tone],
        className
      )}
    >
      {label || info.label}
    </span>
  );
}
