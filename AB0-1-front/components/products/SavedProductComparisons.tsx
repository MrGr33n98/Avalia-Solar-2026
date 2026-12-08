'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';

type Saved = { id: number; product_ids: number[]; unavailable_count: number; created_at: string };
const route = '/saved_product_comparisons';
const sharePath = (ids: number[]) => '/products/compare?ids=' + ids.join(',');

export function SavedProductComparisons({ ids, list = false }: { ids: number[]; list?: boolean }) {
  const { t } = useCompareCopy();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const owner = isAuthenticated ? String(user?.id ?? '') : '';
  const identity = owner + ':' + ids.join(',');
  const current = useRef(identity);
  current.current = identity;
  const [items, setItems] = useState<Saved[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    setItems([]);
    if (!list || !owner) return;
    let active = true;
    void fetchApi<{ data: Saved[] }>(route).then(response => {
      if (active) setItems(response.data);
    }).catch(() => { if (active) setMessage('Não foi possível carregar comparações salvas.'); });
    return () => { active = false; };
  }, [list, owner, reload, identity]);
  useEffect(() => { setMessage(''); setBusy(false); }, [identity]);

  const save = async () => {
    if (busy || ids.length < 2 || ids.length > 4) return;
    if (!owner) {
      window.location.assign('/login?redirect=' + encodeURIComponent(sharePath(ids)));
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await fetchApi<Saved>(route, { method: 'POST', body: JSON.stringify({ product_ids: ids }) });
      if (current.current === identity) { setReload(value => value + 1); setMessage('Comparação salva na sua conta.'); }
    } catch {
      if (current.current === identity) setMessage('Não foi possível salvar. Tente novamente.');
    } finally {
      if (current.current === identity) setBusy(false);
    }
  };
  const remove = async (id: number) => {
    if (busy || !owner) return;
    setBusy(true);
    try {
      await fetchApi<void>(route + '/' + id, { method: 'DELETE' });
      if (current.current === identity) setItems(previous => previous.filter(item => item.id !== id));
    } catch {
      if (current.current === identity) setMessage('Não foi possível remover a comparação.');
    } finally {
      if (current.current === identity) setBusy(false);
    }
  };
  return <div className="space-y-2">
    {ids.length >= 2 && ids.length <= 4 && <Button variant="outline" size="sm" disabled={authLoading || busy} onClick={save}>{t("Salvar comparação")}</Button>}
    {message && <p role="status" className="text-xs">{t(message)}</p>}
    {list && owner && <section aria-label={t('Comparações salvas')} className="space-y-2 rounded-lg border p-3">
      <h2 className="text-sm font-semibold">{t("Minhas comparações")}</h2>
      {!items.length && <p className="text-xs text-slate-500">{t("Nenhuma comparação salva nesta página.")}</p>}
      {items.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{t('{count} produtos', { count: item.product_ids.length })}{item.unavailable_count > 0 && ' · ' + t('{count} indisponíveis', { count: item.unavailable_count })}</span>
        <div className="flex gap-1">
          {item.product_ids.length >= 2 && <Button asChild variant="outline" size="sm"><Link href={sharePath(item.product_ids)}>{t("Abrir")}</Link></Button>}
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => remove(item.id)}>{t("Excluir")}</Button>
        </div>
      </div>)}
    </section>}
  </div>;
}
