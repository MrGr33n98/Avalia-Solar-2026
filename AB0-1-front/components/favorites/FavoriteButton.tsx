'use client';

import { useSearchCopy } from '@/components/i18n/useSearchCopy';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { favoritesApi, type FavoritableType } from '@/lib/api/favorites';
import { track } from '@/lib/analytics/lazy';
import { cn } from '@/lib/utils';
import { useEffect, useRef, useState } from 'react';
import { FAVORITES_CHANGED, notifyFavoriteChange, readFavoriteStatus, type FavoriteChange } from '@/lib/favorites/status';

export function FavoriteButton({
  favoritableType,
  favoritableId,
  initialFavorited = false,
  loadStatusOnMount = true,
  source = 'unknown',
  className,
  onChange,
}: {
  favoritableType: FavoritableType;
  favoritableId: number;
  initialFavorited?: boolean;
  loadStatusOnMount?: boolean;
  source?: string;
  className?: string;
  onChange?: (favorited: boolean) => void;
}) {
  const t = useSearchCopy();
  const { isAuthenticated, user } = useAuth();
  const owner = isAuthenticated ? String(user?.id ?? 'authenticated') : '';
  const identity = JSON.stringify([owner, favoritableType, favoritableId]);
  const latestIdentity = useRef(identity);
  latestIdentity.current = identity;
  const mutation = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  useEffect(() => {
    mutation.current = false;
    setLoading(false);
    setFavorited(owner ? initialFavorited : false);
    setCheckingStatus(false);
    if (!owner || !loadStatusOnMount) return;
    let current = true;
    const refresh = () => {
      if (mutation.current) return;
      setCheckingStatus(true);
      void readFavoriteStatus(owner, favoritableType, favoritableId)
        .then(value => { if (current && !mutation.current) setFavorited(value); })
        .catch(() => undefined)
        .finally(() => { if (current) setCheckingStatus(false); });
    };
    const onChangeEvent = (event: Event) => {
      const change = (event as CustomEvent<FavoriteChange>).detail;
      if (change?.owner === owner && change.type === favoritableType && change.id === favoritableId && !mutation.current) {
        setFavorited(change.favorited);
      }
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener(FAVORITES_CHANGED, onChangeEvent);
    return () => {
      current = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener(FAVORITES_CHANGED, onChangeEvent);
    };
  }, [owner, favoritableId, favoritableType, initialFavorited, loadStatusOnMount]);

  const toggle = async () => {
    if (loading || checkingStatus || mutation.current) return;
    if (!isAuthenticated) {
      const redirect = `${window.location.pathname}${window.location.search}`;
      window.location.assign(`/login?redirect=${encodeURIComponent(redirect)}`);
      return;
    }

    const next = !favorited;
    setFavorited(next);
    mutation.current = true;
    setLoading(true);
    const isCurrent = () => mounted.current && latestIdentity.current === identity;
    try {
      if (next) {
        await favoritesApi.create(favoritableType, favoritableId);
        track('favorite_added', { favoritable_type: favoritableType, favoritable_id: favoritableId, source });
        if (isCurrent()) toast.success(t('Adicionado aos favoritos'));
      } else {
        await favoritesApi.removeByItem(favoritableType, favoritableId);
        track('favorite_removed', { favoritable_type: favoritableType, favoritable_id: favoritableId, source });
        if (isCurrent()) toast.success(t('Removido dos favoritos'));
      }
      if (isCurrent()) {
        notifyFavoriteChange({ owner, type: favoritableType, id: favoritableId, favorited: next });
        onChange?.(next);
      }
    } catch {
      if (isCurrent()) {
        setFavorited(!next);
        toast.error(t('Não foi possível atualizar favoritos'));
      }
    } finally {
      if (isCurrent()) { mutation.current = false; setLoading(false); }
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading || checkingStatus}
      aria-label={t(favorited ? 'Remover dos favoritos' : 'Adicionar aos favoritos')}
      aria-pressed={favorited}
      className={cn(
        'flex h-[44px] w-[44px] items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-wait disabled:opacity-60',
        favorited ? 'text-rose-500 hover:bg-rose-50' : 'text-slate-400 hover:bg-rose-50 hover:text-rose-500',
        className
      )}
    >
      <Heart className={cn('h-5 w-5', favorited && 'fill-current')} aria-hidden="true" />
    </button>
  );
}
