import { useCallback, useEffect, useState } from 'react';

export function useServiceWorker() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [swReady, setSwReady] = useState(false);
  const [offlineCacheReady, setOfflineCacheReady] = useState(false);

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

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CACHE_COMPLETE') {
        setOfflineCacheReady(event.data.ready === true);
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    navigator.serviceWorker.addEventListener('message', handleMessage);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (cancelled) return;
        setRegistration(reg);
        void reg.update().catch(() => {});

        if (reg.waiting) setWaitingWorker(reg.waiting);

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
          setSwReady(true);
          const entries = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((name) => name.startsWith(window.location.origin));
          readyReg.active.postMessage({ type: 'CACHE_URLS', urls: entries });
        });
      })
      .catch(() => {
        // Offline caching is unavailable in restricted or unsupported browser contexts.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      navigator.serviceWorker.removeEventListener('message', handleMessage);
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
      // Offline update checks fail gracefully; the installed app remains usable.
    }
  }, [registration]);

  return {
    swReady,
    offlineCacheReady,
    updateAvailable: Boolean(waitingWorker),
    applyUpdate,
    checkForUpdate,
  };
}
