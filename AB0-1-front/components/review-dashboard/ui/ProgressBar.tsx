import { cn } from '@/lib/utils';

interface ProgressBarProps {
  value: number;
  label: string;
  tone?: 'highlight' | 'primary' | 'success';
  className?: string;
}

const toneBar = {
  highlight: 'bg-highlight',
  primary: 'bg-primary',
  success: 'bg-success',
};

export function ProgressBar({ value, label, tone = 'primary', className }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none',
          toneBar[tone]
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
