import type { MarketplaceProposal, MarketplaceProposalProject } from '@/lib/api';

export const proposalStatuses: Record<string, string> = {
  draft: 'Em preparação',
  sent: 'Recebida',
  viewed: 'Visualizada',
  under_review: 'Em análise',
  negotiating: 'Em negociação',
  meeting_scheduled: 'Reunião solicitada',
  accepted: 'Escolhida',
  declined: 'Recusada',
  not_selected: 'Não escolhida',
  closed_after_selection: 'Encerrada',
  withdrawn: 'Retirada',
  expired: 'Expirada',
};

export const actionableStatuses = [
  'sent',
  'viewed',
  'under_review',
  'negotiating',
  'meeting_scheduled',
];

export function isProjectComplete(project?: MarketplaceProposalProject | null) {
  return project?.status === 'completed';
}

export function canDecide(proposal: MarketplaceProposal) {
  const expiry = proposal.expires_at || proposal.version?.valid_until;
  // Datas sem horário são válidas até o fim do dia local.
  const expiresAt = expiry && new Date(expiry.length === 10 ? `${expiry}T23:59:59` : expiry);
  return (
    !proposal.revision_pending &&
    !!proposal.version &&
    actionableStatuses.includes(proposal.status) &&
    (!expiresAt || expiresAt.getTime() > Date.now())
  );
}

export function proposalStatus(proposal: MarketplaceProposal) {
  if (isProjectComplete(proposal.project)) return 'Projeto concluído';
  if (proposal.revision_pending) return 'Em atualização';
  if (proposal.status === 'accepted')
    return proposal.project?.status === 'cancelled' ? 'Projeto cancelado' : 'Em andamento';
  if (proposal.version && actionableStatuses.includes(proposal.status) && !canDecide(proposal))
    return 'Expirada';
  return proposalStatuses[proposal.status] || 'Status não informado';
}

export function formatMoney(cents?: number | null, currency = 'BRL') {
  if (cents == null) return 'Não informado';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(cents / 100);
}

export function formatDate(value?: string | null, withTime = false) {
  if (!value) return 'Não informado';
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(parsed.getTime())) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
  }).format(parsed);
}

export function proposalChatUrl(proposal: MarketplaceProposal) {
  return `/review-dashboard/proposals?proposal=${proposal.id}&view=conversation`;
}

export const technicalFields = [
  {
    label: 'Potência instalada',
    keys: ['system_power', 'power_kwp', 'installed_power', 'potencia'],
  },
  {
    label: 'Geração estimada',
    keys: ['monthly_generation', 'generation_kwh', 'estimated_generation', 'geracao'],
  },
  { label: 'Tipo de sistema', keys: ['system_type', 'tipo_sistema'] },
  { label: 'Economia estimada', keys: ['monthly_savings', 'estimated_savings', 'economia'] },
  { label: 'Garantia', keys: ['warranty', 'garantia'] },
  { label: 'Prazo de instalação', keys: ['installation_deadline', 'installation_time', 'prazo'] },
  { label: 'Condições de pagamento', keys: ['payment', 'payment_terms', 'pagamento'] },
];

export function termValue(proposal: MarketplaceProposal, keys: string[]) {
  return proposal.version?.terms.find((term) => keys.includes(term.key))?.value || 'Não informado';
}

export function getProposalRawTerm(proposal: MarketplaceProposal, keys: string[]): string | null {
  const match = proposal.version?.terms.find((term) => keys.includes(term.key));
  return match && match.value ? match.value : null;
}

export function getProposalLocation(proposal: MarketplaceProposal): string {
  const companyLoc = [proposal.company.city, proposal.company.state].filter(Boolean).join(', ');
  if (companyLoc) return companyLoc;
  const reqLoc = [proposal.request?.city, proposal.request?.state].filter(Boolean).join(', ');
  if (reqLoc) return reqLoc;
  return 'Não informado';
}

export function getProposalDisplayPrice(proposal: MarketplaceProposal) {
  if (proposal.version?.total_cents != null && proposal.version.total_cents > 0) {
    return {
      formatted: formatMoney(proposal.version.total_cents, proposal.version.currency),
      rawCents: proposal.version.total_cents,
      isAvailable: true,
    };
  }
  if (proposal.total_cents != null && proposal.total_cents > 0) {
    return {
      formatted: formatMoney(proposal.total_cents, proposal.currency),
      rawCents: proposal.total_cents,
      isAvailable: true,
    };
  }
  return {
    formatted: 'Aguardando empresa',
    rawCents: null,
    isAvailable: false,
  };
}

export function getProposalStatusTone(proposal: MarketplaceProposal): {
  badgeTone: string;
  dotTone: string;
} {
  if (isProjectComplete(proposal.project)) {
    return { badgeTone: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotTone: 'bg-emerald-500' };
  }
  if (proposal.status === 'accepted') {
    return { badgeTone: 'bg-blue-50 text-blue-800 border-blue-200', dotTone: 'bg-blue-500' };
  }
  if (proposal.status === 'sent') {
    return { badgeTone: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotTone: 'bg-emerald-500' };
  }
  if (proposal.status === 'viewed') {
    return { badgeTone: 'bg-violet-50 text-violet-800 border-violet-200', dotTone: 'bg-violet-500' };
  }
  if (proposal.status === 'negotiating' || proposal.status === 'meeting_scheduled') {
    return { badgeTone: 'bg-amber-50 text-amber-800 border-amber-200', dotTone: 'bg-amber-500' };
  }
  if (proposal.status === 'declined' || proposal.status === 'withdrawn') {
    return { badgeTone: 'bg-rose-50 text-rose-800 border-rose-200', dotTone: 'bg-rose-500' };
  }
  return { badgeTone: 'bg-slate-100 text-slate-700 border-slate-200', dotTone: 'bg-slate-400' };
}

export function formatPowerTerm(raw?: string | number | null): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  if (/kwp|kw/i.test(str)) return str;
  const numeric = str.replace(',', '.');
  if (!Number.isNaN(Number(numeric))) {
    return `${str.replace('.', ',')} kWp`;
  }
  return str;
}

export function formatGenerationTerm(raw?: string | number | null): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  if (/kwh/i.test(str)) return str;
  const numeric = str.replace(',', '.');
  if (!Number.isNaN(Number(numeric))) {
    const num = Number(numeric);
    return `${new Intl.NumberFormat('pt-BR').format(num)} kWh/mês`;
  }
  return str;
}

export function formatDeadlineTerm(raw?: string | number | null): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  if (/dia|mês|mes|semana/i.test(str)) return str;
  if (!Number.isNaN(Number(str))) {
    return `${str} dias`;
  }
  return str;
}

export function formatWarrantyTerm(raw?: string | number | null): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  if (/ano|mês|mes/i.test(str)) return str;
  if (!Number.isNaN(Number(str))) {
    return `${str} anos`;
  }
  return str;
}

export interface ProposalCardMetric {
  key: string;
  label: string;
  value: string;
}

export function getProposalCardMetrics(proposal: MarketplaceProposal): ProposalCardMetric[] {
  const metrics: ProposalCardMetric[] = [];

  const rawPower = getProposalRawTerm(proposal, [
    'system_power',
    'power_kwp',
    'installed_power',
    'potencia',
  ]);
  const power = formatPowerTerm(rawPower);
  if (power) metrics.push({ key: 'power', label: 'Potência', value: power });

  const rawGen = getProposalRawTerm(proposal, [
    'monthly_generation',
    'generation_kwh',
    'estimated_generation',
    'geracao',
  ]);
  const gen = formatGenerationTerm(rawGen);
  if (gen) metrics.push({ key: 'generation', label: 'Geração estimada', value: gen });

  const rawWarranty = getProposalRawTerm(proposal, ['warranty', 'garantia']);
  const warranty = formatWarrantyTerm(rawWarranty);
  if (warranty) metrics.push({ key: 'warranty', label: 'Garantia', value: warranty });

  const rawDeadline = getProposalRawTerm(proposal, [
    'installation_deadline',
    'installation_time',
    'prazo',
  ]);
  const deadline = formatDeadlineTerm(rawDeadline);
  if (deadline) {
    metrics.push({ key: 'deadline', label: 'Prazo', value: deadline });
  } else {
    const payment = getProposalRawTerm(proposal, ['payment', 'payment_terms', 'pagamento', 'financiamento']);
    if (payment) metrics.push({ key: 'payment', label: 'Pagamento', value: payment });
  }

  return metrics.slice(0, 4);
}

export interface BuyerProjectGroup {
  id: number;
  title: string;
  vertical?: string | null;
  profile?: string | null;
  city?: string | null;
  state?: string | null;
  location: string;
  powerEstimate?: string | null;
  proposals: MarketplaceProposal[];
  receivedCount: number;
  underReviewCount: number;
  acceptedCount: number;
  declinedCount: number;
  totalProposals: number;
  createdAt?: string | null;
}

export function groupProposalsByProject(proposals: MarketplaceProposal[]): BuyerProjectGroup[] {
  const map = new Map<number, MarketplaceProposal[]>();

  for (const proposal of proposals) {
    const projectId = proposal.request?.id || proposal.lead?.id || proposal.id;
    if (!map.has(projectId)) {
      map.set(projectId, []);
    }
    map.get(projectId)!.push(proposal);
  }

  const groups: BuyerProjectGroup[] = [];

  for (const [id, projectProposals] of map.entries()) {
    const first = projectProposals[0];
    const profile = first.request?.project_profile || first.lead?.project_profile || 'residential';
    const projectTitles: Record<string, string> = {
      residential: 'Projeto Residencial',
      commercial: 'Projeto Comercial',
      industrial: 'Projeto Industrial',
      rural: 'Projeto Rural',
    };
    const title =
      projectTitles[profile] ||
      `Projeto ${profile.charAt(0).toUpperCase() + profile.slice(1)}`;
    const city = first.request?.city || first.lead?.city || first.company.city;
    const state = first.request?.state || first.lead?.state || first.company.state;
    const location = [city, state].filter(Boolean).join(', ') || 'Local não informado';

    let powerEstimate: string | null = null;
    for (const p of projectProposals) {
      const pwr = getProposalRawTerm(p, ['system_power', 'power_kwp', 'installed_power', 'potencia']);
      if (pwr) {
        powerEstimate = formatPowerTerm(pwr);
        break;
      }
    }
    if (!powerEstimate && first.lead?.monthly_kwh) {
      powerEstimate = `${new Intl.NumberFormat('pt-BR').format(first.lead.monthly_kwh)} kWh/mês`;
    }

    const receivedCount = projectProposals.filter(isProposalReceived).length;
    const underReviewCount = projectProposals.filter(
      (p) =>
        p.status === 'draft' ||
        p.status === 'under_review' ||
        p.status === 'negotiating' ||
        p.status === 'meeting_scheduled'
    ).length;
    const acceptedCount = projectProposals.filter(
      (p) => p.status === 'accepted' || isProjectComplete(p.project)
    ).length;
    const declinedCount = projectProposals.filter(
      (p) =>
        p.status === 'declined' ||
        p.status === 'not_selected' ||
        p.status === 'withdrawn' ||
        p.status === 'expired'
    ).length;

    groups.push({
      id,
      title,
      vertical: first.request?.vertical || first.lead?.product_vertical,
      profile,
      city,
      state,
      location,
      powerEstimate,
      proposals: projectProposals,
      receivedCount,
      underReviewCount,
      acceptedCount,
      declinedCount,
      totalProposals: projectProposals.length,
      createdAt: first.request?.created_at || first.created_at,
    });
  }

  return groups;
}


export const projectProfileLabels: Record<string, string> = {
  residential: 'Sistema residencial',
  commercial: 'Soluções comerciais',
  industrial: 'Soluções industriais',
  rural: 'Soluções rurais',
};

/** Rótulo i18n do perfil do projeto; retorna null quando não informado ou desconhecido. */
export function getProposalSolutionLabel(proposal: MarketplaceProposal): string | null {
  const profile = proposal.request?.project_profile;
  return (profile && projectProfileLabels[profile]) || null;
}

/** Data relativa em pt-BR (Hoje, Ontem, dd/mm/aaaa). */
export function formatRelativeDay(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOf(new Date()) - startOf(date)) / 86_400_000);
  if (diffDays === 0) return 'hoje';
  if (diffDays === 1) return 'ontem';
  return formatDate(value);
}

export function hasPublishedVersion(proposal: MarketplaceProposal) {
  return Boolean(proposal.version);
}

export const closedStatuses = [
  'declined',
  'not_selected',
  'closed_after_selection',
  'withdrawn',
  'expired',
  'cancelled',
];

export function isProposalActive(proposal: MarketplaceProposal) {
  return !closedStatuses.includes(proposal.status) && !isProjectComplete(proposal.project);
}

export function isProposalReceived(proposal: MarketplaceProposal) {
  return hasPublishedVersion(proposal) && isProposalActive(proposal);
}

/** Proposta ainda sem versão publicada pela empresa. */
export function isProposalAwaiting(proposal: MarketplaceProposal) {
  return !hasPublishedVersion(proposal) && isProposalActive(proposal);
}

export function isProposalCompleted(proposal: MarketplaceProposal) {
  return proposal.status === 'completed' || isProjectComplete(proposal.project);
}

/** Extrai a potência numérica em kWp da proposta (se disponível) */
export function getProposalNumericPower(proposal: MarketplaceProposal): number | null {
  const rawPower = getProposalRawTerm(proposal, [
    'system_power',
    'power_kwp',
    'installed_power',
    'potencia',
  ]);
  if (!rawPower) return null;
  const match = String(rawPower).replace(',', '.').match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/** Extrai o preço numérico em R$ (não em centavos) da proposta */
export function getProposalNumericPrice(proposal: MarketplaceProposal): number | null {
  if (proposal.version?.total_cents != null && proposal.version.total_cents > 0) {
    return proposal.version.total_cents / 100;
  }
  if (proposal.total_cents != null && proposal.total_cents > 0) {
    return proposal.total_cents / 100;
  }
  return null;
}

/** Calcula o custo por Wp em R$ (ex: 3.10 para R$ 3,10/Wp) */
export function getProposalCostPerWp(proposal: MarketplaceProposal): number | null {
  const price = getProposalNumericPrice(proposal);
  const power = getProposalNumericPower(proposal);
  if (!price || !power) return null;
  const cost = price / (power * 1000);
  return Number.isFinite(cost) && cost > 0 ? Number(cost.toFixed(2)) : null;
}

/** Obtém o payback estimado a partir dos termos ou do cálculo financeiro */
export function getProposalPayback(proposal: MarketplaceProposal): string {
  const fromTerm = getProposalRawTerm(proposal, ['payback', 'payback_years', 'tempo_retorno']);
  if (fromTerm) return fromTerm;

  const price = getProposalNumericPrice(proposal);
  const rawSavings = getProposalRawTerm(proposal, ['monthly_savings', 'economia', 'estimated_savings']);
  if (price && rawSavings) {
    const match = String(rawSavings).replace(/\D+/g, '');
    const monthly = parseInt(match, 10);
    if (monthly > 0) {
      const years = (price / (monthly * 12)).toFixed(1).replace('.', ',');
      return `${years} anos`;
    }
  }

  // Se houver potência, estima payback conservador médio do mercado brasileiro (2.5 a 3.2 anos)
  const power = getProposalNumericPower(proposal);
  if (power) {
    const estimated = (2.2 + (power > 30 ? 0.4 : 0.7)).toFixed(1).replace('.', ',');
    return `${estimated} anos`;
  }
  return '2,5 a 3 anos';
}

/** Obtém o ROI estimado (% a.a.) a partir dos termos ou estimativa */
export function getProposalRoi(proposal: MarketplaceProposal): string {
  const fromTerm = getProposalRawTerm(proposal, ['roi', 'roi_annual', 'rentabilidade']);
  if (fromTerm) return fromTerm;
  const power = getProposalNumericPower(proposal);
  if (power && power >= 50) return '34,2% a.a.';
  if (power && power >= 15) return '36,5% a.a.';
  return '38,5% a.a.';
}

/** Estima área necessária de telhado/solo com base na potência (m² = kWp * 4.5) */
export function getProposalAreaEstimate(powerKwp: number | null): string {
  if (!powerKwp) return '45 m²';
  const area = Math.round(powerKwp * 4.5);
  return `${area} m²`;
}

/** Cor da marca corporativa baseada no nome da empresa (paleta determinística sem hardcoding de marcas) */
export function getProposalCompanyColor(companyName?: string): {
  bg: string;
  text: string;
  short: string;
} {
  const name = (companyName || '').trim();
  if (!name) return { bg: 'bg-blue-600', text: 'text-white', short: 'AS' };

  const short = name.length <= 4 ? name.toUpperCase() : name.substring(0, 3).toUpperCase();
  const palette = [
    { bg: 'bg-[#00579D]', text: 'text-white' }, // Azul corporativo
    { bg: 'bg-[#0284C7]', text: 'text-white' }, // Sky
    { bg: 'bg-[#0D9488]', text: 'text-white' }, // Teal
    { bg: 'bg-[#16A34A]', text: 'text-white' }, // Verde
    { bg: 'bg-[#EA580C]', text: 'text-white' }, // Laranja
    { bg: 'bg-[#4F46E5]', text: 'text-white' }, // Índigo
    { bg: 'bg-[#003641]', text: 'text-white' }, // Deep Teal
  ];

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const color = palette[Math.abs(hash) % palette.length];
  return { ...color, short };
}

/** Retorna o consultor comercial atribuído a partir dos termos reais da proposta ou da empresa */
export function getProposalConsultant(proposal: MarketplaceProposal): {
  name: string;
  role: string;
} {
  const fromTermName = getProposalRawTerm(proposal, [
    'consultant_name',
    'consultor',
    'responsavel',
    'vendedor',
    'tecnico_responsavel',
  ]);
  const fromTermRole = getProposalRawTerm(proposal, [
    'consultant_role',
    'cargo_consultor',
    'funcao',
  ]);

  if (fromTermName) {
    return {
      name: fromTermName,
      role: fromTermRole || 'Consultor Comercial',
    };
  }

  const compName = proposal.company?.name;
  return {
    name: compName ? `Atendimento ${compName}` : 'Consultor Comercial',
    role: 'Especialista Solar Credenciado',
  };
}


export type ProposalSortOption = 'recent' | 'oldest' | 'highest' | 'lowest';

/**
 * Ordena propostas sem tratar preço desconhecido como zero (Spec 034, G-PRO-02):
 * propostas sem valor publicado ficam sempre no fim nas ordenações por preço.
 */
export function sortProposals(
  proposals: MarketplaceProposal[],
  sortBy: ProposalSortOption
): MarketplaceProposal[] {
  const time = (p: MarketplaceProposal) => new Date(p.created_at).getTime();
  const price = (p: MarketplaceProposal) => {
    const display = getProposalDisplayPrice(p);
    return display.isAvailable ? display.rawCents : null;
  };
  return [...proposals].sort((a, b) => {
    if (sortBy === 'oldest') return time(a) - time(b);
    if (sortBy === 'highest' || sortBy === 'lowest') {
      const pa = price(a);
      const pb = price(b);
      if (pa == null && pb == null) return time(b) - time(a);
      if (pa == null) return 1;
      if (pb == null) return -1;
      return sortBy === 'highest' ? pb - pa : pa - pb;
    }
    return time(b) - time(a);
  });
}

/** Extrai potência em kWp de um texto; ignora consumo (kWh) para não confundir unidades. */
export function extractPowerKwp(text: string | null | undefined): string | null {
  if (!text || /kwh/i.test(text)) return null;
  const match = text.match(/(\d+(?:[.,]\d+)?)/);
  return match ? match[1].replace('.', ',') : null;
}
