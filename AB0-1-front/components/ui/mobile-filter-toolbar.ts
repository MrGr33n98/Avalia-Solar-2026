import { cn } from '@/lib/utils';

// AS-EDS: geometria visual de 36px dentro de um alvo real de 44px.
// A camada decorativa não intercepta cliques nem altera a geometria do botão.
export const mobileFilterToolbarClass =
  'w-full min-w-0 items-center gap-1.5 select-none';

const baseChipClass =
  'relative isolate flex h-11 min-h-11 w-full min-w-0 items-center justify-center gap-0.5 ' +
  'rounded-md bg-transparent px-0 text-[10px] font-medium leading-none whitespace-nowrap touch-manipulation ' +
  'min-[350px]:gap-1 min-[350px]:px-0.5 min-[390px]:px-1 min-[390px]:text-[11px] ' +
  'before:pointer-events-none before:absolute before:inset-x-0 before:inset-y-1 before:-z-10 ' +
  "before:rounded-md before:border before:content-[''] " +
  'motion-safe:before:transition-colors motion-safe:before:duration-150 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1';

export function mobileFilterChipClass(variant: 'default' | 'primary' | 'selected' | 'primary-selected') {
  return cn(
    baseChipClass,
    {
      default: 'text-foreground before:border-brand-borderSoft before:bg-card hover:before:border-border dark:before:border-border',
      primary: 'text-background before:border-foreground before:bg-foreground',
      selected: 'text-blue-700 before:border-blue-200 before:bg-brand-blue-soft dark:text-blue-200 dark:before:border-blue-700 dark:before:bg-blue-950',
      'primary-selected': 'text-white before:border-brand-blue before:bg-brand-blue',
    }[variant]
  );
}
