import type { CompanyIdentity, IntelligenceEnvelopeMeta } from '../sdk/contracts';
import type { ActionPlanItem, MatrixPoint, TimelinePoint } from '../sdk/families';

export const FIXTURE_META: IntelligenceEnvelopeMeta = {
  schema_version: '1.0.0',
  data_as_of: '2026-12-02T14:00:00Z',
  source_type: 'platform_verified',
  scope: {
    segment_id: 'residencial',
    segment_label: 'Energia Solar Residencial',
    region: 'SC',
    period_label: 'Últimos 90 dias',
    currency: 'BRL',
  },
  methodology: {
    id: 'avalia-intel-v2',
    version: '2.0.0',
    label: 'Avalia Solar Intelligence Methodology',
    url: 'https://www.avaliasolar.com.br/metodologia',
    approved: true,
  },
  evidence: [
    {
      id: 'ev-1',
      label: 'Registros públicos verificados',
      source_type: 'platform_verified',
      public_url: 'https://www.avaliasolar.com.br/empresas',
    },
  ],
  limitations: ['Fixtures sintéticas de playground — nunca publicar pontuações sintéticas como reais.'],
  state: 'ready',
  execution_enabled: false,
};

// Logos de teste cobrem os três casos reais: horizontal 4:1, quadrada e sem logo (iniciais).
// O domínio .test não resolve: os testes E2E respondem essas URLs com SVGs locais.
export const FIXTURE_COMPANIES: CompanyIdentity[] = [
  {
    company_id: 101,
    name: 'Solar Alfa Engenharia',
    slug: 'solar-alfa',
    logo_url: 'https://logos.avaliasolar.test/solar-alfa-horizontal.svg',
    profile_url: 'https://www.avaliasolar.com.br/companies/solar-alfa',
    verification_state: 'platform_verified',
  },
  {
    company_id: 102,
    name: 'Helios Energia Sul',
    slug: 'helios-energia-sul',
    logo_url: 'https://logos.avaliasolar.test/helios-quadrada.svg',
    profile_url: 'https://www.avaliasolar.com.br/companies/helios-energia-sul',
    verification_state: 'platform_verified',
  },
  {
    company_id: 103,
    name: 'Solaria Tech Sistemas',
    slug: 'solaria-tech',
    logo_url: null,
    profile_url: 'https://www.avaliasolar.com.br/companies/solaria-tech',
    verification_state: 'unverified',
  },
];

export const FIXTURE_MATRIX_POINTS: MatrixPoint[] = [
  {
    id: 'p1',
    label: 'Solar Alfa',
    x: 82,
    y: 78,
    company: FIXTURE_COMPANIES[0],
    eligible: true,
    quadrantLabel: 'Líder',
    summary: 'Alta cobertura verificada e SLA consistente.',
  },
  {
    id: 'p2',
    label: 'Helios Sul',
    x: 64,
    y: 72,
    company: FIXTURE_COMPANIES[1],
    eligible: true,
    quadrantLabel: 'Especialista',
    summary: 'Forte reputação regional em SC.',
  },
  {
    id: 'p3',
    label: 'Solaria Tech',
    x: null,
    y: 45,
    company: FIXTURE_COMPANIES[2],
    eligible: false,
    summary: 'Amostra insuficiente no período.',
  },
];

export const FIXTURE_TIMELINE: TimelinePoint[] = [
  { id: 't1', period: 'Out/2026', value: 42, unit: 'count', kind: 'observed', note: 'Coorte base' },
  { id: 't2', period: 'Nov/2026', value: 58, unit: 'count', kind: 'observed', note: 'Crescimento orgânico' },
  { id: 't3', period: 'Dez/2026', value: null, unit: 'count', kind: 'hypothesis', note: 'Mês em andamento' },
];

export const FIXTURE_ACTIONS: ActionPlanItem[] = [
  {
    id: 'a1',
    title: 'Atualizar certificados de garantia por SKU',
    priority: 'P0',
    reason: '3 produtos sem termo versionado anexado.',
    deepLinkUrl: 'https://www.avaliasolar.com.br/dashboard',
    actionLabel: 'Abrir catálogo',
  },
];
