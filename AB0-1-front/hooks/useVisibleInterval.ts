import { useEffect, useRef } from 'react';

/**
 * setInterval que pausa com a aba escondida e roda uma vez ao voltar.
 * Evita dezenas de chamadas por minuto de abas do CRM esquecidas abertas.
 * `delayMs = null` desliga o intervalo.
 */
export function useVisibleInterval(callback: () => void, delayMs: number | null) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delayMs == null || typeof document === 'undefined') return undefined;

    let intervalId: number | undefined;
    const start = () => {
      if (intervalId === undefined) {
        intervalId = window.setInterval(() => savedCallback.current(), delayMs);
      }
    };
    const stop = () => {
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
        intervalId = undefined;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stop();
      } else {
        savedCallback.current();
        start();
      }
    };

    if (document.visibilityState !== 'hidden') start();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [delayMs]);
}
