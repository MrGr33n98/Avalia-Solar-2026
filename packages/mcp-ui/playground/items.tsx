import React from 'react';
import { SolarCalculator, FinancingSimulator } from '../src/blocks/SimulationPanels';
import { CompanyCarousel, FavoriteCompanies, TrustEvidence, DirectoryIntelligence, Recommendations } from '../src/blocks/DiscoveryPanels';
import { ProductComparator, CoverageGrid, QuoteDraft, NewsletterPreview, ReviewHighlights } from '../src/blocks/CatalogPanels';
import { CompanyComparisonTable } from '../src/blocks/CompanyComparisonTable';
import { EvidenceCard } from '../src/blocks/EvidenceCard';
import { ReviewDistribution } from '../src/blocks/ReviewDistribution';
import { SolarCompanyCard } from '../src/blocks/SolarCompanyCard';
import { SolarCompanyList } from '../src/blocks/SolarCompanyList';
import { EmptyState, ErrorState, SkeletonList } from '../src/design/primitives';
import {
  FIXTURE_COMPARE,
  FIXTURE_INTEGRATORS,
  FIXTURE_REPUTATION_LARGE,
  FIXTURE_REPUTATION_ZERO,
} from '../src/fixtures/staging-fixtures';
import {
  FIXTURE_ACTIONS,
  FIXTURE_COMPANIES,
  FIXTURE_MATRIX_POINTS,
  FIXTURE_META,
  FIXTURE_TIMELINE,
} from '../src/fixtures/sdk-fixtures';
import {
  AIVisibilityBenchmark,
  BrandGrowthIntelligence,
  BuyerIntentRadar,
  CompetitiveBattlecard,
  CompetitiveRadar,
  CompetitiveShareOfVoice,
  ExecutiveCompanyScorecard,
  MarketOpportunityMatrix,
  MarketQuadrant,
  ProductValueMatrix,
  ReputationBenchmark,
  SmartReviewsIntelligence,
} from '../src/sdk/market-intelligence';
import {
  AdsIntelligence,
  BrandPageHealthAudit,
  BuyerJourneyGraph,
  CompanyCopilot,
  CompanySuccessScore,
  GatedContentIntelligence,
  LeadOpportunityMatrix,
  PlanEntitlement,
  ProductPortfolioIntelligence,
  ProposalIntelligence,
  RankingIntelligence,
  ReputationActionCenter,
  ReviewCollectionCenter,
  SaaSROIIntelligence,
} from '../src/sdk/company-dashboard';
import {
  AIAgentReadinessAudit,
  AnnualBusinessReview,
  CompetitorGapIntelligence,
  GrowthOpportunityPrioritizer,
  LostOpportunityIntelligence,
  PartnerMatchIntelligence,
  ProductBCGMatrix,
  RevenueOpportunitySimulator,
  SubscriptionValueReport,
} from '../src/sdk/enterprise-intelligence';
import {
  AlternativeBrandsExplorer,
  CompanyDueDiligence,
  ProductCompatibilityChecker,
  ProductPassport,
  SmartCompanyMatch,
  SolarQuoteAnalyzer,
  WarrantyIntelligence,
} from '../src/sdk/public-commerce';

// Playground (Spec 021 + Spec 032). Somente fixtures sintéticas explícitas; nunca empacotado nas superfícies MCP.
export type PreviewState = 'ready' | 'loading' | 'empty' | 'error';

export type PlaygroundGroup =
  | 'Marketplace'
  | 'Trust'
  | 'Market Intelligence'
  | 'Company Dashboard'
  | 'Enterprise Intelligence'
  | 'Public Commerce';

export const PLAYGROUND_GROUPS: readonly PlaygroundGroup[] = [
  'Marketplace',
  'Trust',
  'Market Intelligence',
  'Company Dashboard',
  'Enterprise Intelligence',
  'Public Commerce',
];

export interface PlaygroundItem {
  name: string;
  group: PlaygroundGroup;
  render: (state: PreviewState) => React.ReactNode;
}

const noop = () => undefined;
const companies = FIXTURE_INTEGRATORS.data.integrators;
const metaForState = (state: PreviewState) => ({
  ...FIXTURE_META,
  state,
  state_reason: state === 'error' ? 'Falha simulada no playground (fixture).' : null,
});

function byState(state: PreviewState, ready: () => React.ReactNode, emptyTitle: string): React.ReactNode {
  if (state === 'loading') return <SkeletonList count={2} />;
  if (state === 'error') return <ErrorState message="Falha simulada no playground (fixture)." onRetry={noop} />;
  if (state === 'empty') return <EmptyState title={emptyTitle} description="Sem dados para este estado (fixture)." />;
  return ready();
}

export const PLAYGROUND_ITEMS: PlaygroundItem[] = [
  {
    name: 'solar-company-card',
    group: 'Marketplace',
    render: (state) =>
      byState(state, () => (
        <SolarCompanyCard
          data={{ company: companies[1] }}
          actions={{ onViewProfile: noop, onViewReputation: noop, onToggleCompare: noop }}
          control={{ selected: false, canSelect: true }}
        />
      ), 'Nenhum integrador'),
  },
  {
    name: 'solar-company-list',
    group: 'Marketplace',
    render: (state) =>
      byState(state, () => (
        <SolarCompanyList
          data={{ companies }}
          actions={{ onViewProfile: noop, onViewReputation: noop, onToggleCompare: noop }}
          appearance={{ variant: 'grid' }}
          control={{ selectedIds: [3], maxSelected: 3 }}
        />
      ), 'Nenhum integrador encontrado'),
  },
  {
    name: 'company-comparison-table',
    group: 'Marketplace',
    render: (state) =>
      byState(state, () => <CompanyComparisonTable data={FIXTURE_COMPARE.data} />, 'Nenhuma comparação carregada'),
  },
  {
    name: 'review-distribution',
    group: 'Trust',
    render: (state) =>
      byState(state, () => (
        <div className="as-stack">
          <ReviewDistribution
            data={{
              totalApproved: FIXTURE_REPUTATION_LARGE.data.total_approved,
              distribution: FIXTURE_REPUTATION_LARGE.data.rating_distribution,
            }}
          />
          <ReviewDistribution
            data={{
              totalApproved: FIXTURE_REPUTATION_ZERO.data.total_approved,
              distribution: FIXTURE_REPUTATION_ZERO.data.rating_distribution,
            }}
          />
        </div>
      ), 'Reputação indisponível'),
  },
  {
    name: 'evidence-card',
    group: 'Trust',
    render: (state) =>
      byState(state, () => (
        <EvidenceCard
          data={{
            sourceType: FIXTURE_INTEGRATORS.source_type,
            dataAsOf: FIXTURE_INTEGRATORS.data_as_of,
            limitations: FIXTURE_INTEGRATORS.limitations,
          }}
        />
      ), 'Sem metadados'),
  },
  ...([
    ['company-carousel', 'Marketplace', () => <CompanyCarousel companies={companies} />],
    ['coverage-grid', 'Marketplace', () => <CoverageGrid coverage={companies[0].declared_coverage} />],
    ['product-comparator', 'Marketplace', () => <ProductComparator products={[{ id: 'fixture-a', name: 'Produto A (fixture)', category: 'Inversor', summary: 'Descrição de teste' }, { id: 'fixture-b', name: 'Produto B (fixture)', category: 'Inversor', summary: '' }]} />],
    ['review-highlights', 'Trust', () => <ReviewHighlights reviews={[]} />],
    ['solar-calculator', 'Marketplace', () => <SolarCalculator />],
    ['financing-simulator', 'Marketplace', () => <FinancingSimulator />],
    ['quote-draft', 'Marketplace', () => <QuoteDraft />],
    ['favorite-companies', 'Marketplace', () => <FavoriteCompanies companies={companies} />],
    ['newsletter-preview', 'Marketplace', () => <NewsletterPreview />],
    ['directory-intelligence', 'Trust', () => <DirectoryIntelligence companies={companies} />],
    ['trust-evidence', 'Trust', () => <TrustEvidence company={companies[0]} />],
    ['recommendations', 'Marketplace', () => <Recommendations companies={companies} />],
  ] satisfies [string, PlaygroundItem['group'], () => React.ReactNode][]).map(([name, group, render]) => ({
    name,
    group,
    render: (state: PreviewState) => byState(state, render, 'Sem dados disponíveis'),
  })),

  // Spec 032 — Market Intelligence SDK (MI01-MI12)
  {
    name: 'mi-market-quadrant',
    group: 'Market Intelligence',
    render: (state) => (
      <MarketQuadrant
        meta={metaForState(state)}
        xAxisLabel="Presença verificada"
        yAxisLabel="Reputação observada"
        points={FIXTURE_MATRIX_POINTS}
      />
    ),
  },
  {
    name: 'mi-competitive-radar',
    group: 'Market Intelligence',
    render: (state) => (
      <CompetitiveRadar
        meta={metaForState(state)}
        dimensions={[
          { id: 'rep', label: 'Reputação', unit: 'score' },
          { id: 'sla', label: 'SLA resposta', unit: 'score' },
          { id: 'cov', label: 'Cobertura', unit: 'score' },
        ]}
        series={FIXTURE_COMPANIES.slice(0, 2).map((c, idx) => ({
          company: c,
          scores: { rep: 85 - idx * 8, sla: 80 - idx * 5, cov: 75 + idx * 10 },
        }))}
      />
    ),
  },
  {
    name: 'mi-competitive-battlecard',
    group: 'Market Intelligence',
    render: (state) => (
      <CompetitiveBattlecard
        meta={metaForState(state)}
        comparePayload={FIXTURE_COMPARE}
        focalCompanyId={FIXTURE_COMPARE.data.companies[0].id}
      />
    ),
  },
  {
    name: 'mi-buyer-intent-radar',
    group: 'Market Intelligence',
    render: (state) => (
      <BuyerIntentRadar
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'int', label: 'Alta intenção', value: 18, unit: 'count', status: 'observed' }]}
        signals={[{ id: 's1', label: 'Cliques em orçamento', value: 18, unit: 'count' }]}
      />
    ),
  },
  {
    name: 'mi-competitive-share-of-voice',
    group: 'Market Intelligence',
    render: (state) => (
      <CompetitiveShareOfVoice
        meta={metaForState(state)}
        universeLabel="Consultas SC"
        denominator={100}
        entries={[
          { id: 'e1', label: FIXTURE_COMPANIES[0].name, value: 42, unit: 'percent', company: FIXTURE_COMPANIES[0] },
        ]}
      />
    ),
  },
  {
    name: 'mi-market-opportunity-matrix',
    group: 'Market Intelligence',
    render: (state) => (
      <MarketOpportunityMatrix
        meta={metaForState(state)}
        focalCompany={FIXTURE_COMPANIES[0]}
        points={FIXTURE_MATRIX_POINTS}
      />
    ),
  },
  {
    name: 'mi-product-value-matrix',
    group: 'Market Intelligence',
    render: (state) => (
      <ProductValueMatrix
        meta={metaForState(state)}
        equivalentClass="Inversor Híbrido 8 kW"
        points={FIXTURE_MATRIX_POINTS}
      />
    ),
  },
  {
    name: 'mi-ai-visibility-benchmark',
    group: 'Market Intelligence',
    render: (state) => (
      <AIVisibilityBenchmark
        meta={metaForState(state)}
        querySetId="solar-br-q4"
        modelHost="ChatGPT / MCP"
        companies={FIXTURE_COMPANIES.slice(0, 2)}
        metrics={[{ id: 'vis', label: 'Citações', value: 34.5, unit: 'percent', status: 'observed' }]}
        trend={FIXTURE_TIMELINE}
      />
    ),
  },
  {
    name: 'mi-reputation-benchmark',
    group: 'Market Intelligence',
    render: (state) => (
      <ReputationBenchmark
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        cohortName="Integradores SC"
        metrics={[{ id: 'r1', label: 'Nota média', value: 4.8, unit: 'score', status: 'observed', sample_size: 42 }]}
        cohortEntities={FIXTURE_COMPANIES.slice(0, 2)}
        rows={[
          {
            id: 'avg',
            label: 'Média aprovada',
            unit: 'score',
            values: {
              [String(FIXTURE_COMPANIES[0].company_id)]: { value: 4.8, status: 'observed' },
              [String(FIXTURE_COMPANIES[1].company_id)]: { value: 4.4, status: 'observed' },
            },
          },
        ]}
      />
    ),
  },
  {
    name: 'mi-brand-growth-intelligence',
    group: 'Market Intelligence',
    render: (state) => (
      <BrandGrowthIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        cohortLabel="Últimos 90 dias"
        metrics={[{ id: 'bg', label: 'Conversão', value: 6.2, unit: 'percent', status: 'observed' }]}
        funnelSteps={[
          { id: 'f1', label: 'Visualizações', count: 1000, conversionPct: 100 },
          { id: 'f2', label: 'Solicitações', count: 62, conversionPct: 6.2 },
        ]}
      />
    ),
  },
  {
    name: 'mi-smart-reviews-intelligence',
    group: 'Market Intelligence',
    render: (state) => (
      <SmartReviewsIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'sr', label: 'Reviews QR', value: 14, unit: 'count', status: 'observed' }]}
        channels={[{ id: 'qr', label: 'QR Code', value: 14, unit: 'count' }]}
      />
    ),
  },
  {
    name: 'mi-executive-company-scorecard',
    group: 'Market Intelligence',
    render: (state) => (
      <ExecutiveCompanyScorecard
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        compositeScore={{ id: 'comp', label: 'Score Geral', value: 86.4, unit: 'score', status: 'observed' }}
        dimensions={[{ id: 'd1', label: 'Reputação', value: 4.8, unit: 'score', status: 'observed' }]}
        actions={FIXTURE_ACTIONS}
      />
    ),
  },

  // Spec 032 — Company Dashboard SDK (CD00-CD13)
  {
    name: 'cd-company-copilot',
    group: 'Company Dashboard',
    render: (state) => (
      <CompanyCopilot
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        briefingSummary="3 pendências operacionais priorizadas"
        suggestions={['Resumir leads recentes', 'Auditar Brand Page']}
        actions={FIXTURE_ACTIONS}
      />
    ),
  },
  {
    name: 'cd-company-success-score',
    group: 'Company Dashboard',
    render: (state) => (
      <CompanySuccessScore
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        adoptionScore={{ id: 'adopt', label: 'Adoção', value: 82, unit: 'percent', status: 'observed' }}
        dimensions={[{ id: 'c1', label: 'Catálogo', value: 90, unit: 'percent', status: 'observed' }]}
        nextActions={FIXTURE_ACTIONS}
      />
    ),
  },
  {
    name: 'cd-saas-roi-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <SaaSROIIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'roi', label: 'Múltiplo atribuído', value: 4.2, unit: 'ratio', status: 'observed' }]}
        trend={FIXTURE_TIMELINE}
      />
    ),
  },
  {
    name: 'cd-ranking-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <RankingIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        categoryName="Energia Solar Residencial"
        positionMetric={{ id: 'pos', label: 'Posição', value: 2, unit: 'count', status: 'observed' }}
        factors={[{ id: 'rf1', label: 'Avaliações verificadas', value: 92, unit: 'percent' }]}
        history={FIXTURE_TIMELINE}
      />
    ),
  },
  {
    name: 'cd-buyer-journey-graph',
    group: 'Company Dashboard',
    render: (state) => (
      <BuyerJourneyGraph
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        journeys={[{ id: 'j1', label: 'Busca Orgânica → Perfil → Orçamento', region: 'SC', verified: true }]}
      />
    ),
  },
  {
    name: 'cd-review-collection-center',
    group: 'Company Dashboard',
    render: (state) => (
      <ReviewCollectionCenter
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'rc', label: 'Convites enviados', value: 45, unit: 'count', status: 'observed' }]}
        channels={[{ id: 'link', label: 'Link direto', value: 28, unit: 'count' }]}
      />
    ),
  },
  {
    name: 'cd-reputation-action-center',
    group: 'Company Dashboard',
    render: (state) => (
      <ReputationActionCenter
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'ra', label: 'Sem resposta', value: 1, unit: 'count', status: 'observed' }]}
        pendingReviews={[{ id: 'rev1', authorLabel: 'Cliente Florianópolis', rating: 5, excerpt: 'Excelente instalação.' }]}
      />
    ),
  },
  {
    name: 'cd-lead-opportunity-matrix',
    group: 'Company Dashboard',
    render: (state) => (
      <LeadOpportunityMatrix
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'ld', label: 'Leads qualificados', value: 12, unit: 'count', status: 'observed' }]}
        cohorts={FIXTURE_MATRIX_POINTS}
      />
    ),
  },
  {
    name: 'cd-proposal-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <ProposalIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'pr', label: 'Volume aceito', value: 145000, unit: 'currency_brl', status: 'observed' }]}
        pipelineByState={[{ id: 'st1', label: 'Aceitas', value: 4, unit: 'count' }]}
      />
    ),
  },
  {
    name: 'cd-brand-page-health-audit',
    group: 'Company Dashboard',
    render: (state) => (
      <BrandPageHealthAudit
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        completenessMetric={{ id: 'bh', label: 'Completude', value: 85, unit: 'percent', status: 'observed' }}
        checklist={[{ id: 'chk1', section: 'Logo e capa', complete: true }]}
      />
    ),
  },
  {
    name: 'cd-product-portfolio-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <ProductPortfolioIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'pp', label: 'SKUs ativos', value: 8, unit: 'count', status: 'observed' }]}
        skus={[{ id: 'sku1', name: 'Inversor 8 kW', sku: 'INV-8K', status: 'active', interestCount: 24 }]}
      />
    ),
  },
  {
    name: 'cd-gated-content-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <GatedContentIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        metrics={[{ id: 'gc', label: 'Downloads', value: 31, unit: 'count', status: 'observed' }]}
        materials={[{ id: 'm1', label: 'Datasheet 2026', value: 31, unit: 'count' }]}
      />
    ),
  },
  {
    name: 'cd-ads-intelligence',
    group: 'Company Dashboard',
    render: (state) => (
      <AdsIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        paidMetrics={[{ id: 'ad1', label: 'Cliques patrocinados', value: 95, unit: 'count', status: 'observed' }]}
        organicMetrics={[{ id: 'org1', label: 'Cliques orgânicos', value: 210, unit: 'count', status: 'observed' }]}
      />
    ),
  },
  {
    name: 'cd-plan-entitlement',
    group: 'Company Dashboard',
    render: (state) => (
      <PlanEntitlement
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        planName="Plano Pro"
        usageMetrics={[{ id: 'pl1', label: 'Propostas/mês', value: 18, unit: 'count', status: 'observed' }]}
        features={[{ id: 'ft1', label: 'Buyer Intent', eligible: true }]}
      />
    ),
  },

  // Spec 032 — Enterprise Intelligence SDK (9 UI v2 Blueprints)
  {
    name: 'ei-competitor-gap-intelligence',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <CompetitorGapIntelligence
        meta={metaForState(state)}
        focalCompany={FIXTURE_COMPANIES[0]}
        companies={FIXTURE_COMPANIES.slice(0, 2)}
        rows={[
          {
            id: 'sla',
            label: 'SLA médio',
            unit: 'hours',
            higherIsBetter: false,
            values: {
              [String(FIXTURE_COMPANIES[0].company_id)]: { value: 4.5, status: 'observed' },
              [String(FIXTURE_COMPANIES[1].company_id)]: { value: 2.0, status: 'observed' },
            },
          },
        ]}
        gaps={FIXTURE_ACTIONS}
      />
    ),
  },
  {
    name: 'ei-growth-opportunity-prioritizer',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <GrowthOpportunityPrioritizer
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        points={FIXTURE_MATRIX_POINTS}
        prioritizedActions={FIXTURE_ACTIONS}
      />
    ),
  },
  {
    name: 'ei-revenue-opportunity-simulator',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <RevenueOpportunitySimulator
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
      />
    ),
  },
  {
    name: 'ei-product-bcg-matrix',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <ProductBCGMatrix
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        usesRealShareAndGrowth={false}
        points={FIXTURE_MATRIX_POINTS}
      />
    ),
  },
  {
    name: 'ei-lost-opportunity-intelligence',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <LostOpportunityIntelligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        totalLost={10}
        withReasonCount={7}
        withoutReasonCount={3}
        reasons={[{ id: 'r1', label: 'Prazo de instalação', value: 7, unit: 'count' }]}
        recommendedActions={FIXTURE_ACTIONS}
      />
    ),
  },
  {
    name: 'ei-partner-match-intelligence',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <PartnerMatchIntelligence
        meta={metaForState(state)}
        focalCompany={FIXTURE_COMPANIES[0]}
        partners={[
          {
            company: FIXTURE_COMPANIES[1],
            regionLabel: 'SC / PR',
            affinityScore: 84,
            rationale: 'Complementaridade em comercial e manutenção.',
          },
        ]}
      />
    ),
  },
  {
    name: 'ei-subscription-value-report',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <SubscriptionValueReport
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        headlineMetric={{ id: 'sv', label: 'Valor atribuído', value: 85500, unit: 'currency_brl', status: 'observed' }}
        kpis={[{ id: 'sv2', label: 'Contatos qualificados', value: 14, unit: 'count', status: 'observed' }]}
        trend={FIXTURE_TIMELINE}
      />
    ),
  },
  {
    name: 'ei-ai-agent-readiness-audit',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <AIAgentReadinessAudit
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        readinessScore={{ id: 'ai_ready', label: 'Prontidão', value: 88, unit: 'percent', status: 'observed' }}
        checks={[{ id: 'c1', label: 'Schema JSON-LD produto', status: 'ok', detail: 'Válido e público' }]}
      />
    ),
  },
  {
    name: 'ei-annual-business-review',
    group: 'Enterprise Intelligence',
    render: (state) => (
      <AnnualBusinessReview
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        performanceMetrics={[{ id: 'p1', label: 'Contatos anuais', value: 184, unit: 'count', status: 'observed' }]}
        marketMetrics={[{ id: 'm1', label: 'Presença regional', value: 74, unit: 'percent', status: 'observed' }]}
        reputationMetrics={[{ id: 'rep1', label: 'Nota média', value: 4.9, unit: 'score', status: 'observed' }]}
        executivePlan={FIXTURE_ACTIONS}
      />
    ),
  },

  // Spec 032 — Public Commerce SDK (7 Selected Public Widgets PC01-PC07)
  {
    name: 'pc-smart-company-match',
    group: 'Public Commerce',
    render: (state) => (
      <SmartCompanyMatch
        meta={metaForState(state)}
        criteriaQuery="Florianópolis · Residencial 6 kWp"
        candidates={[
          {
            company: FIXTURE_COMPANIES[0],
            regionCoverage: 'SC',
            criteriaMatched: ['Atende SC', 'Residencial'],
            scoreOrReason: 'Compatível pelos critérios declarados',
            missingCriteria: [],
          },
        ]}
      />
    ),
  },
  {
    name: 'pc-product-passport',
    group: 'Public Commerce',
    render: (state) => (
      <ProductPassport
        meta={metaForState(state)}
        manufacturer={FIXTURE_COMPANIES[0]}
        productName="Inversor Híbrido 8 kW"
        sku="AS-INV-8K"
        categoryLabel="Inversores"
        specs={[{ id: 'pwr', label: 'Potência nominal', value: 8, unit: 'kwp', status: 'observed' }]}
        publicQrDeepLink="https://www.avaliasolar.com.br/products/inversor-8kw"
        documents={[{ id: 'd1', title: 'Datasheet oficial', url: 'https://www.avaliasolar.com.br/docs/inv8k' }]}
      />
    ),
  },
  {
    name: 'pc-solar-quote-analyzer',
    group: 'Public Commerce',
    render: (state) => (
      <SolarQuoteAnalyzer
        meta={metaForState(state)}
        identifiedBrands={FIXTURE_COMPANIES.slice(0, 1)}
        initialTotalValueBrl={24000}
        initialPowerKwp={6}
        checklist={[{ id: 'q1', label: 'Potência e inversores especificados', status: 'ok', detail: '6,00 kWp' }]}
      />
    ),
  },
  {
    name: 'pc-product-compatibility-checker',
    group: 'Public Commerce',
    render: (state) => (
      <ProductCompatibilityChecker
        meta={metaForState(state)}
        manufacturers={FIXTURE_COMPANIES.slice(0, 1)}
        pairs={[
          {
            id: 'pair1',
            primaryProductName: 'Inversor Híbrido 8 kW',
            secondaryProductName: 'Bateria LFP 10 kWh',
            firmwareVersion: 'v2.4.1',
            verdict: 'conditional',
            conditions: ['Exige BMS firmware >= v2.4.1 em comunicação CAN'],
            sourceTitle: 'Boletim Técnico Oficial 2026',
          },
        ]}
      />
    ),
  },
  {
    name: 'pc-warranty-intelligence',
    group: 'Public Commerce',
    render: (state) => (
      <WarrantyIntelligence
        meta={metaForState(state)}
        termsVersion="BR-2026.1"
        companies={FIXTURE_COMPANIES.slice(0, 2)}
        rows={[
          {
            id: 'w1',
            label: 'Garantia padrão',
            unit: 'years',
            values: {
              [String(FIXTURE_COMPANIES[0].company_id)]: { value: 10, status: 'observed' },
              [String(FIXTURE_COMPANIES[1].company_id)]: { value: null, status: 'unknown' },
            },
          },
        ]}
      />
    ),
  },
  {
    name: 'pc-company-due-diligence',
    group: 'Public Commerce',
    render: (state) => (
      <CompanyDueDiligence
        meta={metaForState(state)}
        company={FIXTURE_COMPANIES[0]}
        checks={[
          { id: 'dd1', label: 'CNPJ ativo e sede confirmada', status: 'ok', detail: 'Verificação cadastral 11/2026' },
          { id: 'dd2', label: 'Certificação elétrica externa', status: 'unknown', detail: 'Não informado na base pública' },
        ]}
      />
    ),
  },
  {
    name: 'pc-alternative-brands-explorer',
    group: 'Public Commerce',
    render: (state) => (
      <AlternativeBrandsExplorer
        meta={metaForState(state)}
        focalCompany={FIXTURE_COMPANIES[0]}
        alternatives={[
          {
            company: FIXTURE_COMPANIES[1],
            categoryName: 'Inversores',
            differenceSummary: 'Foco em linha monofásica residencial 3–8 kW.',
            metricValue: 4.6,
            metricUnit: 'score',
          },
        ]}
      />
    ),
  },
];
