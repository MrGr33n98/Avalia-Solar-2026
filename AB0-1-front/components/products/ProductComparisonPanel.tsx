'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { productsApiSafe, type ProductComparisonResponse, type ProductComparisonReason } from '@/lib/api-client';
import { track } from '@/lib/analytics/lazy';

const reasons: Record<ProductComparisonReason, string> = {
  conditions_unverified: 'Condições de medição não comprovadas',
  template_not_shared: 'Especificação ausente em algum produto',
  unit_unverified: 'Unidade não comprovada',
  unit_mismatch: 'Unidades diferentes',
  value_unknown: 'Valor desconhecido',
};

export function specificationGroup(key: string): string {
  if (/garantia|warranty|degrad/i.test(key)) return 'Garantias e durabilidade';
  if (/temp|thermal/i.test(key)) return 'Desempenho térmico';
  if (/dimens|height|width|depth|peso|weight|glass|frame|load|vidro/i.test(key)) return 'Dimensões e construção';
  if (/cable|connector|junction|ip_rating|diode/i.test(key)) return 'Conectividade e proteção';
  if (/voltage|tensao|corrente|voc|isc|vmp|imp|fuse/i.test(key)) return 'Características elétricas';
  if (/potencia|power|eficiencia|efficiency/i.test(key)) return 'Potência e eficiência';
  if (/cell|celula|bifacial|tech/i.test(key)) return 'Tecnologia';
  return 'Outras especificações';
}

export function specificationText(value: unknown): string {
  if (value === null || value === undefined) return 'Não informado';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return 'Consultar ficha técnica';
}

export function ProductComparisonPanel({ ids, onRemove, categoryId }: {
  ids: number[];
  onRemove?: (id: number) => void;
  categoryId?: number;
}) {
  const [data, setData] = useState<ProductComparisonResponse | null>(null);
  const [error, setError] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [differences, setDifferences] = useState(false);
  const key = ids.join(',');
  useEffect(() => {
    let current = true;
    setData(null);
    setError(false);
    setOpenGroup(null);
    if (ids.length < 2 || ids.length > 4) return;
    void productsApiSafe.compare(ids).then(response => {
      if (!current) return;
      if (response.error) setError(true);
      else setData(response);
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
    // The ordered IDs form the request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const groups = new Map<string, ProductComparisonResponse['comparisons']>();
  for (const row of [...(data?.comparisons || []), ...(data?.non_comparable || [])]) {
    // Unknown or unvalidated values must not be interpreted as differences.
    if (differences && (row.reason || new Set(row.values.map(v => JSON.stringify(v.value))).size < 2)) continue;
    const group = specificationGroup(row.key);
    groups.set(group, [...(groups.get(group) || []), row]);
  }
  return (
    <div className="min-w-0 space-y-3">
      <BannerSlot placement="compare_page_top" page="product_comparison" categoryId={categoryId} limit={3} showDisclosure showLoadingSkeleton={false} lazy={false} />
      <p className="text-xs text-slate-600">{ids.length} produtos selecionados · Dados técnicos sem ranking patrocinado.</p>
      {ids.length < 2 ? <p role="status">Selecione pelo menos dois produtos.</p> : error ? <p role="alert">Não foi possível carregar a comparação.</p> : !data ? <p role="status">Carregando comparação...</p> : <>
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
          {data.products.map(product => <div key={product.id} className="min-w-0 rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">{product.brand?.name}</p>
            <p className="break-words text-sm font-semibold">{product.name}</p>
            {product.slug && <Link className="text-xs text-blue-700 underline" href={'/products/' + encodeURIComponent(product.slug)}>Ver produto</Link>}
            {onRemove && <Button size="sm" variant="ghost" onClick={() => onRemove(product.id)} aria-label={'Remover ' + product.name}>Remover</Button>}
          </div>)}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Modo de comparação">
          <Button size="sm" variant={!differences ? 'default' : 'outline'} aria-pressed={!differences} onClick={() => setDifferences(false)}>Todos os critérios</Button>
          <Button size="sm" variant={differences ? 'default' : 'outline'} aria-pressed={differences} onClick={() => { setDifferences(true); track('comparison_differences_enabled', { product_ids: ids, surface: 'product_comparison' }); }}>Diferenças validadas</Button>
        </div>
        {data.non_comparable.length > 0 && <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Valores informados sem evidência suficiente são apresentados apenas para consulta, sem conclusão de superioridade.</p>}
        {groups.size === 0 && <p role="status" className="text-sm">Nenhum critério disponível neste modo.</p>}
        {Array.from(groups.entries()).map(([group, rows]) => <section key={group} className="rounded-lg border border-slate-200">
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-semibold" aria-expanded={openGroup === group} onClick={() => {
            const next = openGroup === group ? null : group;
            setOpenGroup(next);
            if (next) track('product_specs_expanded', { product_ids: ids, group, surface: 'product_comparison' });
          }}><span>{group} ({rows.length})</span><span aria-hidden>{openGroup === group ? '−' : '+'}</span></button>
          {openGroup === group && <div className="max-w-full overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead><tr><th scope="col" className="sticky left-0 bg-white p-2 text-left">Critério</th>{data.products.map(p => <th scope="col" key={p.id} className="min-w-24 p-2 text-left">{p.name}</th>)}</tr></thead>
              <tbody>{rows.map((row, index) => <tr key={row.key + ':' + index} className="border-t">
                <th scope="row" className="sticky left-0 min-w-28 bg-white p-2 text-left font-medium">{row.label}{row.unit && ' (' + row.unit + ')'}{row.reason && <span className="block text-[11px] font-normal text-slate-500">{reasons[row.reason]}</span>}</th>
                {data.products.map(p => <td key={p.id} className="p-2">{specificationText(row.values.find(v => v.product_id === p.id)?.value)}</td>)}
              </tr>)}</tbody>
            </table>
          </div>}
        </section>)}
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline"><Link href={'/products/compare?ids=' + ids.join(',')}>Comparação completa</Link></Button>
        </div>
      </>}
    </div>
  );
}
