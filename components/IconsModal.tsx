'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Trash2, Upload, X } from 'lucide-react';
import { getIconProviderAdapter, ICON_PROVIDER_INFO } from '@/lib/iconRegistry';
import { svgMarkupToDataUrl } from '@/lib/svgIcons';
import { deleteCustomIcon, importCustomIcon, listCustomIcons, type CustomIconRecord } from '@/services/customIconService';
import type { IconProviderId } from '@/types/canvas';

interface IconsModalProps {
  open: boolean;
  onClose: () => void;
  onPickIcon: (iconName: string, label: string, provider: IconProviderId, svgMarkup?: string) => void;
}

export default function IconsModal({ open, onClose, onPickIcon }: IconsModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('Tous');
  const [provider, setProvider] = useState<IconProviderId>('lucide');
  const [page, setPage] = useState(0);
  const [customIcons, setCustomIcons] = useState<CustomIconRecord[]>([]);
  const [importError, setImportError] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const pageSize = 48;
  const activeProvider = getIconProviderAdapter(provider);
  const categories = activeProvider?.getCategories() ?? ['Tous'];

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listCustomIcons()
      .then((icons) => { if (active) setCustomIcons(icons); })
      .catch(() => { if (active) setImportError('Impossible de lire la bibliothèque locale.'); });
    return () => { active = false; };
  }, [open]);

  const filtered = activeProvider?.search(query, category) ?? [];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleIcons = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredCustomIcons = customIcons.filter((icon) =>
    !normalizedQuery || icon.label.toLocaleLowerCase().includes(normalizedQuery)
  );

  const handleImportSvg = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      setImportError('Choisis un fichier SVG (.svg).');
      return;
    }
    if (file.size > 512 * 1024) {
      setImportError('Le fichier SVG dépasse la limite de 512 Ko.');
      return;
    }

    setIsImporting(true);
    setImportError('');
    try {
      const label = file.name.replace(/\\.svg$/i, '').replace(/[_-]+/g, ' ').trim();
      const imported = await importCustomIcon(label, await file.text());
      if (!imported) {
        setImportError('Ce SVG est invalide ou contient des éléments non autorisés.');
        return;
      }
      setCustomIcons((current) => [...current, imported].sort((a, b) => a.label.localeCompare(b.label)));
    } catch {
      setImportError('L’importation a échoué. Vérifie le fichier puis réessaie.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDeleteCustomIcon = async (icon: CustomIconRecord) => {
    try {
      await deleteCustomIcon(icon.id);
      setCustomIcons((current) => current.filter((item) => item.id !== icon.id));
    } catch {
      setImportError('Impossible de supprimer cette icône de la bibliothèque.');
    }
  };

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

          {provider === 'lucide' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Mes icônes SVG</p>
                  <p className="text-xs opacity-60">Stockées sur cet appareil, disponibles hors ligne.</p>
                </div>
                <label className={`koboyo-btn inline-flex items-center gap-2 px-3 py-2 text-xs font-medium cursor-pointer ${isImporting ? 'opacity-50 pointer-events-none' : ''}`}>
                  <Upload className="w-4 h-4" />
                  {isImporting ? 'Import…' : 'Importer SVG'}
                  <input
                    type="file"
                    accept=".svg,image/svg+xml"
                    className="sr-only"
                    disabled={isImporting}
                    onChange={(event) => void handleImportSvg(event)}
                  />
                </label>
              </div>

              {importError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">{importError}</p>
              )}

              {filteredCustomIcons.length > 0 ? (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto">
                  {filteredCustomIcons.map((icon) => (
                    <div key={icon.id} className="relative min-w-0">
                      <button
                        type="button"
                        title={`Ajouter ${icon.label} au canvas`}
                        onClick={() => {
                          onPickIcon(icon.id, icon.label, 'lucide', icon.svg);
                          onClose();
                        }}
                        className="koboyo-btn w-full p-2.5 pt-3 flex flex-col items-center gap-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="w-6 h-6">
                          <image href={svgMarkupToDataUrl(icon.svg)} x="0" y="0" width="24" height="24" preserveAspectRatio="xMidYMid meet" />
                        </svg>
                        <span className="text-[11px] truncate w-full text-center opacity-80">{icon.label}</span>
                      </button>
                      <button
                        type="button"
                        title={`Supprimer ${icon.label} de la bibliothèque`}
                        aria-label={`Supprimer ${icon.label}`}
                        onClick={() => void handleDeleteCustomIcon(icon)}
                        className="absolute top-1 right-1 rounded p-1 bg-black/10 hover:bg-red-500 hover:text-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs opacity-50">Aucune icône personnelle importée pour le moment.</p>
              )}
            </div>
          )}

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
