import { cn } from '@/lib/utils';

export interface ActivityItem {
  id: string;
  title: string;
  time?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'highlight' | 'neutral';
}

const dot: Record<NonNullable<ActivityItem['tone']>, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  highlight: 'bg-highlight',
  neutral: 'bg-muted-foreground/50',
};

/** Linha do tempo compacta (padrão "activity/timeline" do Tabler). */
export function ActivityTimeline({
  items,
  className,
}: {
  items: ActivityItem[];
  className?: string;
}) {
  return (
    <ol className={cn('relative space-y-3.5', className)}>
      <span aria-hidden="true" className="absolute bottom-1 left-[3px] top-1 w-px bg-border/70" />
      {items.map((item) => (
        <li key={item.id} className="relative flex gap-3 pl-0">
          <span
            aria-hidden="true"
            className={cn(
              'relative mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full ring-2 ring-card',
              dot[item.tone || 'neutral']
            )}
          />
          <div className="min-w-0">
            <p className="text-sm leading-5 text-foreground">{item.title}</p>
            {item.time && <p className="text-xs text-muted-foreground">{item.time}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
