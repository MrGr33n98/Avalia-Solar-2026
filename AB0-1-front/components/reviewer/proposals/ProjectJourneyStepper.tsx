'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BuyerProjectStep {
  id: number;
  label: string;
  shortLabel: string;
  done: boolean;
  active: boolean;
}

interface ProjectJourneyStepperProps {
  steps: BuyerProjectStep[];
}

/** Connected compact journey; only the rail may scroll on narrow containers. */
export function ProjectJourneyStepper({ steps }: ProjectJourneyStepperProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLLIElement>(null);
  const activeStep = steps.find((step) => step.active)?.id;

  useEffect(() => {
    const rail = railRef.current;
    const current = activeRef.current;
    if (!rail || !current || rail.scrollWidth <= rail.clientWidth) return;
    if (typeof rail.scrollTo === 'function') {
      rail.scrollTo({
        left: Math.max(0, current.offsetLeft - rail.offsetLeft - 12),
        behavior: 'auto',
      });
    }
  }, [activeStep]);

  return (
    <div
      ref={railRef}
      role="region"
      aria-label="Etapas do projeto"
      data-testid="buyer-project-stepper"
      tabIndex={0}
      className="w-full overflow-x-auto overscroll-x-contain pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
    >
      <ol className="grid w-full min-w-[280px] grid-cols-5 items-start">
        {steps.map((step) => (
          <li
            key={step.id}
            ref={step.active ? activeRef : null}
            aria-current={step.active ? 'step' : undefined}
            aria-label={`${step.label} — ${step.done ? 'concluída' : step.active ? 'etapa atual' : 'pendente'}`}
            className={cn(
              'relative flex min-h-[44px] min-w-0 flex-col items-center justify-start gap-1 pt-0.5 text-center after:absolute after:left-1/2 after:top-[13px] after:h-px after:w-full last:after:hidden',
              step.active
                ? 'text-blue-700 after:bg-slate-200'
                : step.done
                  ? 'text-emerald-800 after:bg-emerald-500'
                  : 'text-slate-600 after:bg-slate-200'
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold leading-none ring-4 ring-white',
                step.active
                  ? 'bg-blue-600 text-white'
                  : step.done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
              )}
            >
              {step.done ? <Check className="h-3 w-3" strokeWidth={2.5} /> : step.id}
            </span>
            <span aria-hidden="true" className="block whitespace-nowrap text-[10px] font-semibold leading-4 sm:text-xs">
              {step.shortLabel}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
