'use client';

import { useEffect, useState } from 'react';
import { Grid2X2, Heart, List, RotateCw, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { favoritesText } from '@/lib/i18n/favorites-copy';
import { favoritesApi, type FavoritesResponse, type FavoritableType } from '@/lib/api/favorites';
import { FavoritesEmptyState } from './FavoritesEmptyState';
import { FavoritesVisitorState } from './FavoritesVisitorState';
import { FavoritesGrid } from './FavoritesGrid';
import { FAVORITES_CHANGED, type FavoriteChange } from '@/lib/favorites/status';
import { track } from '@/lib/analytics/lazy';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'companies' | 'products';
const PAGE_SIZE = 20;
const filterType: Record<Filter, FavoritableType | undefined> = { all: undefined, companies: 'Company', products: 'Product' };
function initialFilter(): Filter {
  if (typeof window === 'undefined') return 'all';
  const type = new URLSearchParams(window.location.search).get('type');
  return type === 'companies' || type === 'products' ? type : 'all';
}

export function FavoritesClient({ insideDashboard = false }: { insideDashboard?: boolean }) {
  const { user, isAuthenticated, loading } = useAuth();
  const { locale, enabled } = useLocale();
  const t = (s: string) => favoritesText(enabled ? locale : 'pt-BR', s);
  const wrapper = cn('w-full min-w-0', !insideDashboard && 'mx-auto max-w-6xl px-3 py-4 sm:px-6 lg:px-8');
  if (loading) return <div role="status" className={wrapper}>{t('Carregando favoritos')}</div>;
  if (!isAuthenticated || !user?.id) return <div className={wrapper}><FavoritesVisitorState redirectPath={insideDashboard ? '/review-dashboard/favorites' : '/favorites'} /></div>;
  return <div className={wrapper}><FavoritesWorkspace key={user.id} owner={String(user.id)} /></div>;
}

function FavoritesWorkspace({ owner }: { owner: string }) {
  const { locale, enabled } = useLocale();
  const t = (s: string) => favoritesText(enabled ? locale : 'pt-BR', s);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'oldest'>('recent');
  const [layout, setLayout] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<FavoritesResponse | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => { setFilter(initialFilter()); setReady(true); }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { setPage(1); setQuery(search.trim()); }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const onFocus = () => refresh(n => n + 1);
    const onMutation = (event: Event) => {
      if ((event as CustomEvent<FavoriteChange>).detail?.owner === owner) refresh(n => n + 1);
    };
    const onHistory = () => { setFilter(initialFilter()); setPage(1); };
    window.addEventListener('focus', onFocus);
    window.addEventListener(FAVORITES_CHANGED, onMutation);
    window.addEventListener('popstate', onHistory);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(FAVORITES_CHANGED, onMutation);
      window.removeEventListener('popstate', onHistory);
    };
  }, [owner]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoading(true);
    setError(false);
    void favoritesApi.list({ type: filterType[filter], q: query || undefined, sort, page, per_page: PAGE_SIZE })
      .then(response => {
        if (!active) return;
        if (!Array.isArray(response?.data) || !response.meta) throw new Error('invalid favorites response');
        const pages = Math.max(1, response.meta.total_pages ?? Math.ceil(response.meta.total / PAGE_SIZE));
        if (page > pages) { setPage(pages); return; }
        const data = response.data.filter(f => f?.item && ['Company', 'Product'].includes(f.favoritable_type));
        setResult({ ...response, data });
        track('favorites_page_viewed', { total: response.meta.total });
      })
      .catch(() => { if (active) { setError(true); setResult(null); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, filter, query, sort, page, revision]);

  const counts = result?.meta.by_type;
  const total = (counts?.Company ?? 0) + (counts?.Product ?? 0);
  const pages = Math.max(1, result?.meta.total_pages ?? Math.ceil((result?.meta.total ?? 0) / PAGE_SIZE));
  const changeFilter = (next: Filter) => {
    setFilter(next); setPage(1);
    const url = new URL(window.location.href);
    if (next === 'all') url.searchParams.delete('type');
    else url.searchParams.set('type', next);
    window.history.replaceState(window.history.state, '', url);
    track('favorites_filter_changed', { filter: next });
  };
  const removeConfirmed = (id: number) => setResult(current => current ? { ...current, data: current.data.filter(f => f.id !== id) } : null);
  return (
    <section className="min-w-0 space-y-3">
      <header className="flex items-center gap-2">
        <Heart className="h-5 w-5 shrink-0 text-rose-500" aria-hidden="true" />
        <div className="min-w-0"><h1 className="text-xl font-bold text-slate-950">{t('Favoritos')}</h1><p className="text-xs text-slate-500">{t('Salve empresas e produtos para consultar depois.')}</p></div>
      </header>
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" aria-label={t('Buscar nos favoritos')} placeholder={t('Buscar nos favoritos')} maxLength={120} value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-1" role="tablist" aria-label={t('Favoritos')}>
        {(['all','companies','products'] as const).map((value, i) => (
          <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => changeFilter(value)} className={cn('min-h-11 min-w-0 rounded-lg border px-1 text-xs font-semibold', filter === value ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700')}>{t(['Todos','Empresas','Produtos'][i])}{counts ? ' ' + [total, counts.Company ?? 0, counts.Product ?? 0][i] : ''}</button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="mr-auto text-xs text-slate-500">{t('Resultados')}: {loading || !result ? '—' : result.meta.total}</span>
        <select aria-label={t('Ordenar')} value={sort} onChange={e => { setSort(e.target.value === 'oldest' ? 'oldest' : 'recent'); setPage(1); }} className="h-11 min-w-0 max-w-[45%] rounded-lg border bg-white px-1 text-xs">
          <option value="recent">{t('Mais recentes')}</option><option value="oldest">{t('Mais antigos')}</option>
        </select>
        <button type="button" className={cn('grid h-11 w-11 place-items-center rounded-lg border',layout === 'list' && 'bg-blue-50 text-blue-700')} aria-label={t('Lista')} aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List className="h-4 w-4"/></button>
        <button type="button" className={cn('grid h-11 w-11 place-items-center rounded-lg border',layout === 'grid' && 'bg-blue-50 text-blue-700')} aria-label={t('Grade')} aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 className="h-4 w-4"/></button>
      </div>
      {loading ? <div role="status" aria-label={t('Carregando favoritos')} className="grid gap-2">{[1,2,3].map(i => <div key={i} className="h-20 animate-pulse rounded-lg bg-slate-100" />)}</div> :
        error ? <div role="alert" className="rounded-lg border p-4 text-center text-sm"><p>{t('Não foi possível carregar favoritos')}</p><button type="button" className="mx-auto mt-2 flex min-h-11 items-center gap-2 text-blue-700" onClick={() => refresh(n => n+1)}><RotateCw className="h-4 w-4"/>{t('Tentar novamente')}</button></div> :
        result?.data.length ? <FavoritesGrid favorites={result.data} layout={layout} onRemoved={removeConfirmed}/> :
        filter !== 'all' || query ? <div className="rounded-lg border p-4 text-center text-sm">{t('Nenhum resultado')} <button type="button" className="block min-h-11 w-full text-blue-700" onClick={() => { setSearch(''); setQuery(''); changeFilter('all'); }}>{t('Limpar filtros')}</button></div> :
        <FavoritesEmptyState />}
      {!error && pages > 1 && <nav className="flex items-center justify-between gap-2 text-xs" aria-label={t('Página')}><button type="button" disabled={loading || page <= 1} className="min-h-11 rounded-lg border px-2 disabled:opacity-40" onClick={() => setPage(p => p-1)}>{t('Anterior')}</button><span>{t('Página')} {page}/{pages}</span><button type="button" disabled={loading || page >= pages} className="min-h-11 rounded-lg border px-2 disabled:opacity-40" onClick={() => setPage(p => p+1)}>{t('Próxima')}</button></nav>}
    </section>
  );
}
