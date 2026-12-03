import { cn } from '@/lib/utils';
import { getReviewStatus, getReviewSteps, type ReviewStepState } from '@/lib/review-status';

const dotClass: Record<ReviewStepState, string> = {
  done: 'border-success bg-success',
  current: 'border-warning bg-card',
  todo: 'border-border bg-card',
  failed: 'border-danger bg-danger',
};

const textClass: Record<ReviewStepState, string> = {
  done: 'text-success',
  current: 'text-warning',
  todo: 'text-muted-foreground',
  failed: 'text-danger',
};

/** Stepper compacto da moderação (padrão "steps" do Tabler). */
export function ReviewStatusSteps({
  status,
  className,
}: {
  status?: string | null;
  className?: string;
}) {
  const steps = getReviewSteps(status);
  const { label } = getReviewStatus(status);

  return (
    <ol aria-label={`Status: ${label}`} className={cn('flex items-center gap-1.5', className)}>
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-1.5">
          {index > 0 && (
            <span
              aria-hidden="true"
              className={cn(
                'h-px w-3 sm:w-4',
                step.state === 'todo' ? 'bg-border' : 'bg-success/50'
              )}
            />
          )}
          <span
            aria-hidden="true"
            className={cn('h-2.5 w-2.5 shrink-0 rounded-full border-2', dotClass[step.state])}
          />
          <span
            className={cn(
              'whitespace-nowrap text-xs font-medium',
              textClass[step.state],
              step.state !== 'current' &&
                step.state !== 'failed' &&
                index !== steps.length - 1 &&
                'sr-only sm:not-sr-only'
            )}
          >
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
