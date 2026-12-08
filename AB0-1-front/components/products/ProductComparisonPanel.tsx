'use client';

import { useEffect, useState } from 'react';
import { buildProductPath } from '@/lib/slug';
import type { Product } from '@/lib/api';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { productsApiSafe, type ProductComparisonResponse, type ProductComparisonReason } from '@/lib/api-client';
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
  if (/dimens|height|width|depth|peso|weight|glass|frame|load|vidro/i.test(key)) return 'Dimensões e construção';
  if (/cable|connector|conector|junction|ip_rating|diode|ocpp|wifi|rfid|monitoramento|billing|multi_site|white_label|integrations|^api$/i.test(key)) return 'Conectividade e proteção';
  if (/voltage|tensao|corrente|voc|isc|vmp|imp|fuse|mppt/i.test(key)) return 'Características elétricas';
  if (/potencia|power|eficiencia|efficiency/i.test(key)) return 'Potência e eficiência';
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
    if (!point || typeof point !== 'object' || !Number.isSafeInteger(point.year) || point.year <= 0 ||
        !['number', 'string'].includes(typeof point.retained_power_pct) || String(point.retained_power_pct).trim() === '') return [];
    const pct = Number(point.retained_power_pct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return [];
    points.push({ year: point.year, retained_power_pct: pct });
  }
  points.sort((a, b) => a.year - b.year);
  if (points.some((p, i) => i > 0 && (p.year === points[i - 1].year || p.retained_power_pct > points[i - 1].retained_power_pct))) return [];
  return points;
}

function approvedSource(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash ? url : null;
  } catch {
    return null;
  }
}

export function specificationText(value: unknown): string {
  if (value === null || value === undefined) return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.every(item => typeof item === 'string')) return value.join(', ');
  if (typeof value === 'object' && !Array.isArray(value) && 'min' in value && 'max' in value &&
      ['string', 'number'].includes(typeof value.min) && ['string', 'number'].includes(typeof value.max)) return String(value.min) + ' – ' + String(value.max);
  const points = warrantyMilestones(value);
  if (points.length) return points.map(p => p.year + ' anos: ' + p.retained_power_pct + '%').join('; ');
  return 'Consultar ficha técnica';
}

export function ProductComparisonPanel({ ids, onRemove, onAdd, onReplace, onRequestQuote }: {
  ids: number[];
  onRemove?: (id: number) => void;
  onAdd?: (product: Product) => void;
  onReplace?: (id: number, product: Product) => void;
  onRequestQuote?: () => void;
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
    setPriority('neutral');
    if (ids.length < 2 || ids.length > 4) return;
    void productsApiSafe.compare(ids).then(response => {
      if (!current) return;
      if (response.error) setError(true);
      else { setData(response); trackProductComparison('product_compared', ids); }
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
    // The ordered IDs form the request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retry]);
  const groups = new Map<string, ProductComparisonResponse['comparisons']>();
  for (const row of (data?.presentation_rows ?? [...(data?.comparisons || []), ...(data?.non_comparable || [])])) {
    // Unknown or unvalidated values must not be interpreted as differences.
    if (differences && (row.reason || row.values.some(v => v.status === 'conflicted' || v.status === 'revoked' || v.evidence_state) || new Set(row.values.map(v => JSON.stringify(v.value))).size < 2)) continue;
    const group = specificationGroup(row.key) + (data?.comparison_mode === 'heterogeneous' && row.family ? ' · ' + row.family : '');
    groups.set(group, [...(groups.get(group) || []), row]);
  }
  const allGroups = new Set((data?.presentation_rows ?? [...(data?.comparisons || []), ...(data?.non_comparable || [])]).map(row => specificationGroup(row.key)));
  const availablePriorities = priorities.filter(([id, , group]) => id === 'neutral' || allGroups.has(group));
  const activePriority = availablePriorities.some(item => item[0] === priority) ? priority : 'neutral';
  const priorityGroup = availablePriorities.find(item => item[0] === activePriority)?.[2];
  const orderedGroups = Array.from(groups.entries()).sort(([a], [b]) => Number(b.split(' · ')[0] === priorityGroup) - Number(a.split(' · ')[0] === priorityGroup));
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
  return (
    <div className="min-w-0 space-y-3">
      <p className="text-xs text-slate-600">{t('{count} produtos selecionados · Dados técnicos sem ranking patrocinado.', { count: ids.length })}</p>
      {ids.length < 2 ? <p role="status">{t("Selecione pelo menos dois produtos.")}</p> : error ? <div role="alert">{t("Não foi possível carregar a comparação.")} <Button size="sm" onClick={() => setRetry(value => value + 1)}>{t("Tentar novamente")}</Button></div> : !data ? <p role="status">{t("Carregando comparação...")}</p> : <>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('Modo de comparação')}>
          <Button size="sm" variant={!differences ? 'default' : 'outline'} aria-pressed={!differences} onClick={() => setDifferences(false)}>{t("Todos os critérios")}</Button>
          <Button size="sm" variant={differences ? 'default' : 'outline'} aria-pressed={differences} onClick={() => { setDifferences(true); trackProductComparison('comparison_differences_enabled', ids); }}>{t("Diferenças validadas")}</Button>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-xs font-medium">
          {t('O que importa para você?')}
          <select className="min-h-11 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-sm" value={activePriority} onChange={event => { setPriority(event.target.value); trackProductComparison('comparison_priority_selected', ids, { priority: event.target.value }); }}>
            {availablePriorities.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        {activePriority !== 'neutral' && <p className="text-xs text-slate-600">{t("Os critérios relevantes aparecem primeiro. Os dados e a comparabilidade não mudam.")}</p>}
        {data.comparison_mode && data.comparison_mode !== 'homogeneous' && <p className="rounded-lg bg-blue-50 p-2 text-xs text-slate-700">{t(data.comparison_mode === 'heterogeneous' ? 'Famílias técnicas diferentes: consulte os critérios aplicáveis a cada equipamento.' : 'Família técnica ainda não confirmada para todos os equipamentos.')}</p>}
        {data.non_comparable.length > 0 && <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{t("Valores informados sem evidência suficiente são apresentados apenas para consulta, sem conclusão de superioridade.")}</p>}
        {groups.size === 0 && <p role="status" className="rounded-lg border bg-slate-50 p-3 text-sm">{t(differences ? 'Nenhuma diferença validada.' : 'Especificações técnicas ainda não informadas para esta seleção.')}</p>}
        <div className="max-h-[58dvh] max-w-full overflow-auto rounded-xl border border-slate-200" data-testid="comparison-matrix" tabIndex={0} aria-label={t("Critérios técnicos")}>
          <div style={{ minWidth: comparisonGrid(data.products.length).minWidth }}>
        <div className="sticky top-0 z-20 grid border-b bg-white" style={{ gridTemplateColumns: comparisonGrid(data.products.length).gridTemplateColumns, minWidth: comparisonGrid(data.products.length).minWidth }}><div className="sticky left-0 z-30 flex items-end bg-white p-2 text-xs font-semibold text-slate-600">{t("Critério")}</div>
          {data.products.map(product => <div key={product.id} className="relative min-w-0 border-l border-slate-200 p-2">
            <div className="absolute right-0 top-0 flex items-center justify-end gap-1"><FavoriteButton favoritableType="Product" favoritableId={product.id} source="product_comparison" /></div>
            <ProductThumbnail product={product} className="mx-auto mb-1 h-[56px] w-full sm:h-[80px]" />
            <ProductBrandIdentity brand={product.brand} />
            <p title={product.name} className={"mt-1 line-clamp-2 break-words " + MARKETPLACE_UI.cardTitle}>{product.name}</p>
            {product.sku && <p title={product.sku} className="truncate text-[11px] text-slate-500">{product.sku}</p>}
            <Link className="text-xs text-blue-700 underline" href={buildProductPath(product.id, product.name)}>{t("Ver produto")}</Link>
            {onRemove && <Button size="sm" variant="ghost" onClick={() => onRemove(product.id)} aria-label={t('Remover {name}', { name: product.name })}>{t("Remover")}</Button>}
          </div>)}
        </div>
        {orderedGroups.map(([group, rows]) => <section key={group} className="border-b border-slate-200">
          <button type="button" className="sticky left-0 flex min-h-[44px] w-full max-w-[min(100%,320px)] items-center justify-between gap-2 bg-white px-3 text-left text-sm font-semibold" aria-expanded={openGroup === group} onClick={() => {
            const next = openGroup === group ? null : group;
            setOpenGroup(next);
            setExpandedAttribute(null);
          }}><span>{group.split(' · ').map(part => t(part)).join(' · ')} ({rows.length})</span><span aria-hidden>{openGroup === group ? '−' : '+'}</span></button>
          {openGroup === group && <div>
            <table className={"w-full table-fixed border-collapse " + MARKETPLACE_UI.compact} style={{ minWidth: comparisonGrid(data.products.length).minWidth }}>
              <colgroup><col style={{ width: comparisonGrid(data.products.length).criterionWidth }} />{data.products.map(p => <col key={p.id} />)}</colgroup><thead className="sr-only"><tr><th scope="col" className="sticky left-0 bg-white p-2 text-left">{t("Critério")}</th>{data.products.map(p => <th scope="col" key={p.id} className="min-w-24 p-2 text-left">{p.name}</th>)}</tr></thead>
              <tbody>{rows.map((row, index) => <tr key={(row.family || '') + ':' + row.key + ':' + index} className="border-t">
                <th scope="row" className="sticky left-0 z-10 break-words bg-white p-2 text-left align-top font-medium"><button type="button" className="text-left underline decoration-dotted" aria-expanded={expandedAttribute === (row.family || '') + ':' + row.key} onClick={() => {
                    const next = expandedAttribute === (row.family || '') + ':' + row.key ? null : (row.family || '') + ':' + row.key;
                    setExpandedAttribute(next);
                    if (next) trackProductComparison('product_specs_expanded', ids, { attribute_key: row.key });
                  }}>{row.label}{row.unit && ' (' + row.unit + ')'}</button>
                  {expandedAttribute === (row.family || '') + ':' + row.key && <span className="block text-[11px] text-slate-500">{row.reason ? t(reasons[row.reason]) : t('Fonte verificada')}</span>}{row.reason && <span className="block text-[11px] font-normal text-slate-500">{t(reasons[row.reason])}</span>}</th>
                {data.products.map(p => {
                  const value = row.values.find(v => v.product_id === p.id);
                  const blockedEvidence = value?.status === 'revoked' || value?.status === 'conflicted' || Boolean(value?.evidence_state);
                  const source = !blockedEvidence && value?.evidence?.status === 'verified' ? approvedSource(value.evidence.source_url) : null;
                  const spec = p.specs?.find(s => s.key === row.key && (!row.family || s.product_type === row.family));
                  const discoveryHref = !blockedEvidence && spec ? technicalAttributeHref(spec, process.env.NEXT_PUBLIC_PRODUCT_TECHNICAL_FILTERS_V3 === 'true', process.env.NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2 === 'true') : null;
                  return <td key={p.id} className="break-words border-l p-2 align-top">
                    {value?.status === 'not_applicable' ? t('Não se aplica') : value?.value === null || value?.value === undefined ? t('Não informado') : specificationText(value.value)}
                    {blockedEvidence && <p className="mt-1 text-[11px] font-medium text-amber-800">{t(value?.status === 'revoked' || value?.evidence_state === 'revoked' ? 'Evidência revogada' : 'Evidência divergente')}</p>}
                    {discoveryHref && <Link className="flex min-h-[44px] items-center text-[11px] text-blue-700 underline" href={discoveryHref}>{t('Explorar este atributo')}</Link>}
                    {source && <div className="mt-1 space-y-1 text-[11px]">
                      <a href={source.href} onClick={() => trackProductComparison('specification_source_opened', ids, { attribute_key: row.key })} target="_blank" rel="noopener noreferrer" className="block text-blue-700 underline">{t("Fonte verificada")}</a>
                      {source.pathname.toLowerCase().endsWith('.pdf') && <button type="button" className="min-h-11 text-blue-700 underline" onClick={() => { setDocumentUrl(source.href); trackProductComparison('datasheet_opened', ids, { attribute_key: row.key }); }}>{t("Visualizar PDF")}</button>}
                    </div>}
                  </td>;
                })}
              </tr>)}</tbody>
            </table>
          </div>}
          {openGroup === group && rows.filter(row => row.key === 'power_warranty_milestones').flatMap(row => row.values).map(value => {
            if (value.status === 'revoked' || value.status === 'conflicted' || value.evidence_state || value.evidence?.status !== 'verified' || value.evidence.measurement_condition !== 'manufacturer_warranty') return null;
            const points = warrantyMilestones(value.value);
            if (!points.length) return null;
            const name = data.products.find(product => product.id === value.product_id)?.name;
            return <figure key={value.product_id} className="border-t p-3">
              <figcaption className="text-xs font-semibold">{name} · {t('Pontos de garantia documentados')}</figcaption>
              <div className="mt-2 space-y-2">
                {points.map(point => <div key={point.year} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 text-xs">
                  <span>{t('{year} anos', { year: point.year })}</span><div className="h-2 rounded bg-slate-100" aria-hidden="true"><div className="h-full rounded bg-blue-600" style={{ width: point.retained_power_pct + '%' }} /></div><span>{point.retained_power_pct}%</span>
                </div>)}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{t("Apenas pontos comprovados; sem projeção anual.")}</p>
            </figure>;
          })}
        </section>)}
          </div>
        </div>
        {!differences && <section className="rounded-lg border border-slate-200"><details><summary className="cursor-pointer px-3 py-3 text-sm font-semibold">{t('Visão geral')}</summary><div className="grid gap-2 p-3" style={{ gridTemplateColumns: 'repeat(' + data.products.length + ', minmax(0, 1fr))' }}>{data.products.map(product => <div key={product.id} className="min-w-0 break-words text-xs"><p>{product.brand?.name || t('Não informado')}</p><p>{product.categories?.map(category => category.name).filter(Boolean).join(', ') || product.category?.name || t('Não informado')}</p></div>)}</div></details></section>}
        <ProductAlternatives products={data.products} selectedIds={ids} onAdd={onAdd} onReplace={onReplace} />
        {documentUrl && <section className="space-y-2 rounded-lg border p-3" aria-label={t('Visualizador de datasheet')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Datasheet</h3>
            <Button variant="ghost" size="sm" onClick={() => setDocumentUrl(null)}>{t("Fechar documento")}</Button>
          </div>
          <iframe title={t('Visualização do datasheet')} src={documentUrl} loading="lazy" sandbox="" referrerPolicy="no-referrer" className="h-[45dvh] w-full rounded border" />
          <a href={documentUrl} target="_blank" rel="noopener noreferrer" className="block text-xs text-blue-700 underline">{t("Abrir PDF em nova aba")}</a>
          <p className="text-xs text-slate-500">{t("Se o navegador bloquear a visualização, abra a fonte em nova aba.")}</p>
        </section>}
        {showSuppliers && <section aria-label={t('Fornecedores dos produtos')} className="space-y-2 rounded-lg border p-3">
          {data.products.map(product => {
            const suppliers = getAuthorizedProductSuppliers(product.company_relationships);
            return <div key={product.id} className="space-y-1">
              <h3 className="text-sm font-semibold">{product.name}</h3>
              {suppliers.length ? suppliers.map(supplier => <div key={supplier.company_id + ':' + supplier.relationship_type} className="flex flex-wrap items-center gap-2">
                <Link className="block text-sm text-blue-700 underline" href={'/companies/' + encodeURIComponent(supplier.company_slug)}><ProductBrandIdentity brand={{ name: supplier.company_name, logo_url: supplier.company_logo_url }} /></Link>
                {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_RFQ_V1 === 'true' && supplier.quote_available === true && <Button size="sm" variant="outline" onClick={() => {
                  onRequestQuote?.();
                  openQuoteWizard({ preferredCompanyId: supplier.company_id, categoryId: product.category_id,
                    source: 'compare', decisionContext: { source: 'compare', view_mode: 'compare', product_ids: [product.id] } });
                }}>{t("Solicitar orçamento")}</Button>}
              </div>) : <p className="text-xs text-slate-500">{t("Nenhum fornecedor autorizado informado.")}</p>}
            </div>;
          })}
          <p className="text-xs text-slate-500">{t("Confirme disponibilidade e condições diretamente com o fornecedor.")}</p>
        </section>}
        <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t bg-white/95 py-2 backdrop-blur-sm">
          {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_SAVES_V1 === 'true' && <SavedProductComparisons ids={ids} />}
          <Button variant="outline" onClick={shareComparison}>{t("Compartilhar")}</Button>
          <Button asChild variant="outline"><Link href={sharePath}>{t("Comparação completa")}</Link></Button>
          <Button onClick={() => { if (!showSuppliers) trackProductComparison('supplier_discovery_opened', ids); setShowSuppliers(value => !value); }} aria-expanded={showSuppliers}>{t("Encontrar fornecedores")}</Button>
        </div>
        {shareFeedback && <p role="status" className="text-xs">{t(shareFeedback)}</p>}
      </>}
    </div>
  );
}
