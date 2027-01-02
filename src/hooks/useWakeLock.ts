import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/**
 * Mantém a tela do Telão/TV, projetor ou celular sempre acesa enquanto ativo
 * (Screen Wake Lock API nativa — 100% gratuita, sem bibliotecas extras).
 */
export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        if (document.visibilityState === 'visible' && !cancelled) {
          sentinel = await nav.wakeLock!.request('screen');
        }
      } catch {
        // Navegador ou bateria fraca recusou Wake Lock — falha silenciosa
      }
    };

    void requestLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [enabled]);
}
