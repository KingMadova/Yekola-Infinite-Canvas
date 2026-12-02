'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { getIconProviderAdapter, ICON_PROVIDER_INFO } from '@/lib/iconRegistry';
import type { IconProviderId } from '@/types/canvas';

interface IconsModalProps {
  open: boolean;
  onClose: () => void;
  onPickIcon: (iconName: string, label: string, provider: IconProviderId) => void;
}

export default function IconsModal({ open, onClose, onPickIcon }: IconsModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Tous');
  const [provider, setProvider] = useState<IconProviderId>('lucide');
  const [page, setPage] = useState(0);
  const pageSize = 48;
  const activeProvider = getIconProviderAdapter(provider);
  const categories = activeProvider?.getCategories() ?? ['Tous'];

  // The catalog is small enough to filter directly; this also avoids stale
  // memo dependencies when a provider adapter is registered or replaced.
  const filtered = activeProvider?.search(query, category) ?? [];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleIcons = filtered.slice(page * pageSize, (page + 1) * pageSize);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bibliothèque d'icônes"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="koboyo-toolbar w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/10 dark:border-white/10">
          <h2 className="text-base font-semibold">Bibliothèque d&apos;icônes</h2>
          <button
            type="button"
            aria-label="Fermer la bibliothèque d'icônes"
            onClick={onClose}
            className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 flex items-center gap-2 border-b border-black/10 dark:border-white/10">
          {ICON_PROVIDER_INFO.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={!item.enabled}
              title={item.description}
              aria-pressed={provider === item.id}
              onClick={() => {
                setProvider(item.id);
                setCategory('Tous');
                setPage(0);
              }}
              className={`koboyo-btn px-3 py-1.5 text-xs font-medium transition-colors ${
                provider === item.id
                  ? 'bg-[#4DA1FF] text-white'
                  : item.enabled
                    ? 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                    : 'opacity-45 cursor-not-allowed'
              }`}
            >
              {item.label}{!item.enabled ? ' · verrouillé' : ''}
            </button>
          ))}
        </div>
        <div className="p-4 space-y-3 border-b border-black/10 dark:border-white/10">
          <p className="text-xs opacity-60">
            Koboyo est verrouillé jusqu’à obtention d’une autorisation écrite pour Yekola.
          </p>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-black/10 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.03]">
            <Search className="w-4 h-4 opacity-50" />
            <input
              type="text"
              autoFocus
              placeholder="Rechercher une icône (serveur, cloud, utilisateur…)"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }}
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => { setCategory(cat); setPage(0); }}
                className={`koboyo-btn px-3 py-1 text-xs font-medium transition-colors ${
                  category === cat
                    ? 'bg-[#4DA1FF] text-white'
                    : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-4 sm:grid-cols-6 gap-2">
          {visibleIcons.map((item) => {
            const Icon = item.Component;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  onPickIcon(item.name, item.label, provider);
                  onClose();
                }}
                className="koboyo-btn p-2.5 flex flex-col items-center gap-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                <Icon className="w-6 h-6" />
                <span className="text-[11px] truncate w-full text-center opacity-80">
                  {item.label}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm opacity-60">
              Aucune icône trouvée pour &laquo; {query} &raquo;.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-black/10 dark:border-white/10">
          <span className="text-xs opacity-65" aria-live="polite">
            {filtered.length} icône{filtered.length > 1 ? 's' : ''} · Page {page + 1}/{pageCount}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" className="koboyo-btn p-2 disabled:opacity-35" aria-label="Page précédente" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" className="koboyo-btn p-2 disabled:opacity-35" aria-label="Page suivante" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
