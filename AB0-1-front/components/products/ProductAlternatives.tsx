'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Search, X } from 'lucide-react';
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

export function ProductAlternatives({
  products,
  selectedIds,
  onAdd,
  onReplace,
  replaceTargetId = null,
  onClearReplaceTarget,
}: {
  products: Product[];
  selectedIds: number[];
  onAdd?: (product: Product) => void;
  onReplace?: (id: number, product: Product) => void;
  replaceTargetId?: number | null;
  onClearReplaceTarget?: () => void;
}) {
  const { t } = useCompareCopy();
  const [showFavorites, setShowFavorites] = useState(false);
  const [anchorId, setAnchorId] = useState<number | null>(replaceTargetId);
  const [scope, setScope] = useState<'category' | 'brand'>('category');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (replaceTargetId) {
      setShowFavorites(false);
      setScope('category');
      setPage(1);
      setAnchorId(replaceTargetId);
    }
  }, [replaceTargetId]);

  const anchor = products.find(product => product.id === anchorId);
  const replaceTarget = replaceTargetId ? products.find(product => product.id === replaceTargetId) : null;
  const category = anchor ? categoryOf(anchor) : undefined;
  const brandId = scope === 'brand' ? anchor?.brand_id ?? anchor?.brand?.id : undefined;
  const key = selectedIds.join(',');
  useEffect(() => {
    setResults([]);
    setError(false);
    setLoading(false);
    setTotalPages(1);
    if (showFavorites) return;
    if ((!category || !anchorId) && !brandId && !submittedQuery) return;
    if (scope === 'brand' && !brandId) return;
    let current = true;
    const controller = new AbortController();
    setLoading(true);
    void productsApiSafe
      .getAllPaginated({
        category_id: scope === 'category' ? category : undefined,
        brand_id: brandId,
        include_specs: true,
        q: submittedQuery || undefined,
        page,
        per_page: 12,
        signal: controller.signal,
      })
      .then(response => {
        if (current) {
          const eligible = response.data.filter(
            product => !selectedIds.includes(product.id) && (!product.status || product.status === 'active')
          );
          setResults(anchor ? orderDiscovery(anchor, eligible) : eligible);
          setTotalPages(Math.max(1, response.meta.total_pages || 1));
        }
      })
      .catch(() => {
        if (current) setError(true);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
      controller.abort();
    };
    // The selected product IDs and category identify this discovery request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, brandId, scope, anchorId, key, submittedQuery, showFavorites, page, retry]);

  return (
    <section
      id="comparison-alternatives"
      className="space-y-3 rounded-xl bg-slate-50/70 p-3 sm:p-4"
      aria-label={t('Explorar alternativas')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-semibold leading-[20px] text-slate-900">
          {t('Explorar alternativas')}
        </h3>
        <div
          className="inline-flex rounded-lg bg-slate-200/70 p-0.5"
          role="group"
          aria-label={t('Origem das alternativas')}
        >
          <button
            type="button"
            aria-pressed={!showFavorites}
            onClick={() => setShowFavorites(false)}
            className={
              'min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors ' +
              (!showFavorites ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900')
            }
          >
            {t('Catálogo')}
          </button>
          <button
            type="button"
            aria-pressed={showFavorites}
            onClick={() => setShowFavorites(true)}
            className={
              'min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors ' +
              (showFavorites ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900')
            }
          >
            {t('Produtos favoritos')}
          </button>
        </div>
      </div>

      {replaceTarget && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1.5 text-xs text-blue-900">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t('Substituindo')}: <strong>{replaceTarget.name}</strong>
            </span>
          </span>
          {onClearReplaceTarget && (
            <button
              type="button"
              onClick={onClearReplaceTarget}
              aria-label={t('Cancelar substituição')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-blue-700 hover:bg-blue-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {showFavorites ? (
        <FavoriteComparisonDiscovery
          products={products}
          selectedIds={selectedIds}
          onAdd={onAdd}
          onReplace={onReplace}
        />
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-slate-600">
              <span>{t('Baseado em')}</span>
              <select
                className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                value={anchorId ?? ''}
                onChange={event => {
                  setPage(1);
                  setScope('category');
                  setAnchorId(event.target.value ? Number(event.target.value) : null);
                }}
              >
                <option value="">{t('Selecione um equipamento')}</option>
                {products
                  .filter(product => categoryOf(product) || product.brand_id || product.brand?.id)
                  .map(product => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
              </select>
            </label>

            <form
              className="flex flex-col gap-1"
              onSubmit={event => {
                event.preventDefault();
                setPage(1);
                setSubmittedQuery(query.trim().slice(0, 120));
                setRetry(value => value + 1);
              }}
            >
              <span className="text-xs font-medium text-slate-600">{t('Busca rápida')}</span>
              <div className="flex gap-1.5">
                <div className="relative flex min-w-0 flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder={t('Buscar fabricante ou modelo')}
                    aria-label={t('Buscar fabricante ou modelo')}
                    className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2 text-[16px] text-slate-900 placeholder:text-slate-400 sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  {t('Buscar')}
                </button>
              </div>
            </form>
          </div>

          {anchor && (anchor.brand_id || anchor.brand?.id) && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Escopo das alternativas')}>
              <button
                type="button"
                aria-pressed={scope === 'category'}
                onClick={() => {
                  setPage(1);
                  setScope('category');
                }}
                className={
                  'min-h-[36px] rounded-full px-3 text-xs font-medium transition-colors ' +
                  (scope === 'category'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100')
                }
              >
                {t('Mesma categoria')}
              </button>
              <button
                type="button"
                aria-pressed={scope === 'brand'}
                onClick={() => {
                  setPage(1);
                  setScope('brand');
                }}
                className={
                  'min-h-[36px] rounded-full px-3 text-xs font-medium transition-colors ' +
                  (scope === 'brand'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100')
                }
              >
                {t('Mesma marca')}
              </button>
            </div>
          )}

          {anchorId && (
            <p className="text-[11px] leading-4 text-slate-500">
              {t(
                scope === 'brand'
                  ? 'Outros produtos da mesma marca. A compatibilidade não foi confirmada.'
                  : 'Outros produtos da mesma categoria. Não representa equivalência técnica, estoque ou compatibilidade.'
              )}
            </p>
          )}
          {loading && (
            <p role="status" className="text-xs text-slate-600">
              {t('Carregando alternativas...')}
            </p>
          )}
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-rose-700">
              {t('Não foi possível carregar alternativas.')}
              <Button size="sm" variant="outline" onClick={() => setRetry(value => value + 1)}>
                {t('Tentar novamente')}
              </Button>
            </div>
          )}
          {(anchorId || submittedQuery) && !loading && !error && results.length === 0 && (
            <p className="text-xs text-slate-500">{t('Nenhum outro produto retornado nesta consulta.')}</p>
          )}

          {results.length > 0 && (
            <div className="divide-y divide-slate-200/70 rounded-xl bg-white px-2.5">
              {results.map(product => (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  key={product.id}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <ProductThumbnail product={product} className="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <ProductBrandIdentity brand={product.brand} fallbackName={product.company?.name} />
                      <p className="line-clamp-2 break-words text-[13px] font-semibold leading-[18px] text-slate-900">
                        {product.name}
                      </p>
                      {anchor && technicalProximity(anchor, product) !== null && (
                        <p className="text-[11px] text-slate-500">{t('Atributos declarados em comum')}</p>
                      )}
                    </div>
                  </div>
                  {replaceTarget && onReplace ? (
                    <button
                      type="button"
                      onClick={() => {
                        onReplace(replaceTarget.id, product);
                        onClearReplaceTarget?.();
                      }}
                      className="min-h-[44px] shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      {t('Substituir')}
                    </button>
                  ) : onAdd && selectedIds.length < 4 ? (
                    <button
                      type="button"
                      onClick={() => onAdd(product)}
                      className="min-h-[44px] shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      {t('Adicionar à comparação')}
                    </button>
                  ) : onReplace ? (
                    <label className="text-xs">
                      <span className="sr-only">{t('Substituir produto')}</span>
                      <select
                        aria-label={t('Substituir produto') + ': ' + product.name}
                        value=""
                        className="min-h-[44px] max-w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        onChange={event => {
                          if (event.target.value) onReplace(Number(event.target.value), product);
                        }}
                      >
                        <option value="">{t('Substituir produto')}</option>
                        {products.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : product.slug ? (
                    <Link
                      className="text-xs font-medium text-blue-700 underline"
                      href={'/products/' + encodeURIComponent(product.slug)}
                    >
                      {t('Ver produto')}
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          {!loading && !error && (page > 1 || totalPages > 1) && (
            <nav className="flex items-center justify-between gap-2" aria-label={t('Explorar alternativas')}>
              <button
                type="button"
                className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage(value => value - 1)}
              >
                {t('Anterior')}
              </button>
              <span className="text-xs tabular-nums text-slate-600" aria-live="polite">
                {page}/{totalPages}
              </span>
              <button
                type="button"
                className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage(value => value + 1)}
              >
                {t('Próximo')}
              </button>
            </nav>
          )}
          {category && (
            <Link
              className="inline-flex min-h-[36px] items-center text-xs font-medium text-blue-700 underline"
              href={'/products?category_id=' + category}
            >
              {t('Explorar categoria completa')}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
