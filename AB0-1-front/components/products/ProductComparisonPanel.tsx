'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Share2,
  Store,
  X,
} from 'lucide-react';
import { buildProductPath } from '@/lib/slug';
import type { Product } from '@/lib/api';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  productsApiSafe,
  type ProductComparisonResponse,
  type ProductComparisonReason,
} from '@/lib/api-client';
import { trackProductComparison } from '@/lib/products/product-comparison-events';
import { getAuthorizedProductSuppliers } from '@/lib/product-suppliers';
import { SavedProductComparisons } from './SavedProductComparisons';
import { openQuoteWizard } from '@/lib/quote-wizard';
import { ProductAlternatives } from './ProductAlternatives';
import { ProductThumbnail, ProductBrandIdentity } from './ProductVisualIdentity';
import { FavoriteButton } from '@/components/favorites/FavoriteButton';
import { technicalAttributeHref } from '@/lib/products/technical-discovery';
import { comparisonGrid } from '@/lib/products/decision-specs';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

const reasons: Record<ProductComparisonReason, string> = {
  conditions_unverified: 'Condições de medição não comprovadas',
  template_not_shared: 'Especificação ausente em algum produto',
  unit_unverified: 'Unidade não comprovada',
  unit_mismatch: 'Unidades diferentes',
  value_unknown: 'Valor desconhecido',
};

export function specificationGroup(key: string): string {
  if (/garantia|warranty|degrad/i.test(key)) return 'Garantias e durabilidade';
  if (/capacidade|ciclos|dod_pct|modular_expansivel/i.test(key)) return 'Capacidade e armazenamento';
  if (/temp|thermal/i.test(key)) return 'Desempenho térmico';
  if (/dimens|height|width|depth|peso|weight|glass|frame|load|vidro/i.test(key))
    return 'Dimensões e construção';
  if (
    /cable|connector|conector|junction|ip_rating|diode|ocpp|wifi|rfid|monitoramento|billing|multi_site|white_label|integrations|^api$/i.test(
      key
    )
  )
    return 'Conectividade e proteção';
  if (/voltage|tensao|corrente|voc|isc|vmp|imp|fuse|mppt/i.test(key))
    return 'Características elétricas';
  if (/potencia|power|eficiencia|efficiency|geracao/i.test(key)) return 'Potência e eficiência';
  if (/cell|celula|bifacial|tech|tecnologia|tipo|fases/i.test(key)) return 'Tecnologia';
  return 'Outras especificações';
}

const priorities = [
  ['neutral', 'Sem preferência', ''],
  ['efficiency', 'Potência e eficiência', 'Potência e eficiência'],
  ['warranty', 'Garantia e durabilidade', 'Garantias e durabilidade'],
  ['dimensions', 'Dimensões e peso', 'Dimensões e construção'],
  ['technology', 'Tecnologia', 'Tecnologia'],
  ['capacity', 'Capacidade e armazenamento', 'Capacidade e armazenamento'],
  ['electrical', 'Características elétricas', 'Características elétricas'],
  ['connectivity', 'Conectividade e proteção', 'Conectividade e proteção'],
  ['thermal', 'Desempenho térmico', 'Desempenho térmico'],
] as const;

type WarrantyPoint = { year: number; retained_power_pct: number };

export function warrantyMilestones(value: unknown): WarrantyPoint[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return [];
  const points: WarrantyPoint[] = [];
  for (const point of value) {
    if (
      !point ||
      typeof point !== 'object' ||
      !Number.isSafeInteger(point.year) ||
      point.year <= 0 ||
      !['number', 'string'].includes(typeof point.retained_power_pct) ||
      String(point.retained_power_pct).trim() === ''
    )
      return [];
    const pct = Number(point.retained_power_pct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return [];
    points.push({ year: point.year, retained_power_pct: pct });
  }
  points.sort((a, b) => a.year - b.year);
  if (
    points.some(
      (p, i) =>
        i > 0 &&
        (p.year === points[i - 1].year || p.retained_power_pct > points[i - 1].retained_power_pct)
    )
  )
    return [];
  return points;
}

function approvedSource(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
      ? url
      : null;
  } catch {
    return null;
  }
}

export function specificationText(value: unknown): string {
  if (value === null || value === undefined) return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.every(item => typeof item === 'string')) return value.join(', ');
  if (
    typeof value === 'object' &&
    !Array.isArray(value) &&
    'min' in value &&
    'max' in value &&
    ['string', 'number'].includes(typeof value.min) &&
    ['string', 'number'].includes(typeof value.max)
  )
    return String(value.min) + ' – ' + String(value.max);
  const points = warrantyMilestones(value);
  if (points.length)
    return points.map(p => p.year + ' anos: ' + p.retained_power_pct + '%').join('; ');
  return 'Consultar ficha técnica';
}

function formatPriceBRL(price: unknown): string | null {
  const numeric = typeof price === 'number' ? price : typeof price === 'string' ? Number(price) : NaN;
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return null;
  }
}

function primaryCategoryLabel(product: Product): string | null {
  return product.categories?.[0]?.name || product.category?.name || null;
}

export function ProductComparisonPanel({
  ids,
  onRemove,
  onAdd,
  onReplace,
  onRequestQuote,
  shellMode = false,
  topBanner,
}: {
  ids: number[];
  onRemove?: (id: number) => void;
  onAdd?: (product: Product) => void;
  onReplace?: (id: number, product: Product) => void;
  onRequestQuote?: () => void;
  shellMode?: boolean;
  topBanner?: ReactNode;
}) {
  const { t } = useCompareCopy();
  const [data, setData] = useState<ProductComparisonResponse | null>(null);
  const [error, setError] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [differences, setDifferences] = useState(false);
  const [priority, setPriority] = useState('neutral');
  const [shareFeedback, setShareFeedback] = useState('');
  const [showSuppliers, setShowSuppliers] = useState(false);
  const [retry, setRetry] = useState(0);
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  const [expandedAttribute, setExpandedAttribute] = useState<string | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<number | null>(null);
  const key = ids.join(',');

  useEffect(() => {
    let current = true;
    setData(null);
    setError(false);
    setOpenGroup(null);
    setShowSuppliers(false);
    setShareFeedback('');
    setDocumentUrl(null);
    setExpandedAttribute(null);
    setReplaceTargetId(null);
    setPriority('neutral');
    if (ids.length < 2 || ids.length > 4) return;
    void productsApiSafe
      .compare(ids)
      .then(response => {
        if (!current) return;
        if (response.error) setError(true);
        else {
          setData(response);
          trackProductComparison('product_compared', ids);
        }
      })
      .catch(() => {
        if (current) setError(true);
      });
    return () => {
      current = false;
    };
    // The ordered IDs form the request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);

  const rawRows = data?.presentation_rows ?? [
    ...(data?.comparisons || []),
    ...(data?.non_comparable || []),
  ];
  const groups = new Map<string, ProductComparisonResponse['comparisons']>();
  for (const row of rawRows) {
    // Unknown or unvalidated values must not be interpreted as differences.
    if (
      differences &&
      (row.reason ||
        row.values.some(
          v => v.status === 'conflicted' || v.status === 'revoked' || v.evidence_state
        ) ||
        new Set(row.values.map(v => JSON.stringify(v.value))).size < 2)
    )
      continue;
    const group =
      specificationGroup(row.key) +
      (data?.comparison_mode === 'heterogeneous' && row.family ? ' · ' + row.family : '');
    groups.set(group, [...(groups.get(group) || []), row]);
  }

  const allGroups = new Set(rawRows.map(row => specificationGroup(row.key)));
  const availablePriorities = priorities.filter(
    ([id, , group]) => id === 'neutral' || allGroups.has(group)
  );
  const activePriority = availablePriorities.some(item => item[0] === priority)
    ? priority
    : 'neutral';
  const priorityGroup = availablePriorities.find(item => item[0] === activePriority)?.[2];
  const orderedGroups = Array.from(groups.entries()).sort(
    ([a], [b]) =>
      Number(b.split(' · ')[0] === priorityGroup) - Number(a.split(' · ')[0] === priorityGroup)
  );
  const hasCriteria = orderedGroups.length > 0;
  const grid = comparisonGrid(data?.products.length || ids.length, hasCriteria);

  const distinctCategories = data
    ? Array.from(
        new Set(data.products.map(primaryCategoryLabel).filter((label): label is string => Boolean(label)))
      )
    : [];
  const hasCategoryMismatch =
    data?.comparison_mode === 'heterogeneous' || distinctCategories.length > 1;

  const coverageByProduct = new Map<number, { reported: number; total: number }>();
  if (data) {
    for (const product of data.products) {
      let reported = 0;
      let total = 0;
      for (const row of rawRows) {
        const cell = row.values.find(v => v.product_id === product.id);
        if (cell?.status === 'not_applicable') continue;
        total += 1;
        if (cell && cell.value !== null && cell.value !== undefined && cell.value !== '') {
          reported += 1;
        }
      }
      coverageByProduct.set(product.id, { reported, total });
    }
  }

  const sharePath = '/products/compare?ids=' + ids.join(',');
  const shareComparison = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(new URL(sharePath, window.location.origin).href);
      setShareFeedback('Link copiado.');
      trackProductComparison('comparison_shared', ids);
    } catch {
      setShareFeedback('Abra a comparação completa para copiar o endereço.');
    }
  };

  const handleQuickReplace = (productId: number) => {
    setReplaceTargetId(productId);
    requestAnimationFrame(() => {
      document
        .getElementById('comparison-alternatives')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const bodyContent = (
    <div className="min-w-0 space-y-3">
      {topBanner}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] leading-[16px] text-slate-500">
          {t('{count} produtos selecionados · Dados técnicos sem ranking patrocinado.', {
            count: ids.length,
          })}
        </p>
      </div>

      {ids.length < 2 ? (
        <p role="status" className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          {t('Selecione pelo menos dois produtos.')}
        </p>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
        >
          <span>{t('Não foi possível carregar a comparação.')}</span>
          <Button size="sm" variant="outline" onClick={() => setRetry(value => value + 1)}>
            {t('Tentar novamente')}
          </Button>
        </div>
      ) : !data ? (
        <div role="status" className="space-y-2 py-2">
          <p className="text-xs text-slate-500">{t('Carregando comparação...')}</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          </div>
        </div>
      ) : (
        <>
          {/* Compact controls row: segmented filter + priority select */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-lg bg-slate-100 p-0.5"
              role="group"
              aria-label={t('Modo de comparação')}
            >
              <button
                type="button"
                aria-pressed={!differences}
                onClick={() => setDifferences(false)}
                className={
                  'min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors ' +
                  (!differences
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900')
                }
              >
                {t('Todos os critérios')}
              </button>
              <button
                type="button"
                aria-pressed={differences}
                onClick={() => {
                  setDifferences(true);
                  trackProductComparison('comparison_differences_enabled', ids);
                }}
                className={
                  'min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors ' +
                  (differences
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900')
                }
              >
                {t('Diferenças validadas')}
              </button>
            </div>

            {availablePriorities.length > 1 && (
              <label className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                <span className="sr-only sm:not-sr-only">{t('O que importa para você?')}</span>
                <select
                  aria-label={t('O que importa para você?')}
                  className="min-h-[40px] max-w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
                  value={activePriority}
                  onChange={event => {
                    setPriority(event.target.value);
                    trackProductComparison('comparison_priority_selected', ids, {
                      priority: event.target.value,
                    });
                  }}
                >
                  {availablePriorities.map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {activePriority !== 'neutral' && (
            <p className="text-[11px] leading-4 text-slate-500">
              {t('Os critérios relevantes aparecem primeiro. Os dados e a comparabilidade não mudam.')}
            </p>
          )}

          {/* Equivalence / family mismatch notice (G18) */}
          {hasCategoryMismatch ? (
            <div
              role="note"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-semibold">
                  {t('Equipamentos de categorias ou famílias diferentes')}
                </p>
                <p className="text-[11px] leading-4 text-amber-900/90">
                  {distinctCategories.length > 1
                    ? t('Comparando {categories} — sem equivalência direta de desempenho.', {
                        categories: distinctCategories.join(' × '),
                      })
                    : t('Famílias técnicas diferentes: consulte os critérios aplicáveis a cada equipamento.')}
                </p>
              </div>
            </div>
          ) : data.comparison_mode && data.comparison_mode !== 'homogeneous' ? (
            <p className="rounded-lg bg-slate-100/80 px-3 py-1.5 text-[11px] leading-4 text-slate-600">
              {t('Família técnica ainda não confirmada para todos os equipamentos.')}
            </p>
          ) : null}

          {data.non_comparable.length > 0 && (
            <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] leading-4 text-slate-600">
              {t(
                'Valores informados sem evidência suficiente são apresentados apenas para consulta, sem conclusão de superioridade.'
              )}
            </p>
          )}

          {/* Product Identity Cards & Technical Matrix (G03, G04, G05, G06, G07, G08, G16, G17, G19) */}
          <div
            className="max-w-full overflow-x-auto rounded-xl border border-slate-200/80 bg-white"
            data-testid="comparison-matrix"
            tabIndex={0}
            aria-label={t('Critérios técnicos')}
          >
            <div style={{ minWidth: grid.minWidth || undefined }}>
              <div
                className={
                  'grid ' +
                  (hasCriteria ? 'border-b border-slate-200/80 bg-white' : 'divide-x divide-slate-200/80')
                }
                style={{
                  gridTemplateColumns: grid.gridTemplateColumns,
                  minWidth: grid.minWidth || undefined,
                }}
              >
                {hasCriteria && (
                  <div className="sticky left-0 z-20 flex items-end bg-slate-50/90 p-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {t('Critério')}
                  </div>
                )}
                {data.products.map(product => {
                  const formattedPrice = formatPriceBRL(product.price);
                  const coverage = coverageByProduct.get(product.id);
                  return (
                    <div
                      key={product.id}
                      className={
                        'flex min-w-0 flex-col justify-between p-2.5 sm:p-3 ' +
                        (hasCriteria ? 'border-l border-slate-200/80' : '')
                      }
                    >
                      <div>
                        {/* Reserved top action bar: ZERO overlap with thumbnail (G05, G07, G17) */}
                        <div className="mb-1 flex items-center justify-end -mr-1.5 -mt-1">
                          <FavoriteButton
                            favoritableType="Product"
                            favoritableId={product.id}
                            source="product_comparison"
                            className="h-[44px] w-[44px] text-slate-500"
                          />
                          {onReplace && (
                            <button
                              type="button"
                              onClick={() => handleQuickReplace(product.id)}
                              aria-label={t('Substituir {name}', { name: product.name })}
                              title={t('Substituir')}
                              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                              <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden="true" />
                            </button>
                          )}
                          {onRemove && (
                            <button
                              type="button"
                              onClick={() => onRemove(product.id)}
                              aria-label={t('Remover {name}', { name: product.name })}
                              title={t('Remover')}
                              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                              <X className="h-[18px] w-[18px]" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {/* Proportional thumbnail (G06) */}
                        <ProductThumbnail
                          product={product}
                          className="mx-auto mb-2 h-[64px] w-[64px] sm:h-[84px] sm:w-[84px]"
                        />

                        {/* Brand identity with fallback (G04) */}
                        <ProductBrandIdentity
                          brand={product.brand}
                          fallbackName={product.company?.name}
                          showFallback
                        />

                        {/* Product title & SKU (G08) */}
                        <p
                          title={product.name}
                          className="mt-1 line-clamp-2 break-words text-[13px] font-semibold leading-[18px] text-slate-950 sm:text-[14px] sm:leading-[20px]"
                        >
                          {product.name}
                        </p>
                        {product.sku && (
                          <p
                            title={product.sku}
                            className="mt-0.5 truncate text-[11px] leading-[16px] text-slate-500"
                          >
                            {product.sku}
                          </p>
                        )}
                      </div>

                      <div className="mt-2 space-y-1.5">
                        {formattedPrice && (
                          <p className={MARKETPLACE_UI.price + ' text-slate-950'}>
                            {formattedPrice}
                          </p>
                        )}

                        {/* Technical coverage micro-indicator (G19) */}
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span
                            className={
                              'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ' +
                              (coverage && coverage.reported > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500')
                            }
                          >
                            {coverage && coverage.total > 0
                              ? t('{reported}/{total} specs', {
                                  reported: coverage.reported,
                                  total: coverage.total,
                                })
                              : t('0 specs')}
                          </span>
                          <Link
                            className="inline-flex items-center gap-0.5 text-[12px] font-medium text-blue-700 hover:underline"
                            href={buildProductPath(product.id, product.name)}
                          >
                            <span>{t('Ver produto')}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Technical Criteria Accordions */}
              {orderedGroups.map(([group, rows]) => (
                <section key={group} className="border-b border-slate-200/80 last:border-b-0">
                  <button
                    type="button"
                    className="sticky left-0 flex min-h-[44px] w-full max-w-[min(100%,360px)] items-center justify-between gap-2 bg-slate-50/70 px-3 text-left text-[14px] font-semibold leading-[20px] text-slate-900 hover:bg-slate-100/80"
                    aria-expanded={openGroup === group}
                    onClick={() => {
                      const next = openGroup === group ? null : group;
                      setOpenGroup(next);
                      setExpandedAttribute(null);
                    }}
                  >
                    <span className="truncate">
                      {group
                        .split(' · ')
                        .map(part => t(part))
                        .join(' · ')}{' '}
                      <span className="font-normal text-slate-500">({rows.length})</span>
                    </span>
                    {openGroup === group ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                    )}
                  </button>
                  {openGroup === group && (
                    <div>
                      <table
                        className="w-full table-fixed border-collapse text-[13px] leading-[18px] sm:text-[14px] sm:leading-[20px]"
                        style={{ minWidth: grid.minWidth || undefined }}
                      >
                        <colgroup>
                          <col style={{ width: grid.criterionWidth }} />
                          {data.products.map(p => (
                            <col key={p.id} />
                          ))}
                        </colgroup>
                        <thead className="sr-only">
                          <tr>
                            <th scope="col" className="sticky left-0 bg-white p-2 text-left">
                              {t('Critério')}
                            </th>
                            {data.products.map(p => (
                              <th scope="col" key={p.id} className="min-w-24 p-2 text-left">
                                {p.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, index) => (
                            <tr
                              key={(row.family || '') + ':' + row.key + ':' + index}
                              className="border-t border-slate-100"
                            >
                              <th
                                scope="row"
                                className="sticky left-0 z-10 break-words bg-white p-2 text-left align-top text-[12px] font-medium leading-[18px] text-slate-700 sm:text-[13px]"
                              >
                                <button
                                  type="button"
                                  className="text-left underline decoration-slate-300 decoration-dotted underline-offset-2"
                                  aria-expanded={
                                    expandedAttribute === (row.family || '') + ':' + row.key
                                  }
                                  onClick={() => {
                                    const next =
                                      expandedAttribute === (row.family || '') + ':' + row.key
                                        ? null
                                        : (row.family || '') + ':' + row.key;
                                    setExpandedAttribute(next);
                                    if (next)
                                      trackProductComparison('product_specs_expanded', ids, {
                                        attribute_key: row.key,
                                      });
                                  }}
                                >
                                  {row.label}
                                  {row.unit && ' (' + row.unit + ')'}
                                </button>
                                {expandedAttribute === (row.family || '') + ':' + row.key && (
                                  <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                                    {row.reason ? t(reasons[row.reason]) : t('Fonte verificada')}
                                  </span>
                                )}
                                {row.reason && (
                                  <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                                    {t(reasons[row.reason])}
                                  </span>
                                )}
                              </th>
                              {data.products.map(p => {
                                const value = row.values.find(v => v.product_id === p.id);
                                const blockedEvidence =
                                  value?.status === 'revoked' ||
                                  value?.status === 'conflicted' ||
                                  Boolean(value?.evidence_state);
                                const source =
                                  !blockedEvidence && value?.evidence?.status === 'verified'
                                    ? approvedSource(value.evidence.source_url)
                                    : null;
                                const spec = p.specs?.find(
                                  s =>
                                    s.key === row.key && (!row.family || s.product_type === row.family)
                                );
                                const discoveryHref =
                                  !blockedEvidence && spec
                                    ? technicalAttributeHref(
                                        spec,
                                        process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 ===
                                          'true',
                                        process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true'
                                      )
                                    : null;
                                return (
                                  <td
                                    key={p.id}
                                    className="break-words border-l border-slate-100 p-2 align-top text-slate-900"
                                  >
                                    {value?.status === 'not_applicable'
                                      ? t('Não se aplica')
                                      : value?.value === null || value?.value === undefined
                                        ? t('Não informado')
                                        : specificationText(value.value)}
                                    {blockedEvidence && (
                                      <p className="mt-1 text-[11px] font-medium text-amber-800">
                                        {t(
                                          value?.status === 'revoked' ||
                                            value?.evidence_state === 'revoked'
                                            ? 'Evidência revogada'
                                            : 'Evidência divergente'
                                        )}
                                      </p>
                                    )}
                                    {discoveryHref && (
                                      <Link
                                        className="flex min-h-[36px] items-center text-[11px] text-blue-700 underline"
                                        href={discoveryHref}
                                      >
                                        {t('Explorar este atributo')}
                                      </Link>
                                    )}
                                    {source && (
                                      <div className="mt-1 space-y-0.5 text-[11px]">
                                        <a
                                          href={source.href}
                                          onClick={() =>
                                            trackProductComparison(
                                              'specification_source_opened',
                                              ids,
                                              { attribute_key: row.key }
                                            )
                                          }
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block text-blue-700 underline"
                                        >
                                          {t('Fonte verificada')}
                                        </a>
                                        {source.pathname.toLowerCase().endsWith('.pdf') && (
                                          <button
                                            type="button"
                                            className="min-h-[36px] text-blue-700 underline"
                                            onClick={() => {
                                              setDocumentUrl(source.href);
                                              trackProductComparison('datasheet_opened', ids, {
                                                attribute_key: row.key,
                                              });
                                            }}
                                          >
                                            {t('Visualizar PDF')}
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {openGroup === group &&
                    rows
                      .filter(row => row.key === 'power_warranty_milestones')
                      .flatMap(row => row.values)
                      .map(value => {
                        if (
                          value.status === 'revoked' ||
                          value.status === 'conflicted' ||
                          value.evidence_state ||
                          value.evidence?.status !== 'verified' ||
                          value.evidence.measurement_condition !== 'manufacturer_warranty'
                        )
                          return null;
                        const points = warrantyMilestones(value.value);
                        if (!points.length) return null;
                        const name = data.products.find(
                          product => product.id === value.product_id
                        )?.name;
                        return (
                          <figure key={value.product_id} className="border-t border-slate-100 p-3">
                            <figcaption className="text-xs font-semibold text-slate-900">
                              {name} · {t('Pontos de garantia documentados')}
                            </figcaption>
                            <div className="mt-2 space-y-1.5">
                              {points.map(point => (
                                <div
                                  key={point.year}
                                  className="grid grid-cols-[auto_1fr_auto] items-center gap-2 text-xs"
                                >
                                  <span>{t('{year} anos', { year: point.year })}</span>
                                  <div className="h-2 rounded bg-slate-100" aria-hidden="true">
                                    <div
                                      className="h-full rounded bg-blue-600"
                                      style={{ width: point.retained_power_pct + '%' }}
                                    />
                                  </div>
                                  <span className="tabular-nums">{point.retained_power_pct}%</span>
                                </div>
                              ))}
                            </div>
                            <p className="mt-1.5 text-[11px] text-slate-500">
                              {t('Apenas pontos comprovados; sem projeção anual.')}
                            </p>
                          </figure>
                        );
                      })}
                </section>
              ))}
            </div>
          </div>

          {/* Compact empty-criteria status (G11) */}
          {groups.size === 0 && (
            <p
              role="status"
              className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"
            >
              {t(
                differences
                  ? 'Nenhuma diferença validada.'
                  : 'Especificações técnicas ainda não informadas para esta seleção.'
              )}
            </p>
          )}

          {/* Integrated compact Overview (G10) */}
          {!differences && (
            <section className="rounded-xl bg-slate-50/70">
              <details open={!hasCriteria}>
                <summary className="flex min-h-[44px] cursor-pointer items-center justify-between px-3 py-2 text-[14px] font-semibold leading-[20px] text-slate-900">
                  <span>{t('Visão geral')}</span>
                </summary>
                <div
                  className="grid divide-x divide-slate-200/70 border-t border-slate-200/70"
                  style={{
                    gridTemplateColumns: 'repeat(' + data.products.length + ', minmax(0, 1fr))',
                  }}
                >
                  {data.products.map(product => (
                    <div key={product.id} className="min-w-0 space-y-1 break-words p-2.5 text-xs">
                      <p className="font-medium text-slate-800">
                        {product.brand?.name || product.company?.name || t('Não informado')}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {product.categories
                          ?.map(category => category.name)
                          .filter(Boolean)
                          .join(', ') ||
                          product.category?.name ||
                          t('Não informado')}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            </section>
          )}

          {/* Decision Discovery: Alternatives & Quick Replace (G12, G17) */}
          <ProductAlternatives
            products={data.products}
            selectedIds={ids}
            onAdd={onAdd}
            onReplace={onReplace}
            replaceTargetId={replaceTargetId}
            onClearReplaceTarget={() => setReplaceTargetId(null)}
          />

          {documentUrl && (
            <section
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
              aria-label={t('Visualizador de datasheet')}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Datasheet</h3>
                <Button variant="ghost" size="sm" onClick={() => setDocumentUrl(null)}>
                  {t('Fechar documento')}
                </Button>
              </div>
              <iframe
                title={t('Visualização do datasheet')}
                src={documentUrl}
                loading="lazy"
                sandbox=""
                referrerPolicy="no-referrer"
                className="h-[45dvh] w-full rounded border"
              />
              <a
                href={documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-xs text-blue-700 underline"
              >
                {t('Abrir PDF em nova aba')}
              </a>
              <p className="text-xs text-slate-500">
                {t('Se o navegador bloquear a visualização, abra a fonte em nova aba.')}
              </p>
            </section>
          )}

          {showSuppliers && (
            <section
              aria-label={t('Fornecedores dos produtos')}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3"
            >
              {data.products.map(product => {
                const suppliers = getAuthorizedProductSuppliers(product.company_relationships);
                return (
                  <div key={product.id} className="space-y-1">
                    <h3 className="text-xs font-semibold text-slate-900">{product.name}</h3>
                    {suppliers.length ? (
                      suppliers.map(supplier => (
                        <div
                          key={supplier.company_id + ':' + supplier.relationship_type}
                          className="flex flex-wrap items-center justify-between gap-2 py-1"
                        >
                          <Link
                            className="block text-sm text-blue-700 underline"
                            href={'/companies/' + encodeURIComponent(supplier.company_slug)}
                          >
                            <ProductBrandIdentity
                              brand={{
                                name: supplier.company_name,
                                logo_url: supplier.company_logo_url,
                              }}
                            />
                          </Link>
                          {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_RFQ_V1 === 'true' &&
                            supplier.quote_available === true && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  onRequestQuote?.();
                                  openQuoteWizard({
                                    preferredCompanyId: supplier.company_id,
                                    categoryId: product.category_id,
                                    source: 'compare',
                                    decisionContext: {
                                      source: 'compare',
                                      view_mode: 'compare',
                                      product_ids: [product.id],
                                    },
                                  });
                                }}
                              >
                                {t('Solicitar orçamento')}
                              </Button>
                            )}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500">
                        {t('Nenhum fornecedor autorizado informado.')}
                      </p>
                    )}
                  </div>
                );
              })}
              <p className="text-[11px] text-slate-500">
                {t('Confirme disponibilidade e condições diretamente com o fornecedor.')}
              </p>
            </section>
          )}

          {shareFeedback && (
            <p role="status" className="text-xs font-medium text-slate-600">
              {t(shareFeedback)}
            </p>
          )}
        </>
      )}
    </div>
  );

  /* Single-line native footer <= 64px + safe-area (G13, G20) */
  const footerContent = data && (
    <footer
      data-testid="comparison-footer"
      className={
        'flex min-h-[56px] shrink-0 flex-nowrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white/95 backdrop-blur-md ' +
        (shellMode
          ? 'px-3 pt-2 pb-[max(8px,var(--sab))] sm:px-6'
          : 'sticky bottom-0 z-10 mt-3 py-2')
      }
    >
      <div className="flex shrink-0 items-center gap-1">
        {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_SAVES_V1 === 'true' && (
          <SavedProductComparisons ids={ids} />
        )}
        <button
          type="button"
          onClick={shareComparison}
          aria-label={t('Compartilhar')}
          title={t('Compartilhar')}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:w-auto sm:gap-1.5 sm:px-3"
        >
          <Share2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span className="hidden text-[13px] font-medium sm:inline">{t('Compartilhar')}</span>
        </button>
        <Link
          href={sharePath}
          aria-label={t('Comparação completa')}
          title={t('Comparação completa')}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:w-auto sm:gap-1.5 sm:px-3"
        >
          <Maximize2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span className="hidden text-[13px] font-medium sm:inline">
            {t('Comparação completa')}
          </span>
        </Link>
      </div>

      <button
        type="button"
        onClick={() => {
          if (!showSuppliers) trackProductComparison('supplier_discovery_opened', ids);
          setShowSuppliers(value => !value);
        }}
        aria-expanded={showSuppliers}
        className={
          'inline-flex h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ' +
          (showSuppliers
            ? 'border-slate-900 bg-slate-900 text-white'
            : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100')
        }
      >
        <Store className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span>{t('Encontrar fornecedores')}</span>
      </button>
    </footer>
  );

  if (shellMode) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-6">
          {bodyContent}
        </div>
        {footerContent}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {bodyContent}
      {footerContent}
    </div>
  );
}
