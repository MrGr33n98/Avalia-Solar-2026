import { cn } from '@/lib/utils';

interface SparklineProps {
  values: Array<number | null | undefined>;
  className?: string;
  width?: number;
  height?: number;
}

/** Linha de tendência decorativa; o valor e o texto ao lado carregam a informação. */
export function Sparkline({ values, className, width = 88, height = 28 }: SparklineProps) {
  const points = values.map((value) =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0
  );
  if (points.length < 2 || points.every((value) => value === 0)) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const pad = 2;
  const step = (width - pad * 2) / (points.length - 1);
  const path = points
    .map((value, index) => {
      const x = pad + index * step;
      const y = pad + (height - pad * 2) * (1 - (value - min) / range);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0 text-primary', className)}
    >
      <path
        d={path}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
