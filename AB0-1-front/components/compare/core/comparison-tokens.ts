export type ComparisonDomain = 'product' | 'company';

/**
 * Canonical V4.1 responsive modal widths by selection count (WebApp).
 * Always bounded by available viewport width on smaller devices.
 */
export function comparisonModalWidthClass(count: number): string {
  if (count <= 1) return 'sm:max-w-[440px]';
  if (count === 2) return 'sm:max-w-[880px]';
  if (count === 3) return 'sm:max-w-[1040px]';
  return 'sm:max-w-[1200px]';
}

export const COMPARISON_DOCK_TOKENS = {
  surface:
    'rounded-[16px] sm:rounded-[18px] border border-blue-500/25 bg-white/95 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md transition-all duration-150 motion-reduce:transition-none',
  minimizedSurface:
    'rounded-full border border-blue-500/30 bg-white/95 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.16)] backdrop-blur-md transition-all duration-150 motion-reduce:transition-none',
  primaryCta:
    'inline-flex h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3.5 sm:px-4 text-[13px] sm:text-[14px] font-semibold text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 active:scale-[0.98] motion-reduce:transition-none',
  secondaryCta:
    'inline-flex h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
  iconButton:
    'flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
} as const;

const FAMILY_BENEFITS: Record<string, string> = {
  'solar.painel': 'Compare potência e eficiência',
  'solar.inversor': 'Compare potência, MPPT e tecnologia',
  'solar.bateria': 'Compare capacidade e desempenho',
  'solar.kit': 'Compare potência e geração estimada',
  'ev.wallbox': 'Compare potência e conectividade',
  'ev.dc_rapido': 'Compare potência e conectores',
};

export interface ComparisonDockCopy {
  title: string;
  subtitle: string;
  ctaLabel: string;
  minimizedLabel: string;
}

export function getComparisonDockCopy({
  domain,
  count,
  family,
  heterogeneous = false,
}: {
  domain: ComparisonDomain;
  count: number;
  family?: string;
  heterogeneous?: boolean;
}): ComparisonDockCopy {
  if (domain === 'company') {
    if (count <= 1) {
      return {
        title: '1 empresa selecionada',
        subtitle: 'Adicione outra para comparar',
        ctaLabel: 'Adicionar',
        minimizedLabel: `Comparar · ${count}`,
      };
    }
    return {
      title: count >= 4 ? 'Seleção completa' : `${count} empresas selecionadas`,
      subtitle: 'Compare avaliações e serviços',
      ctaLabel: 'Comparar agora',
      minimizedLabel: `Comparar · ${count}`,
    };
  }

  if (count <= 1) {
    return {
      title: '1 produto selecionado',
      subtitle: 'Adicione outro para comparar',
      ctaLabel: 'Adicionar',
      minimizedLabel: `Comparar · ${count}`,
    };
  }

  const familySubtitle = heterogeneous
    ? 'Consulte as características de cada equipamento'
    : family && FAMILY_BENEFITS[family]
      ? FAMILY_BENEFITS[family]
      : count === 2
        ? 'Analise lado a lado'
        : count === 3
          ? 'Explore as diferenças'
          : 'Compare os quatro equipamentos';

  return {
    title: count >= 4 ? 'Seleção completa' : `${count} produtos selecionados`,
    subtitle: familySubtitle,
    ctaLabel: 'Comparar agora',
    minimizedLabel: `Comparar · ${count}`,
  };
}

