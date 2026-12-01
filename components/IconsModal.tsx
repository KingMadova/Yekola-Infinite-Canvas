'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';
import { ICON_CATALOG } from '@/lib/iconRegistry';

interface IconsModalProps {
  open: boolean;
  onClose: () => void;
  onPickIcon: (iconName: string, label: string) => void;
}

const PAGE_SIZE = 240;

export default function IconsModal({ open, onClose, onPickIcon }: IconsModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Tous');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const categories = ['Tous', 'Infra', 'Dev', 'Produit', 'Statut', 'Divers'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ICON_CATALOG.filter((item) => {
      const catOk = category === 'Tous' || item.category === category;
      const qOk = !q || item.label.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, query]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [category, query]);

  if (!open) return null;

  const visibleIcons = filtered.slice(0, visibleCount);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bibliothèque d'icônes"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="koboyo-toolbar w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="text-base font-semibold">Bibliothèque d&apos;icônes</h2>
            <p className="text-xs opacity-60 mt-0.5">
              Collection complète Lucide · {ICON_CATALOG.length.toLocaleString('fr-FR')} icônes
            </p>
          </div>
          <button
            type="button"
            aria-label="Fermer la bibliothèque d'icônes"
            onClick={onClose}
            className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-black/10 dark:border-white/10">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-black/10 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.03]">
            <Search className="w-4 h-4 opacity-50 shrink-0" />
            <input
              type="text"
              autoFocus
              placeholder="Rechercher par nom (serveur, cloud, utilisateur…)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-sm outline-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="text-xs opacity-60 hover:opacity-100">
                Effacer
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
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
          <div className="flex items-center justify-between text-xs opacity-60">
            <span>{filtered.length.toLocaleString('fr-FR')} résultat(s)</span>
            <span>SVG · vectoriel · recolorable</span>
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
          {visibleIcons.map((item) => {
            const Icon = item.Component;
            return (
              <button
                key={item.name}
                type="button"
                title={item.name}
                onClick={() => {
                  onPickIcon(item.name, item.label);
                  onClose();
                }}
                className="koboyo-btn min-w-0 p-2.5 flex flex-col items-center gap-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                <Icon className="w-6 h-6 shrink-0" />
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

        {visibleCount < filtered.length && (
          <div className="p-3 border-t border-black/10 dark:border-white/10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((count) => Math.min(count + PAGE_SIZE, filtered.length))}
              className="koboyo-btn px-4 py-2 text-sm inline-flex items-center gap-2 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              Afficher plus ({(filtered.length - visibleCount).toLocaleString('fr-FR')} restantes)
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
