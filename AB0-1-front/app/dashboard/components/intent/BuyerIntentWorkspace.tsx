'use client';

import { useDashboardCopy } from '@/components/i18n/useDashboardCopy';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Activity,
  GitCompare,
  Users,
  Bell,
  ShieldCheck,
  Eye,
  Target,
  Check,
  Sparkles,
  Download,
  RefreshCw,
  Search,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  X,
  Link2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  fetchBuyerIntentAccounts,
  fetchBuyerIntentReporting,
  fetchBuyerIntentAccountDetail,
  type BuyerIntentAccount,
  type BuyerIntentReportingData,
  type IcpFilterCriteria,
  EMPTY_REPORTING_DATA,
  BuyerIntentApiError,
} from '@/lib/api/buyer-intent';
import { useCompanyContext } from '@/context/CompanyContext';
import { useAuth } from '@/contexts/AuthContext';
import TrackingAttributionWorkspace from '../tracking/TrackingAttributionWorkspace';
import ProfileSignalsTab from './ProfileSignalsTab';

interface BuyerIntentWorkspaceProps {
  companyId?: string | number;
  company?: {
    id?: number | string;
    slug?: string | null;
    name?: string | null;
  };
}

type TabType =
  | 'overview'
  | 'profile_signals'
  | 'signals'
  | 'comparisons'
  | 'segments'
  | 'alerts'
  | 'method';

export default function BuyerIntentWorkspace({ companyId, company }: BuyerIntentWorkspaceProps) {
  const { t } = useDashboardCopy();
  const { activeCompany } = useCompanyContext();
  const { user } = useAuth();
  const effectiveCompanyId = companyId ?? activeCompany?.id ?? user?.company_id;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const subtabParam = searchParams.get('subtab');
  const isProspects = subtabParam === 'prospects';

  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (
      subtabParam === 'profile_signals' ||
      subtabParam === 'profile-visitors' ||
      subtabParam === 'profile'
    ) {
      return 'profile_signals';
    }
    if (subtabParam === 'signals') return 'signals';
    if (subtabParam === 'comparisons') return 'comparisons';
    return 'overview';
  });
  const [days, setDays] = useState<'7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { toast } = useToast();

  // Estados de dados reais
  const [accounts, setAccounts] = useState<BuyerIntentAccount[]>([]);
  const [totalAccounts, setTotalAccounts] = useState<number>(0);
  const [reportingData, setReportingData] =
    useState<BuyerIntentReportingData>(EMPTY_REPORTING_DATA);
  const [dataError, setDataError] = useState<BuyerIntentApiError | null>(null);
  const requestSequence = useRef(0);

  // Filtros da aba de sinais
  const [signalSearch, setSignalSearch] = useState('');
  const [signalTypeFilter, setSignalTypeFilter] = useState('all');
  const [signalStageFilter, setSignalStageFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Drawer de Detalhes
  const [selectedAccount, setSelectedAccount] = useState<BuyerIntentAccount | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [accountDetailLoading, setAccountDetailLoading] = useState(false);

  useEffect(() => {
    if (!isDrawerOpen || !selectedAccount?.id || !effectiveCompanyId) return;
    let active = true;
    setAccountDetailLoading(true);
    void fetchBuyerIntentAccountDetail(effectiveCompanyId, selectedAccount.id)
      .then((detail) => {
        if (active) setSelectedAccount((current) => current && String(current.id) === String(detail.id) ? { ...current, ...detail } : current);
      })
      .catch(() => {
        // No fabricated timeline on a failed detail request.
      })
      .finally(() => {
        if (active) setAccountDetailLoading(false);
      });
    return () => { active = false; };
  }, [isDrawerOpen, selectedAccount?.id, effectiveCompanyId]);


  // Alertas locais
  const [alertRules, setAlertRules] = useState({
    compare: true,
    quote: true,
    contact: false,
  });
  const [alertFrequency, setAlertFrequency] = useState('daily');
  const [minEvents, setMinEvents] = useState(10);

  // Linhas ocultas no gráfico

  // Carregar dados reais da API
  const loadData = useCallback(
    async (selectedDays: '7d' | '30d' | '90d', isSilent = false) => {
      const sequence = ++requestSequence.current;
      if (!effectiveCompanyId) {
        setAccounts([]);
        setTotalAccounts(0);
        setReportingData(EMPTY_REPORTING_DATA);
        setDataError(new BuyerIntentApiError(0, 'MISSING_COMPANY', 'unavailable'));
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (!isSilent) setLoading(true);
        setDataError(null);
        const filterCriteria: IcpFilterCriteria = {
          date_range: selectedDays,
          buying_stage: 'all',
          activity_level: 'all',
        };

        const [accRes, repRes] = await Promise.all([
          fetchBuyerIntentAccounts(effectiveCompanyId, filterCriteria),
          fetchBuyerIntentReporting(effectiveCompanyId, Number(selectedDays.slice(0, -1)) as 7 | 30 | 90),
        ]);

        if (requestSequence.current !== sequence) return;
        setAccounts(accRes.scores);
        setTotalAccounts(accRes.total);
        setReportingData(repRes);
        setDataError(null);
      } catch (err) {
        if (requestSequence.current !== sequence) return;
        setAccounts([]);
        setTotalAccounts(0);
        setReportingData(EMPTY_REPORTING_DATA);
        setSelectedAccount(null);
        setDataError(err instanceof BuyerIntentApiError
          ? err
          : new BuyerIntentApiError(0, 'UNKNOWN_ERROR', 'unavailable'));
      } finally {
        if (requestSequence.current === sequence) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [effectiveCompanyId, toast]
  );

  useEffect(() => {
    // Track Your Prospects has its own API. Do not call gated intent_scores
    // while the user is viewing the independent attribution workspace.
    if (!isProspects) void loadData(days);
  }, [days, loadData, isProspects]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData(days, true);
  };

  const handleDownloadCsv = () => {
    const url = `/api/v1/intent_scores/export_csv?company_id=${effectiveCompanyId}`;
    window.open(url, '_blank');
    toast({
      title: 'Download iniciado',
      description: 'O arquivo CSV de resumo de intenção de compra foi gerado.',
    });
  };

  const handleDownloadDetailCsv = () => {
    const url = `/api/v1/intent_scores/export_detail_csv?company_id=${effectiveCompanyId}`;
    window.open(url, '_blank');
    toast({
      title: 'Download iniciado',
      description: 'O arquivo CSV de sinais detalhados foi gerado.',
    });
  };

  const handleSaveAlerts = () => {
    try {
      localStorage.setItem(
        'avalia_buyer_intent_alerts',
        JSON.stringify({ alertRules, alertFrequency, minEvents })
      );
      toast({
        title: 'Preferências salvas',
        description: 'Suas regras de alerta foram salvas neste navegador.',
      });
    } catch {
      toast({
        title: 'Erro',
        description: 'Não foi possível armazenar as preferências.',
        variant: 'destructive',
      });
    }
  };

  // The API reports direct views, competitor views, pricing interactions and
  // stage-classified accounts. None of these are sent quote requests.
  const profileViews = reportingData.traffic_ratio.direct_pageviews;
  const comparisons = reportingData.traffic_ratio.competitive_pageviews;
  const topCompetitors = reportingData.top_competitors_compared || [];
  const pricingInteractions =
    reportingData.top_signals_summary?.find((item) => item.type === 'pricing')?.count ?? 0;
  const decisionAccounts = reportingData.buying_stage_distribution.decision;

  const profileVisitorCount = useMemo(() => {
    return accounts.filter(
      (acc) =>
        acc.direct_pageviews > 0 ||
        (acc.pageviews_breakdown && acc.pageviews_breakdown.profile > 0)
    ).length;
  }, [accounts]);

  // Filtragem de sinais reais
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      const q = signalSearch.toLowerCase();
      const matchesSearch =
        !q ||
        acc.account_name.toLowerCase().includes(q) ||
        acc.location.toLowerCase().includes(q) ||
        String(acc.id).toLowerCase().includes(q);

      const matchesType =
        signalTypeFilter === 'all' ||
        (signalTypeFilter === 'compare' && acc.competitive_pageviews > 0) ||
        (signalTypeFilter === 'view' && acc.direct_pageviews > 0) ||
        (signalTypeFilter === 'start' && acc.hot_signals_count > 0);

      const matchesStage =
        signalStageFilter === 'all' || acc.buying_stage === signalStageFilter;

      return matchesSearch && matchesType && matchesStage;
    });
  }, [accounts, signalSearch, signalTypeFilter, signalStageFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / pageSize));
  const paginatedAccounts = filteredAccounts.slice((page - 1) * pageSize, page * pageSize);

  // Alternar entre Buyer Intent e Track Your Prospects
  if (isProspects) {
    return (
      <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
        <div className="flex border-b border-[hsl(var(--dashboard-border))] pb-px">
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.delete('subtab');
                router.push(`${pathname}?${params.toString()}`);
              }}
              className="h-10 gap-2 text-xs font-bold rounded-b-none border-b-2 border-transparent text-muted-foreground hover:text-foreground px-4"
            >
              <Sparkles className="h-4 w-4 text-amber-500" />
              Intenção de Compra (Marketplace)
            </Button>
            <Button
              variant="default"
              size="sm"
              className="h-10 gap-2 text-xs font-bold rounded-b-none border-b-2 border-blue-600 bg-blue-600/10 text-blue-600 px-4"
            >
              <Link2 className="h-4 w-4 text-blue-600" />
              Track Your Prospects (Atribuição &amp; Tag)
            </Button>
          </div>
        </div>
        <TrackingAttributionWorkspace
          companyId={String(effectiveCompanyId)}
          company={company}
        />
      </div>
    );
  }

  if (!loading && dataError) {
    const locked = dataError.kind === 'feature_locked';
    const unauthorized = dataError.kind === 'unauthorized';
    const forbidden = dataError.kind === 'forbidden';
    const title = locked
      ? 'Pontuação de intenção não incluída no plano'
      : unauthorized
        ? 'Sessão não autenticada'
        : forbidden
          ? 'Acesso à empresa não autorizado'
          : 'Não foi possível consultar a intenção de compra';
    const explanation = locked
      ? 'Os scores de contas exigem o recurso intent_scores habilitado. Analytics avançado e pontuação de intenção são recursos diferentes.'
      : unauthorized
        ? 'Entre novamente na sua conta para consultar os dados da empresa.'
        : forbidden
          ? 'Verifique se sua conta possui vínculo ativo e permissão para consultar esta empresa.'
          : 'A consulta falhou ou apresentou uma resposta inválida. Tente novamente.';

    return (
      <main className="space-y-4" aria-labelledby="buyer-intent-access-heading">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Inteligência de demanda · Estado da consulta
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
            {t('Intenção de Compra')}
          </h1>
        </div>
        <section role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-slate-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-white">
          <h2 id="buyer-intent-access-heading" className="font-semibold">{title}</h2>
          <p className="mt-2 text-xs leading-relaxed">{explanation}</p>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Os números não são exibidos como zero quando a consulta não é autorizada ou falha.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" type="button" onClick={() => void loadData(days)} className="h-8 text-xs">
              Tentar novamente
            </Button>
            {locked && (
              <Button size="sm" variant="outline" type="button"
                onClick={() => router.push(`/dashboard?company_id=${encodeURIComponent(String(effectiveCompanyId))}&tab=product-pricing`)}
                className="h-8 text-xs">
                Consultar planos
              </Button>
            )}
            <Button size="sm" variant="outline" type="button" onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.set('subtab', 'prospects');
              router.push(`${pathname}?${params.toString()}`);
            }} className="h-8 text-xs">
              {t('Track Your Prospects')}
            </Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
      {/* Topo: Kicker, Título, Subtítulo e Ações */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            <Target className="h-3.5 w-3.5 text-blue-600" />
            Inteligência de Demanda
          </div>
          <h1 className="mt-1 text-[22px] font-semibold tracking-tight text-[hsl(var(--dashboard-ink))]">
            {t('Intenção de Compra')}
          </h1>
          <p className="mt-1 max-w-3xl text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Entenda o interesse na sua empresa dentro do marketplace — visitas ao perfil,
            comparações, simulações e pedidos de orçamento.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab('method')}
            className="h-9 gap-1.5 text-xs font-semibold"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
            Como funciona
          </Button>

          <Button
            size="sm"
            onClick={handleDownloadCsv}
            disabled={loading || Boolean(dataError)}
            className="h-9 gap-1.5 bg-blue-600 text-white font-semibold text-xs shadow-xs hover:bg-blue-700"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString());
              params.set('subtab', 'prospects');
              router.push(`${pathname}?${params.toString()}`);
            }}
            className="h-9 gap-1.5 text-xs font-semibold text-blue-600 border-blue-200 hover:bg-blue-50 dark:border-blue-900 dark:hover:bg-blue-950/40"
          >
            <Link2 className="h-3.5 w-3.5 text-blue-600" />
            {t('Track Your Prospects')}
          </Button>
        </div>
      </div>

      {/* Surface Superior: Abas e Toolbar */}
      <div className="rounded-xl border border-[hsl(var(--dashboard-border))] bg-white shadow-xs overflow-hidden dark:bg-slate-900">
        {/* Abas */}
        <nav
          className="flex max-w-full gap-1 overflow-x-auto border-b border-[hsl(var(--dashboard-border))] px-2 bg-[hsl(var(--dashboard-surface))]"
          role="tablist"
        >
          {[
            { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
            {
              id: 'profile_signals',
              label: 'Visitantes do Perfil',
              icon: Eye,
              badge: profileVisitorCount > 0 ? String(profileVisitorCount) : undefined,
            },
            { id: 'signals', label: 'Sinais de interesse', icon: Activity },
            { id: 'comparisons', label: 'Comparações', icon: GitCompare },
            { id: 'segments', label: 'Segmentos', icon: Users },
            { id: 'alerts', label: 'Alertas', icon: Bell },
            { id: 'method', label: 'Metodologia', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isCurrent = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={cn(
                  'flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors',
                  isCurrent
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 px-1.5 py-0.2 text-[10px] font-bold">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Toolbar: Status e Período */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <span className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
              loading
                ? 'border-slate-200 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-400'
            )}>
              {loading ? 'Verificando disponibilidade de dados' : 'Consulta de intenção disponível'}
            </span>
            <span className="text-slate-500 hidden sm:inline">
              Eventos internos de compradores no marketplace
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800">
              {(['7d', '30d', '90d'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setDays(p)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-bold text-[11px] transition-colors',
                    days === p
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  )}
                >
                  {p === '7d' ? '7 dias' : p === '30d' ? '30 dias' : '90 dias'}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="h-7 px-2 text-[11px]"
            >
              <RefreshCw className={cn('h-3 w-3 mr-1', refreshing && 'animate-spin')} />
              {t('Atualizar')}
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
      ) : (
        <>
          {/* ========================================================= */}
          {/* ABA 1: VISÃO GERAL */}
          {/* ========================================================= */}
          {activeTab === 'overview' && (
            <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
              {/* 4 Cards de Métricas (KPIs Reais) */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div
                  onClick={() => setActiveTab('profile_signals')}
                  className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-500">
                      <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        <Eye className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Visitas ao perfil
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform flex items-center">
                      Ver lista &rarr;
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                    {profileViews.toLocaleString('pt-BR')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Sinal de <strong className="text-slate-700 dark:text-slate-300">descoberta</strong> no marketplace
                  </div>
                </div>

                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
                  <div className="flex items-center gap-2 text-slate-500">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                      <GitCompare className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Comparações
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                    {comparisons.toLocaleString('pt-BR')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Sinal de <strong className="text-slate-700 dark:text-slate-300">consideração</strong> frente a alternativas
                  </div>
                </div>

                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
                  <div className="flex items-center gap-2 text-slate-500">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                      <Target className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Interações com preços
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                    {pricingInteractions.toLocaleString('pt-BR')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Interações registradas com preços e calculadora
                  </div>
                </div>

                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
                  <div className="flex items-center gap-2 text-slate-500">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                      <Check className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Contas em decisão
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                    {decisionAccounts.toLocaleString('pt-BR')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Contas classificadas como decisão; não são pedidos enviados
                  </div>
                </div>
              </div>

              {/* Banner de Destaque: Visitantes do Perfil (G2 Benchmark) */}
              {profileVisitorCount > 0 && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border border-blue-100 bg-blue-50/60 dark:border-blue-900/40 dark:bg-blue-950/20 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-600 text-white shadow-xs">
                      <Eye className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {profileVisitorCount} {profileVisitorCount === 1 ? 'empresa qualificada visitou' : 'empresas qualificadas visitaram'} o perfil da sua empresa recentemente
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Acesse a lista completa de contas que visualizaram projetos, avaliações e dados de contato.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setActiveTab('profile_signals')}
                    className="h-8 gap-1.5 bg-blue-600 text-white font-semibold text-xs shadow-xs hover:bg-blue-700 self-stretch sm:self-auto"
                  >
                    <span>Ver Visitantes do Perfil</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {/* Grid: Gráfico de Evolução e Funil por Etapa */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Gráfico de Evolução */}
                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Evolução do interesse
                      </h2>
                      <p className="text-xs text-slate-500">
                        Tendência de interações registradas no período ({days === '7d' ? '7 dias' : days === '30d' ? '30 dias' : '90 dias'})
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRefresh}
                      className="h-7 text-xs"
                    >
                      <RefreshCw className="h-3 w-3 mr-1" />
                      {t('Atualizar')}
                    </Button>
                  </div>

                  <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Evolução diária ainda não disponível
                    </p>
                    <p className="max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      A API retorna totais agregados, não uma série temporal diária.
                      Não exibimos curvas estimadas como se fossem eventos históricos.
                    </p>
                  </div>
                </div>

                {/* Distribution from real score classifications, not a conversion funnel. */}
                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Contas por estágio de intenção
                    </h2>
                    <Badge variant="outline" className="text-[10px]">
                      Classificação de contas
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Distribuição dos scores por estágio, não etapas de um funil de pedidos.
                  </p>
                  <div className="mt-5 space-y-4 text-xs">
                    {([
                      { key: 'awareness', label: 'Descoberta' },
                      { key: 'consideration', label: 'Consideração' },
                      { key: 'decision', label: 'Decisão' },
                    ] as const).map(({ key, label }) => {
                      const count = reportingData.buying_stage_distribution[key] ?? 0;
                      const total = reportingData.total_accounts;
                      const percentage = total > 0 ? Math.min(100, (count / total) * 100) : 0;
                      return (
                        <div key={key}>
                          <div className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                            <span>{label}</span>
                            <span>{count.toLocaleString('pt-BR')} contas</span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className="h-full rounded-full bg-blue-600 transition-all"
                              style={{ width: `${percentage}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-4 text-[11px] text-slate-500">
                    Nenhum estágio equivale automaticamente a um orçamento enviado.
                  </p>
                </div>
              </div>

              {/* Tabela de Atividades Recentes */}
              <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Atividades recentes de compradores ({totalAccounts})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Sinais de interação identificados na plataforma Avalia Solar
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('signals')}
                    className="h-8 text-xs font-semibold"
                  >
                    Ver todos os sinais
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Button>
                </div>

                {accounts.length === 0 ? (
                  <div className="py-16 text-center text-slate-500">
                    <Target className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <div className="text-sm font-semibold">Nenhum sinal registrado neste período</div>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                      Conforme novas pesquisas e comparações acontecerem no Avalia Solar, os compradores qualificados aparecerão aqui.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                          <th className="py-2.5 px-3">Último Sinal</th>
                          <th className="py-2.5 px-3">Conta / Organização</th>
                          <th className="py-2.5 px-3">Localização</th>
                          <th className="py-2.5 px-3">Estágio</th>
                          <th className="py-2.5 px-3">Atividade</th>
                          <th className="py-2.5 px-3 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {accounts.slice(0, 5).map((acc) => (
                          <tr
                            key={acc.id}
                            onClick={() => {
                              setSelectedAccount(acc);
                              setIsDrawerOpen(true);
                            }}
                            className="cursor-pointer hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-3 text-slate-500">
                              {acc.last_interaction_at
                                ? new Date(acc.last_interaction_at).toLocaleString('pt-BR', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'Recente'}
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                              {acc.account_name}
                            </td>
                            <td className="py-3 px-3 text-slate-500">{acc.location}</td>
                            <td className="py-3 px-3">
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-[10px] font-bold capitalize',
                                  acc.buying_stage === 'decision'
                                    ? 'border-red-200 bg-red-50 text-red-700'
                                    : acc.buying_stage === 'consideration'
                                      ? 'border-purple-200 bg-purple-50 text-purple-700'
                                      : 'border-slate-200 bg-slate-50 text-slate-700'
                                )}
                              >
                                {acc.buying_stage}
                              </Badge>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {acc.total_score} pts
                              </span>
                              <span className="text-[10px] text-slate-400 ml-1.5">
                                ({acc.signals_count} sinais)
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right text-blue-600">
                              <ChevronRight className="h-4 w-4 inline" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* ABA 2: VISITANTES DO PERFIL (PROFILE SIGNALS - MY.G2)    */}
          {/* ========================================================= */}
          {activeTab === 'profile_signals' && (
            <ProfileSignalsTab
              accounts={accounts}
              reportingData={reportingData}
              days={days}
              companyName={company?.name || activeCompany?.name || 'Sua Empresa'}
              onSelectAccount={(acc) => {
                setSelectedAccount(acc);
                setIsDrawerOpen(true);
              }}
              onExportCsv={handleDownloadCsv}
              onNavigateToTab={(tab) => {
                const params = new URLSearchParams(searchParams.toString());
                params.set('tab', tab);
                router.push(`${pathname}?${params.toString()}`);
              }}
            />
          )}

          {/* ========================================================= */}
          {/* ABA 3: SINAIS DE INTERESSE */}
          {/* ========================================================= */}
          {activeTab === 'signals' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Registro de sinais de interesse
                  </h2>
                  <p className="text-xs text-slate-500">
                    Histórico detalhado de compradores ativos e sinais no marketplace
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadDetailCsv}
                    className="h-8 gap-1.5 text-xs font-semibold"
                  >
                    <Download className="h-3 w-3" />
                    CSV de Sinais Detalhados
                  </Button>
                </div>
              </div>

              {/* Filtros da Tabela */}
              <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="search"
                      placeholder="Buscar por conta ou local..."
                      value={signalSearch}
                      onChange={(e) => {
                        setSignalSearch(e.target.value);
                        setPage(1);
                      }}
                      className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                    />
                  </div>

                  <select
                    value={signalTypeFilter}
                    onChange={(e) => {
                      setSignalTypeFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <option value="all">Todos os tipos de sinal</option>
                    <option value="view">Visualização de perfil</option>
                    <option value="compare">Comparação no comparador</option>
                    <option value="start">Orçamento iniciado</option>
                  </select>

                  <select
                    value={signalStageFilter}
                    onChange={(e) => {
                      setSignalStageFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <option value="all">Todas as etapas de compra</option>
                    <option value="awareness">Descoberta</option>
                    <option value="consideration">Avaliação / Consideração</option>
                    <option value="decision">Decisão</option>
                  </select>
                </div>

                {filteredAccounts.length === 0 ? (
                  <div className="py-16 text-center text-slate-500">
                    <Activity className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <div className="text-sm font-semibold">Nenhum sinal corresponde aos filtros</div>
                    <p className="text-xs text-slate-400 mt-1">
                      Tente redefinir os filtros ou selecionar outro período de tempo.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                          <th className="py-2.5 px-3">Último Sinal</th>
                          <th className="py-2.5 px-3">Conta / Organização</th>
                          <th className="py-2.5 px-3">Localização</th>
                          <th className="py-2.5 px-3">Estágio</th>
                          <th className="py-2.5 px-3">Nível</th>
                          <th className="py-2.5 px-3">Sinais</th>
                          <th className="py-2.5 px-3 text-right">Detalhar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {paginatedAccounts.map((acc) => (
                          <tr
                            key={acc.id}
                            onClick={() => {
                              setSelectedAccount(acc);
                              setIsDrawerOpen(true);
                            }}
                            className="cursor-pointer hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-3 text-slate-500">
                              {acc.last_interaction_at
                                ? new Date(acc.last_interaction_at).toLocaleDateString('pt-BR')
                                : 'Recente'}
                            </td>
                            <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                              {acc.account_name}
                            </td>
                            <td className="py-3 px-3 text-slate-500">{acc.location}</td>
                            <td className="py-3 px-3 capitalize">
                              <Badge variant="outline" className="text-[10px]">
                                {acc.buying_stage}
                              </Badge>
                            </td>
                            <td className="py-3 px-3 capitalize">
                              <span
                                className={cn(
                                  'font-bold text-[11px]',
                                  acc.activity_level === 'high'
                                    ? 'text-emerald-600'
                                    : acc.activity_level === 'medium'
                                      ? 'text-amber-600'
                                      : 'text-slate-500'
                                )}
                              >
                                {acc.activity_level}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              {acc.signals_count} sinais
                            </td>
                            <td className="py-3 px-3 text-right text-blue-600">
                              <ChevronRight className="h-4 w-4 inline" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Paginação */}
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                      <span>
                        Exibindo {Math.min(filteredAccounts.length, (page - 1) * pageSize + 1)}–
                        {Math.min(filteredAccounts.length, page * pageSize)} de {filteredAccounts.length}
                      </span>
                      <div className="flex gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="h-7 px-2 text-[11px]"
                        >
                          Anterior
                        </Button>
                        <span className="flex items-center px-2 font-bold">
                          {page} / {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          className="h-7 px-2 text-[11px]"
                        >
                          Próxima
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* ABA 3: COMPARAÇÕES (IBM CARBON DESIGN SYSTEM) */}
          {/* ========================================================= */}
          {activeTab === 'comparisons' && (
            <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
              {/* Carbon Module Header */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#0f62fe] font-semibold">
                    BENCHMARK COMPETITIVO // COMPARADOR SOLAR
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
                    Comparações e Avaliação de Alternativas
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Métricas auditadas de pareamento direto entre a sua marca e concorrentes no marketplace
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5">
                    JANELA: {days.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Carbon Metric Tiles Grid (High Density) */}
              <div className="grid grid-cols-1 gap-px bg-slate-200 dark:bg-slate-800 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800">
                {/* Tile 1 */}
                <div className="bg-white p-4 dark:bg-slate-900">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Volume de Comparações
                  </div>
                  <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {comparisons.toLocaleString('pt-BR')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Acessos registrados no comparador
                  </div>
                </div>

                {/* Tile 2 */}
                <div className="bg-white p-4 dark:bg-slate-900">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Taxa vs. Visitas do Perfil
                  </div>
                  <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {profileViews > 0
                      ? `${((comparisons / profileViews) * 100).toFixed(1)}%`
                      : '0.0%'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Proporção direta de consideração
                  </div>
                </div>

                {/* Tile 3 */}
                <div className="bg-white p-4 dark:bg-slate-900">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Concorrentes Mapeados
                  </div>
                  <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {topCompetitors.length}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Marcas pareadas na mesma sessão
                  </div>
                </div>

                {/* Tile 4 */}
                <div className="bg-white p-4 dark:bg-slate-900">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Fonte dos Dados
                  </div>
                  <div className="mt-2 text-xs font-mono font-semibold text-[#0f62fe] flex items-center gap-1.5 pt-1">
                    <span className="inline-block h-2 w-2 rounded-none bg-[#0f62fe]" />
                    EVENTOS AUDITADOS
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 font-mono">
                    Zero estimativas sintéticas
                  </div>
                </div>
              </div>

              {/* Carbon Data Table: Concorrentes Mais Comparados */}
              <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-800/40">
                  <div>
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      RANKING DE MARCAS MAIS COMPARADAS
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Frequência de seleção conjunta no Comparador Solar por integradores e compradores
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {topCompetitors.length} {topCompetitors.length === 1 ? 'concorrente identificado' : 'concorrentes identificados'}
                  </span>
                </div>

                {topCompetitors.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-100/60 font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                          <th className="py-2.5 px-4 w-12 text-center">#</th>
                          <th className="py-2.5 px-4">Marca Concorrente</th>
                          <th className="py-2.5 px-4 text-right">Ocorrências</th>
                          <th className="py-2.5 px-4 w-60">Share de Pareamento</th>
                          <th className="py-2.5 px-4 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                        {topCompetitors.map((comp, idx) => {
                          const rankStr = String(idx + 1).padStart(2, '0');
                          const compUrl = comp.slug ? `/companies/${comp.slug}` : null;
                          const compareUrl = comp.id
                            ? `/compare?ids=${effectiveCompanyId},${comp.id}`
                            : comp.slug
                            ? `/compare?companies=${company?.slug || effectiveCompanyId},${comp.slug}`
                            : null;

                          return (
                            <tr
                              key={comp.name || idx}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              {/* Ranking Number */}
                              <td className="py-3 px-4 text-center font-mono text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                                {rankStr}
                              </td>

                              {/* Empresa Concorrente */}
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                    {comp.name.substring(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-slate-900 dark:text-white">
                                        {comp.name}
                                      </span>
                                      {comp.verified && (
                                        <span className="font-mono text-[9px] uppercase tracking-wider px-1 border border-emerald-600/40 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40">
                                          VERIFICADA
                                        </span>
                                      )}
                                    </div>
                                    {comp.slug && (
                                      <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                                        slug: {comp.slug}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Ocorrências */}
                              <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                                {comp.comparisons_count}{' '}
                                <span className="font-sans font-normal text-[11px] text-slate-500">
                                  {comp.comparisons_count === 1 ? 'vez' : 'vezes'}
                                </span>
                              </td>

                              {/* Share Bar */}
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                    <span className="text-slate-500">Proporção</span>
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                      {comp.percentage}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                                    <div
                                      className="h-full bg-[#0f62fe] transition-all"
                                      style={{ width: `${Math.min(100, Math.max(4, comp.percentage))}%` }}
                                    />
                                  </div>
                                </div>
                              </td>

                              {/* Ação / Benchmark */}
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {compareUrl && (
                                    <a
                                      href={compareUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:border-[#0f62fe] hover:text-[#0f62fe] dark:hover:text-[#0f62fe] px-2 py-1 transition-colors"
                                    >
                                      <span>Comparar</span>
                                      <ArrowUpRight className="h-3 w-3" />
                                    </a>
                                  )}
                                  {compUrl && (
                                    <a
                                      href={compUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center font-mono text-[10px] uppercase tracking-wider text-slate-500 hover:text-slate-900 dark:hover:text-white p-1 transition-colors"
                                      title="Ver perfil da empresa"
                                    >
                                      <ArrowUpRight className="h-3.5 w-3.5" />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50/40 dark:bg-slate-900/40">
                    <div className="font-mono text-xs uppercase tracking-wider text-slate-500 font-semibold">
                      [STATUS: NENHUM PAREAMENTO MULTI-MARCA NO PERÍODO]
                    </div>
                    <p className="mt-2 text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                      Foram registradas {comparisons} comparações gerais, mas os identificadores de marcas parceiras na mesma sessão ainda não acumularam amostra nesta janela de {days}. Conforme compradores utilizem o comparador, o ranking de marcas concorrentes será computado em tempo real.
                    </p>
                  </div>
                )}
              </div>

              {/* IBM Carbon Consideration Pipeline Module */}
              <div className="border border-slate-200 dark:border-slate-800 bg-white p-5 dark:bg-slate-900">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                  METODOLOGIA DE CONSIDERAÇÃO // PIPELINE DO MARKETPLACE
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                  Fluxo de Decisão do Comprador
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-px bg-slate-200 dark:bg-slate-800 sm:grid-cols-3 border border-slate-200 dark:border-slate-800">
                  <div className="bg-white p-3 dark:bg-slate-900">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">FASE 01</span>
                    <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1">
                      Descoberta de Perfil
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                      Busca orgânica ou por categoria técnica no ecossistema Avalia Solar.
                    </p>
                  </div>
                  <div className="bg-white p-3 dark:bg-slate-900">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#0f62fe]">FASE 02 // ATIVA</span>
                    <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1">
                      Avaliação de Alternativas
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                      Pareamento direto no Comparador Solar avaliando garantia, eficiência e reputação.
                    </p>
                  </div>
                  <div className="bg-white p-3 dark:bg-slate-900">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">FASE 03</span>
                    <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1">
                      Ação de Orçamento
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                      Solicitação direta de proposta comercial ou clique de contato WhatsApp/telefone.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* ABA 4: SEGMENTOS */}
          {/* ========================================================= */}
          {activeTab === 'segments' && (
            <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Segmentos de interesse
                </h2>
                <p className="text-xs text-slate-500">
                  Distribuição de demanda por categoria consultada no marketplace
                </p>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                A distribuição por categoria ainda não possui eventos associados a categorias auditados.
                Aguardando mensuração. Nenhuma interação por categoria é estimada.
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* ABA 5: ALERTAS */}
          {/* ========================================================= */}
          {activeTab === 'alerts' && (
            <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Alertas de intenção de compra
                </h2>
                <p className="text-xs text-slate-500">
                  Configure notificações sobre novos picos de interesse de compradores
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Regras de monitoramento
                  </h3>

                  <div className="space-y-3 text-xs">
                    <label className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
                      <div>
                        <strong className="block text-slate-800 dark:text-slate-200">
                          Comparações frequentes
                        </strong>
                        <span className="text-slate-500 text-[11px]">
                          Notificar quando sua empresa for comparada com concorrentes
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={alertRules.compare}
                        onChange={(e) =>
                          setAlertRules((prev) => ({ ...prev, compare: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
                      <div>
                        <strong className="block text-slate-800 dark:text-slate-200">
                          Orçamentos iniciados
                        </strong>
                        <span className="text-slate-500 text-[11px]">
                          Notificar quando um comprador abrir o formulário de orçamento
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={alertRules.quote}
                        onChange={(e) =>
                          setAlertRules((prev) => ({ ...prev, quote: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
                      <div>
                        <strong className="block text-slate-800 dark:text-slate-200">
                          Cliques de contato
                        </strong>
                        <span className="text-slate-500 text-[11px]">
                          Notificar cliques em WhatsApp ou telefone no perfil
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={alertRules.contact}
                        onChange={(e) =>
                          setAlertRules((prev) => ({ ...prev, contact: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </label>
                  </div>
                </div>

                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] space-y-4 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Frequência e Limiar
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Frequência de resumo
                      </label>
                      <select
                        value={alertFrequency}
                        onChange={(e) => setAlertFrequency(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none dark:border-slate-800 dark:bg-slate-950"
                      >
                        <option value="daily">Resumo diário</option>
                        <option value="weekly">Resumo semanal</option>
                        <option value="off">Desativado</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Mínimo de interações para disparar
                      </label>
                      <select
                        value={String(minEvents)}
                        onChange={(e) => setMinEvents(Number(e.target.value))}
                        className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none dark:border-slate-800 dark:bg-slate-950"
                      >
                        <option value="5">5 eventos</option>
                        <option value="10">10 eventos</option>
                        <option value="25">25 eventos</option>
                      </select>
                    </div>

                    <Button
                      onClick={handleSaveAlerts}
                      className="mt-4 w-full bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700"
                    >
                      Salvar preferências de alerta
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* ABA 6: METODOLOGIA */}
          {/* ========================================================= */}
          {activeTab === 'method' && (
            <div className="min-w-0 space-y-[var(--dashboard-section-gap,8px)]">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Metodologia e Transparência
                </h2>
                <p className="text-xs text-slate-500">
                  Critérios de mensuração de intenção e respeito à privacidade
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] space-y-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Sinais internos de Intenção de Compra
                  </h3>
                  <p>
                    O módulo de <strong>{t('Intenção de Compra')}</strong> analisa interações comportamentais
                    realizadas estritamente dentro da plataforma Avalia Solar:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px]">
                    <li><strong>Descoberta:</strong> visualizações orgânicas do perfil e avaliações.</li>
                    <li><strong>Consideração:</strong> adições ao comparador solar frente a outras empresas.</li>
                    <li><strong>Avaliação:</strong> uso do dimensionamento solar e simulação de custos.</li>
                    <li><strong>Ação:</strong> preenchimento e envio formal de solicitações de proposta.</li>
                  </ul>
                </div>

                <div className="rounded-[var(--dashboard-card-radius,10px)] border border-[hsl(var(--dashboard-border))] bg-[hsl(var(--dashboard-panel))] p-[var(--dashboard-card-padding,10px)] space-y-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Privacidade e Conformidade LGPD
                  </h3>
                  <p>
                    A plataforma não realiza fingerprinting oculto nem deduz identidades civis sem dados declarados:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px]">
                    <li>Nenhum dado pessoal de comprador é exposto sem consentimento expresso.</li>
                    <li>Sinais são auditáveis e associados a contas reais verificadas.</li>
                    <li>Para rastrear a chegada de compradores ao seu site parceiro, utilize o módulo parceiro.</li>
                  </ul>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const params = new URLSearchParams(searchParams.toString());
                      params.set('subtab', 'prospects');
                      router.push(`${pathname}?${params.toString()}`);
                    }}
                    className="mt-2 text-xs font-semibold text-blue-600 border-blue-200"
                  >
                    <Link2 className="h-3.5 w-3.5 mr-1.5" />
                    Abrir Track Your Prospects
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Drawer de Detalhes da Atividade / Conta Selecionada */}
      {isDrawerOpen && selectedAccount && (
        <>
          <div
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          />
          <aside
            role="dialog"
            aria-modal="true"
            className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl flex flex-col dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  Análise de Sinal de Compra
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedAccount.account_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-[10px] text-slate-500">Estágio de Compra</span>
                  <div className="text-sm font-bold capitalize text-slate-900 dark:text-white mt-0.5">
                    {selectedAccount.buying_stage}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-[10px] text-slate-500">Score de Intenção</span>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedAccount.total_score} pontos
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2">Dados da Conta</h4>
                <dl className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/30">
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-500">Localização</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAccount.location}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-500">Visualizações Diretas</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAccount.direct_pageviews}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-500">Visualizações no Comparador</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAccount.competitive_pageviews}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-500">Última Interação</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAccount.last_interaction_at
                        ? new Date(selectedAccount.last_interaction_at).toLocaleString('pt-BR')
                        : 'Recente'}
                    </dd>
                  </div>
                </dl>
              </div>

              <section aria-label="Histórico de atividades" className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">Histórico de atividades</h4>
                {accountDetailLoading ? (
                  <p className="text-slate-500">Carregando eventos verificados...</p>
                ) : selectedAccount.timeline?.length ? (
                  <ol className="space-y-2 border-l border-slate-200 pl-4 dark:border-slate-700">
                    {selectedAccount.timeline.map((event) => (
                      <li key={event.id} className="relative rounded-md border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{event.description}</p>
                        <p className="mt-1 text-[11px] text-slate-500">{new Date(event.tracked_at).toLocaleString('pt-BR')} · {event.signal_category}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-slate-500">Nenhum evento detalhado disponível para esta sessão.</p>
                )}
              </section>

              {selectedAccount.recommended_action && (
                <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Ação Recomendada
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    {selectedAccount.recommended_action} (Janela sugerida: {selectedAccount.sla_window})
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 p-4 dark:border-slate-800">
              <Button
                variant="outline"
                onClick={() => setIsDrawerOpen(false)}
                className="w-full text-xs font-semibold"
              >
                Fechar detalhes
              </Button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
