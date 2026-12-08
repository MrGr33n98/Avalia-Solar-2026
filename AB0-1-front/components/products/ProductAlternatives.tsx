'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/api';
import { productsApiSafe } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

function categoryOf(product: Product): number | undefined {
  const panel = product.categories?.find(category => category.seo_url === 'paineis-solares');
  const id = panel?.id ?? product.category_id ?? product.category?.id;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function ProductAlternatives({ products, selectedIds, onAdd }: {
  products: Product[];
  selectedIds: number[];
  onAdd?: (product: Product) => void;
}) {
  const { t } = useCompareCopy();
  const [anchorId, setAnchorId] = useState<number | null>(null);
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const categoryId = products.find(product => product.id === anchorId);
  const category = categoryId ? categoryOf(categoryId) : undefined;
  const key = selectedIds.join(',');
  useEffect(() => {
    setResults([]);
    setError(false);
    setLoading(false);
    if (!category || !anchorId) return;
    let current = true;
    const controller = new AbortController();
    setLoading(true);
    void productsApiSafe.getAllPaginated({ category_id: category, per_page: 12, signal: controller.signal })
      .then(response => { if (current) setResults(response.data.filter(product => !selectedIds.includes(product.id))); })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; controller.abort(); };
    // The selected product IDs and category identify this discovery request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, anchorId, key]);

  return <section className="space-y-2 rounded-lg border border-slate-200 p-3">
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      {t('Explorar alternativas')}
      <select className="min-h-11 min-w-0 max-w-full rounded border bg-white px-2 text-sm" value={anchorId ?? ''} onChange={event => setAnchorId(event.target.value ? Number(event.target.value) : null)}>
        <option value="">{t("Selecione um equipamento")}</option>
        {products.filter(product => categoryOf(product)).map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
    </label>
    {anchorId && <p className="text-xs text-slate-500">{t("Outros produtos da mesma categoria. Não representa equivalência técnica, estoque ou compatibilidade.")}</p>}
    {loading && <p role="status" className="text-xs">{t("Carregando alternativas...")}</p>}
    {error && <p role="alert" className="text-xs">{t("Não foi possível carregar alternativas.")}</p>}
    {anchorId && !loading && !error && results.length === 0 && <p className="text-xs">{t("Nenhum outro produto retornado nesta consulta.")}</p>}
    {results.map(product => <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs" key={product.id}>
      <span>{product.name}</span>
      {onAdd && selectedIds.length < 4 ? <Button size="sm" variant="outline" onClick={() => onAdd(product)}>{t("Adicionar à comparação")}</Button> :
        product.slug ? <Link className="text-blue-700 underline" href={'/products/' + encodeURIComponent(product.slug)}>{t("Ver produto")}</Link> : null}
    </div>)}
    {category && <Link className="text-xs text-blue-700 underline" href={'/products?category_id=' + category}>{t("Explorar categoria completa")}</Link>}
  </section>;
}
