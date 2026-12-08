'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { favoritesApi, type FavoriteProduct } from '@/lib/api/favorites';
import { productsApiSafe } from '@/lib/api-client';
import type { Product } from '@/lib/api';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import { Button } from '@/components/ui/button';
import { ProductThumbnail, ProductBrandIdentity } from './ProductVisualIdentity';

export function FavoriteComparisonDiscovery({ products, selectedIds, onAdd, onReplace }: {
  products: Product[]; selectedIds: number[]; onAdd?: (product: Product) => void; onReplace?: (id: number, product: Product) => void;
}) {
  const { t } = useCompareCopy();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const owner = isAuthenticated && user?.id ? String(user.id) : '';
  const key = selectedIds.join(',');
  const identity = owner + ':' + key;
  const current = useRef(identity);
  current.current = identity;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [data, setData] = useState<{ identity: string; items: FavoriteProduct[]; totalPages: number } | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setData(null); setError(''); setBusy(false);
    if (!owner) return;
    let active = true;
    setLoading(true);
    void favoritesApi.list({ type: 'Product', per_page: 12, page }).then(response => {
      if (!active) return;
      setData({ identity, items: response.data.filter(entry => entry.favoritable_type === 'Product').map(entry => entry.item as FavoriteProduct).filter(item => !selectedIds.includes(item.id)), totalPages: response.meta.total_pages || 1 });
    }).catch(() => { if (active) setError('Não foi possível carregar favoritos.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Identity includes the account and ordered shortlist.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, page, retry]);
  const choose = async (id: number, replaceId?: number) => {
    if (busy || !owner || selectedIds.includes(id) || (replaceId === undefined && selectedIds.length >= 4)) return;
    setBusy(true); setError('');
    try {
      const product = await productsApiSafe.getById(id);
      if (!mounted.current || current.current !== identity) return;
      if (!product || product.status !== 'active') { setError('Produto não está mais disponível no catálogo.'); return; }
      if (replaceId !== undefined) onReplace?.(replaceId, product);
      else onAdd?.(product);
    } catch { if (mounted.current && current.current === identity) setError('Não foi possível carregar o produto.'); }
    finally { if (mounted.current && current.current === identity) setBusy(false); }
  };
  if (authLoading) return <p role="status" className="text-xs">{t('Carregando alternativas...')}</p>;
  if (!owner) return <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs"><p>{t('Entre para descobrir seus produtos favoritos.')}</p><Link className="inline-flex min-h-[44px] items-center text-blue-700 underline" href={'/login?redirect=' + encodeURIComponent('/products/compare?ids=' + key)}>{t('Entrar')}</Link></div>;
  const items = data?.identity === identity ? data.items : [];
  return <section aria-label={t('Produtos favoritos')} className="space-y-2">
    {loading && <p role="status" className="text-xs">{t('Carregando alternativas...')}</p>}
    {error && <p role="alert" className="text-xs">{t(error)} <button type="button" className="underline" onClick={() => setRetry(value => value + 1)}>{t('Tentar novamente')}</button></p>}
    {!loading && !error && !items.length && <p className="text-xs">{t('Nenhum favorito disponível nesta página.')}</p>}
    {items.map(item => <div className="flex min-w-0 flex-wrap items-center gap-2 border-t py-2" key={item.id}>
      <ProductThumbnail product={item} className="h-[44px] w-[44px]" />
      <div className="min-w-0 flex-1"><ProductBrandIdentity brand={item.brand} /><p className="break-words text-xs font-semibold">{item.name}</p></div>
      {selectedIds.length < 4 && onAdd ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void choose(item.id)}>{t('Adicionar à comparação')}</Button> :
        onReplace ? <select className="min-h-[44px] max-w-full rounded border px-2 text-xs" aria-label={t('Substituir produto') + ': ' + item.name} disabled={busy} value="" onChange={event => { const id = Number(event.target.value); if (selectedIds.includes(id)) void choose(item.id, id); }}><option value="">{t('Substituir produto')}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select> : null}
    </div>)}
    <div className="flex justify-between gap-2"><Button size="sm" variant="outline" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>{t('Anterior')}</Button><Button size="sm" variant="outline" disabled={loading || page >= (data?.totalPages || 1)} onClick={() => setPage(value => value + 1)}>{t('Próximo')}</Button></div>
  </section>;
}
