'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { track } from '@/lib/analytics/lazy';
import { hasAnalyticsConsent } from '@/lib/analytics/consent';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { compareWarrantyLabel } from '@/lib/i18n/compare-copy';
import { CheckCircle2, ChevronDown, MinusCircle, Star, X, ShieldCheck, Headphones, MapPin, Layers, LayoutGrid } from 'lucide-react';
import { QuoteCTA } from '@/components/quote/QuoteCTA';
import { CompanyLogo } from '@/components/CompanyLogo';
import { CompanyVerifiedBadge } from '@/components/company/CompanyVerifiedBadge';
import type { CompareCompany } from './mapCompanyToCompareCompany';
import { canUsePaidConversion } from '@/lib/feature-access';
import {
  availabilityLabel,
  companyWarrantyLabel,
  normalizeCommercialAvailability,
} from '@/lib/comparison/field-normalizers';

type Value = string | number | boolean | null;
interface Criterion {
  label: string;
  value: (company: CompareCompany) => Value;
  suffix?: string;
  localizedValue?: boolean;
  warranty?: boolean;
}
interface Group {
  id: string;
  label: string;
  criteria: Criterion[];
}

const yearsInMarket = (company: CompareCompany) =>
  company.founded_year ? Math.max(0, new Date().getFullYear() - company.founded_year) : null;
const coverageLabel = (company: CompareCompany) => {
  if (company.coverageCities.length > 0) return [...company.coverageCities].sort().join(', ');
  if (company.coverageStates.length > 0) return [...company.coverageStates].sort().join(', ');
  return null;
};

const groups: Group[] = [
  {
    id: 'rating',
    label: 'Avaliação geral',
    criteria: [
      { label: 'Nota geral', value: (company) => company.rating > 0 && company.reviewsCount > 0 ? company.rating : null },
      { label: 'Total de avaliações', value: (company) => company.reviewsCount },
      { label: 'Recomendação', value: (company) => company.recommendationRate, suffix: '%' },
    ],
  },
  {
    id: 'trust',
    label: 'Confiança',
    criteria: [
      { label: 'Empresa verificada', value: (company) => company.verified || company.verificationStatus === 'verified' },
      { label: 'CNPJ verificado', value: (company) => company.cnpjVerified },
      { label: 'Documentos verificados', value: (company) => company.documentsVerified },
      { label: 'Endereço verificado', value: (company) => company.addressVerified },
    ],
  },
  {
    id: 'service',
    label: 'Atendimento e Orçamento',
    criteria: [
      {
        label: 'Prazo do orçamento',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.quote_turnaround;
          if (val === 'within_24h') return 'Até 24h';
          if (val === 'within_3_days') return 'Até 3 dias';
          if (val === 'consult') return 'Consultar';
          return company.responseTimeLabel;
        },
      },
      {
        label: 'Visita técnica',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.technical_visit;
          if (val === 'free') return 'Gratuita';
          if (val === 'paid') return 'Paga';
          if (val === 'consult') return 'Consultar';
          if (val === 'not_offered') return 'Não oferece';
          return null;
        },
      },
      { label: 'Tempo médio de resposta', value: (company) => company.responseTimeLabel },
      { label: 'Atendimento por WhatsApp', value: (company) => company.whatsappAvailable },
    ],
  },
  {
    id: 'coverage',
    label: 'Atuação',
    criteria: [
      {
        label: 'Cidade base',
        value: (company) => [company.city, company.state].filter(Boolean).join(', ') || null,
      },
      { label: 'Cobertura', value: coverageLabel },
      { label: 'Anos de experiência', value: yearsInMarket, suffix: ' anos' },
      { label: 'Projetos realizados', value: (company) => company.deliveredProjects },
    ],
  },
  {
    id: 'commercial',
    label: 'Comercial e Execução',
    criteria: [
      {
        label: 'Financiamento',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.financing_availability ??
            (company.financing_enabled === true ? 'available' : null);
          const state = normalizeCommercialAvailability(val);
          return state === 'unknown' ? null : availabilityLabel(state, 'Disponível');
        },
      },
      {
        label: 'Formas de pagamento',
        value: (company) => [...company.paymentMethods].sort().join(', ') || null,
      },
      {
        label: 'Instalação no pacote',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.installation_terms;
          if (val === 'included') return 'Inclusa';
          if (val === 'separately_contracted') return 'Contratada à parte';
          if (val === 'not_offered') return 'Não oferece';
          return null;
        },
      },
      {
        label: 'Equipe de instalação',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.installation_team;
          if (val === 'in_house') return 'Própria';
          if (val === 'outsourced') return 'Terceirizada';
          if (val === 'mixed') return 'Mista';
          return null;
        },
      },
      {
        label: 'Acompanhamento do sistema',
        localizedValue: true,
        value: (company) => {
          const val = company.comparison_profile?.system_monitoring;
          if (val === 'app') return 'Pelo aplicativo';
          if (val === 'web_portal') return 'Portal web';
          if (val === 'manual') return 'Manual';
          if (val === 'not_offered') return 'Não oferece';
          return null;
        },
      },
      {
        label: 'Garantia',
        warranty: true,
        value: (company) => companyWarrantyLabel(
          company.comparison_profile?.warranty_years ?? company.warrantyYears,
          company.comparison_profile?.warranty_confirmed ?? company.warranty_confirmed
        ),
      },
      {
        label: 'Suporte pós-venda',
        localizedValue: true,
        value: (company) => {
          const state = normalizeCommercialAvailability(
            company.comparison_profile?.after_sales_support ?? company.postSalesSupport
          );
          return state === 'unknown' ? null : availabilityLabel(state, 'Oferece suporte');
        },
      },
    ],
  },
  {
    id: 'specialties',
    label: 'Especialidades',
    criteria: [
      {
        label: 'Energia solar residencial',
        value: (company) => company.specialties.residentialSolar,
      },
      { label: 'Energia solar comercial', value: (company) => company.specialties.commercialSolar },
      { label: 'Mobilidade elétrica', value: (company) => company.specialties.electricMobility },
      { label: 'Wallbox / carregadores', value: (company) => company.specialties.wallbox },
      { label: 'Bateria / armazenamento', value: (company) => company.specialties.batteryStorage },
    ],
  },
];

function DisplayValue({ value, suffix = '', localizedValue = false, warranty = false }: { value: Value; suffix?: string; localizedValue?: boolean; warranty?: boolean }) {
  const { t, number, locale } = useCompareCopy();
  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400 font-normal">{t('Não informado')}</span>;
  }
  if (typeof value === 'boolean') {
    return value ? (
      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> {t('Sim')}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-slate-500">
        <MinusCircle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> {t('Não')}
      </span>
    );
  }
  const stringValue = String(value);
  // Free-text fields remain verbatim. Translate only known UI enum labels.
  const displayValue = warranty && typeof value === 'string' ? compareWarrantyLabel(locale, value) : typeof value === 'number' && locale !== 'pt-BR' ? number(value) : localizedValue && typeof value === 'string' ? t(value) : value;
  const displaySuffix = suffix === ' anos' ? t(suffix) : suffix;
  if (/\d+\s*regi/i.test(stringValue)) {
    return (
      <span className="font-semibold text-blue-700">
        {displayValue}
        {displaySuffix}
      </span>
    );
  }
  if (suffix === '%' || /%$/.test(stringValue)) {
    return (
      <span className="font-bold text-slate-900">
        {displayValue}
        {displaySuffix}
      </span>
    );
  }
  return (
    <span>
      {displayValue}
      {displaySuffix}
    </span>
  );
}

const isKnown = (value: Value) => value !== null && value !== undefined && value !== '';

const groupIcons = { rating: Star, trust: ShieldCheck, service: Headphones, coverage: MapPin, commercial: Layers, specialties: LayoutGrid };

function hasKnownDifference(criterion: Criterion, companies: CompareCompany[]): boolean {
  const known = companies.map(criterion.value).filter((value): value is Exclude<Value, null> =>
    value !== null && value !== undefined && value !== ''
  );
  return new Set(known).size > 1;
}

type CompareMode = 'comparison' | 'summary' | 'differences';

interface CompareTableProps {
  companies: CompareCompany[];
  onRemove: (id: number) => void;
  onQuote: (company: CompareCompany) => void;
}

export default function CompareTable({ companies, onRemove, onQuote }: CompareTableProps) {
  const { t, number } = useCompareCopy();
  const isFluid = companies.length <= 2;
  const instanceId = useId();
  const [mode, setMode] = useState<CompareMode>('comparison');
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [seenGroups, setSeenGroups] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [showPriorities, setShowPriorities] = useState(false);
  const recorded = useRef(new Set<string>());
  const orderedGroups = [...groups].sort((a, b) => (priorities.includes(a.id) ? priorities.indexOf(a.id) : groups.length) - (priorities.includes(b.id) ? priorities.indexOf(b.id) : groups.length));
  const visibleGroups = orderedGroups.filter(group => mode !== 'differences' || group.criteria.some(criterion => hasKnownDifference(criterion, companies)));
  const record = (event: string, detail: string, extra: Record<string, unknown> = {}) => {
    const ids = companies.map(company => company.id).filter(id => Number.isSafeInteger(id) && id > 0);
    if (ids.length < 2 || !hasAnalyticsConsent()) return;
    const key = `${event}:${detail}`;
    if (recorded.current.has(key)) return;
    recorded.current.add(key);
    track(event, { source: 'compare_page', compared_company_ids: ids, comparison_size: ids.length, ...extra });
  };
  const openSection = (id: string) => {
    setOpenGroup(id);
    setSeenGroups(current => current.includes(id) ? current : [...current, id]);
    record('comparison_section_opened', id, { section_id: id, mode });
  };
  const toggleGroup = (id: string) => {
    if (openGroup === id) { setOpenGroup(null); return; }
    openSection(id);
  };
  const switchMode = (next: CompareMode) => {
    setMode(next); setOpenGroup(null);
    if (next !== 'comparison') record(next === 'summary' ? 'comparison_summary_viewed' : 'comparison_differences_viewed', next);
  };
  const modes = [{ id: 'comparison', label: 'Comparação' }, { id: 'summary', label: 'Resumo' }, { id: 'differences', label: 'Diferenças' }] as const;

  return (
    <section aria-label={t('Tabela de comparação lado a lado')}>
      {!isFluid && (
        <p className="mb-2 flex items-center justify-end gap-1 text-xs font-semibold text-blue-700 md:hidden">
          {t('Arraste para o lado para ver mais empresas')} <span aria-hidden="true">→</span>
        </p>
      )}
      <div className="relative min-w-0 rounded-xl border border-slate-200/90 bg-white shadow-none">
        <div
          className={
            isFluid
              ? 'w-full'
              : 'w-full touch-auto snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth'
          }
        >
          <table
            className={
              isFluid
                ? 'w-full table-fixed border-collapse text-left max-md:block max-md:table-auto'
                : 'w-max min-w-full table-fixed border-collapse text-left max-md:block max-md:w-full max-md:table-auto'
            }
            style={
              isFluid
                ? undefined
                : { minWidth: `${140 + Math.max(companies.length, 1) * 180}px`, width: '100%' }
            }
          >
            <caption className="sr-only">
              {t('Critérios das empresas selecionadas para comparação')}
            </caption>
            <colgroup className="max-md:hidden">
              <col
                className={
                  isFluid
                    ? companies.length === 2
                      ? 'w-[28%] sm:w-[28%] md:w-44'
                      : 'w-[34%] sm:w-[30%] md:w-44'
                    : 'w-32 md:w-44'
                }
              />
              {companies.map((company) => (
                <col
                  key={company.id}
                  className={
                    isFluid
                      ? companies.length === 2
                        ? 'w-[36%] sm:w-[36%] md:w-auto'
                        : 'w-[66%] sm:w-[70%] md:w-auto'
                      : 'w-[180px] md:w-auto'
                  }
                />
              ))}
            </colgroup>
            <thead className={`max-md:block ${isFluid ? 'sticky top-[calc(57px+var(--safe-area-inset-top,0px))] z-20 bg-white xl:top-[calc(61px+var(--safe-area-inset-top,0px))]' : ''}`}>
              <tr className={`border-b border-slate-200 align-top max-md:grid ${companies.length > 1 ? 'max-md:grid-cols-2' : 'max-md:grid-cols-1'}`}>
                <th
                  scope="col"
                  className={`border-r border-slate-200 bg-slate-50/90 p-3 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 align-top max-md:hidden ${
                    isFluid
                      ? 'w-[28%] sm:w-[28%] md:w-44'
                      : 'sticky left-0 z-30 w-32 md:w-44'
                  }`}
                >
                  {t('Critério')}
                </th>
                {companies.map((company, index) => (
                  <th
                    key={company.id}
                    scope="col"
                    data-testid="compare-company-header"
                    className={`min-w-0 border-r border-slate-200 bg-white p-3 align-top max-md:w-full max-md:p-2.5 ${index === companies.length - 1 ? 'max-md:border-r-0' : 'max-md:border-r'} ${
                      isFluid ? 'min-w-0' : 'min-w-[180px]'
                    }`}
                  >
                    <div className="grid min-w-0 w-full content-start gap-1 text-left">
                      {/* Linha superior: Logo à esquerda, X à direita */}
                      <div className="flex items-center justify-between gap-1 w-full">
                        <CompanyLogo
                          logoUrl={company.logoUrl}
                          name={company.name}
                          size="custom"
                          badges={company.badges}
                          className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg shrink-0 object-contain border border-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => onRemove(company.id)}
                          aria-label={t('Remover {name} da comparação', { name: company.name })}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors -mr-1 -mt-1"
                        >
                          <X className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Nome da empresa */}
                      <div className="min-w-0 w-full">
                        <div data-testid="compare-company-name-row" className="flex h-8 min-w-0 items-start gap-1 sm:h-8">
                          <Link
                            href={`/companies/${company.slug || company.id}`}
                            className="min-w-0 text-xs sm:text-[13px] font-semibold text-slate-900 hover:text-blue-700 leading-4 line-clamp-2 break-words"
                            title={company.name}
                          >
                            {company.name}
                          </Link>
                          {(company.verified || company.verificationStatus === 'verified') && (
                            <span className="inline-flex shrink-0 items-center leading-4">
                              <CompanyVerifiedBadge size="sm" />
                            </span>
                          )}
                        </div>
                        <span data-testid="compare-company-location" className="mt-0.5 block truncate text-xs font-normal leading-4 text-slate-500">
                          {[company.city, company.state].filter(Boolean).join(', ') ||
                            t('Local não informado')}
                        </span>
                      </div>

                      {/* Nota real com estrelas */}
                      {company.rating > 0 && company.reviewsCount > 0 ? (
                        <div data-testid="compare-company-rating" className="flex min-h-4 flex-wrap items-center gap-1 text-xs font-semibold leading-4 text-slate-700">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{number(company.rating, 1)}/5</span>
                          <span className="font-normal text-slate-500">({number(company.reviewsCount)})</span>
                        </div>
                      ) : (
                        <span data-testid="compare-company-rating" className="min-h-4 text-xs font-normal leading-4 text-slate-500">{t('Sem avaliações')}</span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-md:block">
              <tr className="max-md:block">
                <td colSpan={companies.length + 1} className="p-2.5 max-md:block">
                  <div role="group" aria-label={t('Modo de comparação')} className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-0.5 sm:p-1">
                    {modes.map((item) => (
                      <button key={item.id} type="button" aria-pressed={mode === item.id}
                        id={`${instanceId}-mode-${item.id}`} onClick={() => switchMode(item.id)}
                        className={`min-h-11 min-w-0 rounded-lg px-1 text-xs font-medium break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${mode === item.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/60'}`}>
                        {t(item.label)}
                      </button>
                    ))}
                  </div>
                  {mode === 'comparison' && (
                    <div className="mt-2.5 space-y-1 sm:mt-3 sm:space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{t('Explore os critérios')}</h3>
                        <span role="status" className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-600">{t('{count} de {max}', { count: seenGroups.length, max: groups.length })}</span>
                      </div>
                      <p className="text-xs text-slate-600">{t('Toque em um critério para ver os detalhes.')}</p>
                      <button type="button" aria-expanded={showPriorities} aria-controls={`${instanceId}-priorities`} onClick={() => setShowPriorities(value => !value)} className="min-h-11 text-left text-xs font-semibold text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-600">{t('Personalizar prioridades')} {priorities.length > 0 && `(${priorities.length}/3)`}</button>
                      <div id={`${instanceId}-priorities`} hidden={!showPriorities} className="space-y-1">
                        <p className="text-xs text-slate-600">{t('Escolha até três grupos. A ordem muda, não a pontuação das empresas.')}</p>
                        <div role="group" aria-label={t('Personalizar prioridades')} className="flex flex-wrap gap-1">
                          {groups.map(group => <button key={group.id} type="button" aria-pressed={priorities.includes(group.id)} disabled={priorities.length >= 3 && !priorities.includes(group.id)} onClick={() => {
                            const next = priorities.includes(group.id) ? priorities.filter(id => id !== group.id) : [...priorities, group.id];
                            setPriorities(next); setOpenGroup(null);
                            record('comparison_priority_selected', next.join(','), { priority_ids: next });
                          }} className="min-h-11 rounded-md border border-slate-200 px-2 text-xs aria-pressed:border-blue-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-700 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-blue-600">{t(group.label)}</button>)}
                        </div>
                      </div>
                      <div role="progressbar" aria-label={t('Critérios explorados')} aria-valuenow={seenGroups.length} aria-valuemin={0} aria-valuemax={groups.length} className="h-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-600 motion-safe:transition-all" style={{ width: `${seenGroups.length / groups.length * 100}%` }} />
                      </div>
                    </div>
                  )}
                  {mode === 'differences' && <p className="mt-2 text-xs text-slate-600">{t('Apenas diferenças entre valores informados. Dados ausentes não contam como diferença.')}</p>}
                  {mode === 'summary' && (
                    <div className="mt-3 space-y-2">
                      <h3 className="text-sm font-semibold text-slate-900">{t('Resumo da comparação')}</h3>
                      <p className="text-xs text-slate-600">{t('Diferenças identificadas nos dados disponíveis, sem ranking automático.')}</p>
                      <p className="text-xs text-slate-600">{t('Seções exploradas: {count} de {max}', { count: seenGroups.length, max: groups.length })}</p>
                      {orderedGroups.map((group) => {
                        const count = group.criteria.filter((criterion) => hasKnownDifference(criterion, companies)).length;
                        const known = group.criteria.filter(criterion => companies.every(company => isKnown(criterion.value(company)))).length;
                        return (
                          <button key={group.id} type="button" onClick={() => { setMode('comparison'); openSection(group.id); }}
                            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 text-left text-xs font-medium text-slate-800 focus-visible:ring-2 focus-visible:ring-blue-600">
                            <span>{t(group.label)}</span>
                            <span className="min-w-0 text-right tabular-nums text-slate-600">{t('{count} diferenças · {known}/{max} completos', { count, known, max: group.criteria.length })} <ChevronDown className="inline h-3.5 w-3.5 -rotate-90" aria-hidden="true" /></span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </td>
              </tr>
            </tbody>
            {mode !== 'summary' && visibleGroups.map((group, index) => {
              const differences = group.criteria.filter((criterion) => hasKnownDifference(criterion, companies));
              const criteria = mode === 'differences' ? differences : group.criteria;
              if (criteria.length === 0) return null;
              return <TableGroup
                key={group.id}
                group={{ ...group, criteria }}
                companies={companies}
                isFluid={isFluid}
                isOpen={openGroup === group.id}
                onToggle={() => toggleGroup(group.id)}
                contentId={`${instanceId}-comparison-group-${group.id}`}
                explored={seenGroups.includes(group.id)}
                differenceCount={differences.length}
                onNext={() => {
                  const next = visibleGroups[index + 1];
                  if (next) openSection(next.id); else switchMode('summary');
                  const target = next ? `${instanceId}-comparison-group-${next.id}-trigger` : `${instanceId}-mode-summary`;
                  requestAnimationFrame(() => document.getElementById(target)?.focus());
                }}
                nextLabel={index < visibleGroups.length - 1 ? t('Próximo critério') : t('Ver resumo da comparação')}
              />;
            })}
            {mode === 'differences' && !groups.some((group) => group.criteria.some((criterion) => hasKnownDifference(criterion, companies))) && (
              <tbody className="max-md:block"><tr className="max-md:block"><td colSpan={companies.length + 1} className="p-3 text-xs text-slate-600 max-md:block">{t('Nenhuma diferença identificada entre os valores informados.')}</td></tr></tbody>
            )}
            <tbody className="max-md:block">
              <tr className={`border-t border-slate-200 bg-slate-50/50 align-top max-md:grid ${companies.length > 1 ? 'max-md:grid-cols-2' : 'max-md:grid-cols-1'}`}>
                <th
                  scope="row"
                  className={`border-r border-slate-200 bg-slate-50/90 p-3 text-xs font-bold text-slate-800 max-md:border-r-0 ${companies.length > 1 ? 'max-md:col-span-2' : ''} ${
                    isFluid ? '' : 'sticky left-0 z-20'
                  }`}
                >
                  {t('Próximo passo')}
                </th>
                {companies.map((company) => {
                  const eligible = canUsePaidConversion(company, 'quote');
                  return (
                    <td
                      key={company.id}
                      className={`min-w-0 border-r border-slate-200 p-3 align-top max-md:border-r-0 max-md:p-2.5 ${
                        isFluid ? 'min-w-0' : 'min-w-[180px]'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-2 w-full">
                        {eligible && (
                          <QuoteCTA
                            context="comparison"
                            className="min-h-11"
                            onRequest={() => onQuote(company)}
                          />
                        )}
                        <Link
                          href={`/companies/${company.slug || company.id}`}
                          className="w-full py-1 text-center text-xs sm:text-[13px] font-semibold text-blue-700 hover:text-blue-800 hover:underline leading-tight min-w-0 break-words"
                        >
                          {t('Ver perfil completo')} <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
        {!isFluid && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white via-white/65 to-transparent md:hidden"
          />
        )}
      </div>
    </section>
  );
}

function TableGroup({
  group,
  companies,
  isFluid,
  isOpen,
  onToggle,
  contentId,
  explored,
  differenceCount,
  onNext,
  nextLabel,
}: {
  group: Group;
  companies: CompareCompany[];
  isFluid: boolean;
  isOpen: boolean;
  onToggle: () => void;
  contentId: string;
  explored: boolean;
  differenceCount: number;
  onNext: () => void;
  nextLabel: string;
}) {
  const { t, number } = useCompareCopy();
  const Icon = groupIcons[group.id as keyof typeof groupIcons];

  return (
    <>
      <tbody className="max-md:block">
        <tr className={`border-t border-slate-200/90 max-md:block ${isOpen ? 'bg-blue-50/80' : 'bg-white'}`}>
          <th colSpan={companies.length + 1} className="p-0 text-left max-md:block">
            <button
              type="button"
              aria-expanded={isOpen}
              id={`${contentId}-trigger`}
              aria-controls={contentId}
              onClick={onToggle}
              className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-xs sm:text-[13px] font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <Icon className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <span className="min-w-0 flex-1">{t(group.label)}</span>
              {explored && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />}
              <span className="shrink-0 text-[11px] font-normal tabular-nums text-slate-500">{number(group.criteria.length)}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 motion-safe:transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </th>
        </tr>
      </tbody>
      <tbody id={contentId} hidden={!isOpen} className="max-md:block [&[hidden]]:hidden">
        {isOpen && group.criteria.map((criterion) => (
          <tr key={criterion.label} className={`border-b border-slate-100 last:border-b-0 max-md:grid ${companies.length > 1 ? 'max-md:grid-cols-2' : 'max-md:grid-cols-1'}`}>
            <th
              scope="row"
              className={`border-r border-slate-200 bg-slate-50/70 p-2.5 sm:px-4 sm:py-3 text-xs sm:text-[13px] font-medium text-slate-700 break-words max-md:border-r-0 max-md:bg-slate-50/90 max-md:px-3 max-md:py-2 ${companies.length > 1 ? 'max-md:col-span-2' : ''} ${
                isFluid ? '' : 'sticky left-0 z-20'
              }`}
            >
              {t(criterion.label)}
            </th>
            {companies.map((company) => (
              <td
                key={company.id}
                className={`min-w-0 border-r border-slate-100 p-2.5 sm:px-4 sm:py-3 text-left sm:text-center text-xs sm:text-[13px] text-slate-800 break-words max-md:border-r-0 max-md:px-3 max-md:py-2.5 max-md:text-left ${
                  isFluid ? 'min-w-0' : 'min-w-[180px]'
                }`}
              >
                <DisplayValue value={criterion.value(company)} suffix={criterion.suffix} localizedValue={criterion.localizedValue} warranty={criterion.warranty} />
              </td>
            ))}
          </tr>
        ))}
        {isOpen && (
          <tr className="max-md:block">
            <td colSpan={companies.length + 1} className="p-2.5 max-md:block">
              <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                {t('Diferenças identificadas')}: {number(differenceCount)}. {t('Dados ausentes não contam como diferença.')}
              </p>
            </td>
          </tr>
        )}
        {isOpen && <tr className="max-md:block"><td colSpan={companies.length + 1} className="p-2 max-md:block"><button type="button" onClick={onNext} className="min-h-11 w-full rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-600">{nextLabel}</button></td></tr>}
      </tbody>
    </>
  );
}
