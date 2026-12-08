'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/api';
import { productsApiSafe } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { orderDiscovery, technicalProximity } from '@/lib/products/decision-specs';
import { FavoriteComparisonDiscovery } from './FavoriteComparisonDiscovery';
import { ProductThumbnail, ProductBrandIdentity } from './ProductVisualIdentity';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

function categoryOf(product: Product): number | undefined {
  const panel = product.categories?.find(category => category.seo_url === 'paineis-solares');
  const id = panel?.id ?? product.category_id ?? product.category?.id ?? product.categories?.[0]?.id;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function ProductAlternatives({ products, selectedIds, onAdd, onReplace }: {
  products: Product[];
  selectedIds: number[];
  onAdd?: (product: Product) => void;
  onReplace?: (id: number, product: Product) => void;
}) {
  const { t } = useCompareCopy();
  const [showFavorites, setShowFavorites] = useState(false);
  const [anchorId, setAnchorId] = useState<number | null>(null);
  const [scope, setScope] = useState<'category' | 'brand'>('category');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const anchor = products.find(product => product.id === anchorId);
  const category = anchor ? categoryOf(anchor) : undefined;
  const brandId = scope === 'brand' ? anchor?.brand_id ?? anchor?.brand?.id : undefined;
  const key = selectedIds.join(',');
  useEffect(() => {
    setResults([]);
    setError(false);
    setLoading(false);
    if (showFavorites) return;
    if ((!category || !anchorId) && !brandId && !submittedQuery) return;
    if (scope === 'brand' && !brandId) return;
    let current = true;
    const controller = new AbortController();
    setLoading(true);
    void productsApiSafe.getAllPaginated({ category_id: scope === 'category' ? category : undefined, brand_id: brandId, include_specs: true, q: submittedQuery || undefined, per_page: 12, signal: controller.signal })
      .then(response => { if (current) { const eligible = response.data.filter(product => !selectedIds.includes(product.id) && (!product.status || product.status === 'active')); setResults(anchor ? orderDiscovery(anchor, eligible) : eligible); } })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; controller.abort(); };
    // The selected product IDs and category identify this discovery request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, brandId, scope, anchorId, key, submittedQuery, showFavorites]);

  return <section className="space-y-2 rounded-lg border border-slate-200 p-3">
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("Origem das alternativas")}><Button size="sm" variant={!showFavorites ? "default" : "outline"} aria-pressed={!showFavorites} onClick={() => setShowFavorites(false)}>{t("Catálogo")}</Button><Button size="sm" variant={showFavorites ? "default" : "outline"} aria-pressed={showFavorites} onClick={() => setShowFavorites(true)}>{t("Produtos favoritos")}</Button></div>
    {showFavorites ? <FavoriteComparisonDiscovery products={products} selectedIds={selectedIds} onAdd={onAdd} onReplace={onReplace} /> : <>
    <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      {t('Explorar alternativas')}
      <select className="min-h-11 min-w-0 max-w-full rounded border bg-white px-2 text-sm" value={anchorId ?? ''} onChange={event => { setScope('category'); setAnchorId(event.target.value ? Number(event.target.value) : null); }}>
        <option value="">{t("Selecione um equipamento")}</option>
        {products.filter(product => categoryOf(product) || product.brand_id || product.brand?.id).map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
    </label>
    {anchor && (anchor.brand_id || anchor.brand?.id) && <div className="flex flex-wrap gap-2" role="group" aria-label={t('Origem das alternativas')}><Button size="sm" variant={scope === 'category' ? 'default' : 'outline'} aria-pressed={scope === 'category'} onClick={() => setScope('category')}>{t('Mesma categoria')}</Button><Button size="sm" variant={scope === 'brand' ? 'default' : 'outline'} aria-pressed={scope === 'brand'} onClick={() => setScope('brand')}>{t('Mesma marca')}</Button></div>}
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); setSubmittedQuery(query.trim().slice(0, 120)); }}><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Buscar fabricante ou modelo')} aria-label={t('Buscar fabricante ou modelo')} className="min-h-11 min-w-0 flex-1 rounded-lg border px-2 text-base" /><Button type="submit" variant="outline" size="sm">{t('Buscar')}</Button></form>
    {anchorId && <p className="text-xs text-slate-500">{t(scope === 'brand' ? 'Outros produtos da mesma marca. A compatibilidade não foi confirmada.' : 'Outros produtos da mesma categoria. Não representa equivalência técnica, estoque ou compatibilidade.')}</p>}
    {loading && <p role="status" className="text-xs">{t("Carregando alternativas...")}</p>}
    {error && <p role="alert" className="text-xs">{t("Não foi possível carregar alternativas.")}</p>}
    {(anchorId || submittedQuery) && !loading && !error && results.length === 0 && <p className="text-xs">{t("Nenhum outro produto retornado nesta consulta.")}</p>}
    {results.map(product => <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs" key={product.id}>
      <ProductThumbnail product={product} className="h-12 w-12" /><div className="min-w-0 flex-1"><ProductBrandIdentity brand={product.brand} /><p className="break-words text-sm font-medium">{product.name}</p>{anchor && technicalProximity(anchor, product) !== null && <p className="text-[11px] text-slate-500">{t('Atributos declarados em comum')}</p>}</div>
      {onAdd && selectedIds.length < 4 ? <Button size="sm" variant="outline" onClick={() => onAdd(product)}>{t("Adicionar à comparação")}</Button> :
        onReplace ? <label className="text-xs"><span className="sr-only">{t('Substituir produto')}</span><select aria-label={t('Substituir produto') + ': ' + product.name} value="" className="min-h-11 max-w-full rounded-lg border px-2 text-sm" onChange={event => { if (event.target.value) onReplace(Number(event.target.value), product); }}><option value="">{t('Substituir produto')}</option>{products.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : product.slug ? <Link className="text-blue-700 underline" href={'/products/' + encodeURIComponent(product.slug)}>{t("Ver produto")}</Link> : null}
    </div>)}
    {category && <Link className="text-xs text-blue-700 underline" href={'/products?category_id=' + category}>{t("Explorar categoria completa")}</Link>}
    </>}
  </section>;
}
