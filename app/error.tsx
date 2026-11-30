'use client';

import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Yekola runtime error:', error);
  }, [error]);

  const handleHardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  return (
    <main className="w-screen h-screen flex items-center justify-center bg-white dark:bg-[#1C1C1F] text-[#1F2937] dark:text-[#E6E6E6] p-6">
      <div className="max-w-md w-full rounded-2xl border border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#26262A] p-6 shadow-lg space-y-4 text-center">
        <h1 className="text-lg font-semibold">Impossible d&apos;afficher le tableau</h1>
        <p className="text-sm opacity-75">
          Une erreur d&apos;exécution ou de cache local a empêché le chargement de Yekola.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#1F2937] text-white dark:bg-[#E6E6E6] dark:text-[#1C1C1F] hover:opacity-90"
          >
            Réessayer
          </button>
          <button
            type="button"
            onClick={() => void handleHardReload()}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5"
          >
            Vider le cache et recharger
          </button>
        </div>
      </div>
    </main>
  );
}
