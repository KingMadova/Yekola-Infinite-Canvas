import { useCallback, useEffect, useState } from 'react';

export function useServiceWorker() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;
    let refreshing = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const handleControllerChange = () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (cancelled) return;
        setRegistration(reg);
        setSwReady(true);
        void reg.update().catch(() => {});

        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
            }
          });
        });

        navigator.serviceWorker.ready.then((readyReg) => {
          if (cancelled || !readyReg.active) return;
          const entries = performance
            .getEntriesByType('resource')
            .map((e) => e.name)
            .filter((name) => name.startsWith(window.location.origin));
          if (entries.length > 0) {
            readyReg.active.postMessage({ type: 'CACHE_URLS', urls: entries });
          }
        });
      })
      .catch(() => {
        // Ignore registration errors in restricted contexts
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }, [waitingWorker]);

  const checkForUpdate = useCallback(async () => {
    try {
      await registration?.update();
    } catch {
      // Offline update check fails gracefully
    }
  }, [registration]);

  return {
    swReady,
    updateAvailable: Boolean(waitingWorker),
    applyUpdate,
    checkForUpdate,
  };
}
