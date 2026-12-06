'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSearchCopy } from '@/components/i18n/useSearchCopy';
import { toast } from 'sonner';
import { favoritesApi } from '@/lib/api/favorites';
import { FAVORITES_CHANGED, notifyFavoriteChange, readFavoriteStatus, type FavoriteChange } from '@/lib/favorites/status';

// Compatibility adapter for the company profile. No localStorage favorites or
// cross-account migration: the authenticated API owns the personal collection.
export function useFavorites(companyId?: number) {
  const { isAuthenticated, user } = useAuth();
  const t = useSearchCopy();
  const owner = isAuthenticated && user?.id ? String(user.id) : '';
  const key = JSON.stringify([owner, companyId]);
  const currentKey = useRef(key);
  currentKey.current = key;
  const [state, setState] = useState({ key: '', saved: false, busy: false });
  const lock = useRef('');
  const favorites = state.key === key && state.saved && companyId ? [companyId] : [];
  const loading = Boolean(owner && companyId) && (state.key !== key || state.busy);
  useEffect(() => {
    if (!owner || !companyId) return;
    let active = true;
    const load = () => {
      if (lock.current === key) return;
      setState(s => ({ key, saved: s.key === key && s.saved, busy: true }));
      void readFavoriteStatus(owner, 'Company', companyId)
        .then(saved => { if (active && lock.current !== key) setState({ key, saved, busy: false }); })
        .catch(() => { if (active) setState(s => ({ key, saved: s.key === key && s.saved, busy: false })); });
    };
    const change = (event: Event) => {
      const value = (event as CustomEvent<FavoriteChange>).detail;
      if (value?.owner === owner && value.type === 'Company' && value.id === companyId) setState({ key, saved: value.favorited, busy: false });
    };
    load();
    window.addEventListener('focus', load);
    window.addEventListener(FAVORITES_CHANGED, change);
    return () => { active = false; window.removeEventListener('focus', load); window.removeEventListener(FAVORITES_CHANGED, change); };
  }, [owner, companyId, key]);
  const isFavorite = useCallback((id: number) => Boolean(owner && id === companyId && state.key === key && state.saved), [owner, companyId, key, state]);
  const toggleFavorite = async (id: number) => {
    if (!owner) { window.location.assign('/login?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)); return; }
    if (id !== companyId || loading || lock.current === key) return;
    lock.current = key;
    const next = !isFavorite(id);
    setState({ key, saved: next, busy: true });
    try {
      if (next) await favoritesApi.create('Company', id);
      else await favoritesApi.removeByItem('Company', id);
      if (currentKey.current !== key) return;
      notifyFavoriteChange({ owner, type: 'Company', id, favorited: next });
      toast.success(t(next ? 'Adicionado aos favoritos' : 'Removido dos favoritos'));
      setState({ key, saved: next, busy: false });
    } catch {
      if (currentKey.current === key) { setState({ key, saved: !next, busy: false }); toast.error(t('Não foi possível atualizar favoritos')); }
    } finally { if (lock.current === key) lock.current = ''; }
  };
  return { favorites, isFavorite, toggleFavorite, loading };
}
