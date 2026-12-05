'use client';

import { useEffect, useState, useCallback, useRef } from 'react';

type ConnectionState = 'online' | 'offline' | 'reconnecting';

export function useRealtimeConnection(onReconnect?: () => void) {
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline'
  );
  
  const [isFocused, setIsFocused] = useState(
    typeof document !== 'undefined' ? document.hasFocus() : true
  );

  const callbackRef = useRef(onReconnect);
  callbackRef.current = onReconnect;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleOnline = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setConnectionState('reconnecting');
    // Allow a small delay for WebSockets/Network to actually establish
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (!navigator.onLine) return;
      setConnectionState('online');
      callbackRef.current?.();
    }, 1500);
  }, []);

  const handleOffline = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setConnectionState('offline');
  }, []);

  const handleVisibilityChange = useCallback(() => {
    if (document.visibilityState === 'visible') {
      setIsFocused(true);
      // If we come back and we're online, trigger a reconnect/sync just in case
      // the device was asleep and lost websocket ping/pong
      if (navigator.onLine) {
        handleOnline();
      }
    } else {
      setIsFocused(false);
    }
  }, [handleOnline]);

  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
    };
  }, [handleOnline, handleOffline, handleVisibilityChange, handleFocus, handleBlur]);

  return {
    connectionState,
    isOnline: connectionState === 'online',
    isOffline: connectionState === 'offline',
    isReconnecting: connectionState === 'reconnecting',
    isFocused,
  };
}
