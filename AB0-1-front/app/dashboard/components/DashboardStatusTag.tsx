import { cn } from '@/lib/utils';

/**
 * Tag de status única do dashboard (padrão Carbon): texto em caixa de frase,
 * 12px, largura pelo conteúdo e cor pelo papel do status.
 */

export type DashboardStatusTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const TONE_CLASS: Record<DashboardStatusTone, string> = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  info: 'bg-blue-50 text-blue-700 ring-blue-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-rose-50 text-rose-700 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
};

/** Status conhecidos do dashboard → rótulo e tom. */
const KNOWN_STATUS: Record<string, { label: string; tone: DashboardStatusTone }> = {
  active: { label: 'Publicado', tone: 'success' },
  published: { label: 'Publicado', tone: 'success' },
  approved: { label: 'Aprovado', tone: 'success' },
  draft: { label: 'Rascunho', tone: 'info' },
  pending: { label: 'Pendente', tone: 'warning' },
  pending_review: { label: 'Em revisão', tone: 'warning' },
  rejected: { label: 'Recusado', tone: 'danger' },
  disabled: { label: 'Desativado', tone: 'danger' },
  inactive: { label: 'Inativo', tone: 'neutral' },
  archived: { label: 'Arquivado', tone: 'neutral' },
};

export function resolveDashboardStatus(status?: string | null) {
  return KNOWN_STATUS[status ?? ''] ?? { label: status || 'Sem status', tone: 'neutral' as const };
}

interface DashboardStatusTagProps {
  /** Código do status vindo da API (ex.: `published`, `draft`). */
  status?: string | null;
  /** Sobrescreve o rótulo padrão do status. */
  label?: string;
  /** Sobrescreve o tom padrão do status. */
  tone?: DashboardStatusTone;
  className?: string;
}

export function DashboardStatusTag({ status, label, tone, className }: DashboardStatusTagProps) {
  const resolved = resolveDashboardStatus(status);

  return (
    <span
      className={cn(
        'inline-flex h-6 w-fit shrink-0 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium ring-1 ring-inset',
        TONE_CLASS[tone ?? resolved.tone],
        className
      )}
    >
      {label ?? resolved.label}
    </span>
  );
}
