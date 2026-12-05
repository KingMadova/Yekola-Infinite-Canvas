'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Trash2, Upload, X, ImagePlus, Smile, Shapes } from 'lucide-react';
import { getIconProviderAdapter, ICON_PROVIDER_INFO, loadIconProvider } from '@/lib/iconRegistry';
import { renderToStaticMarkup } from 'react-dom/server';
import { EMOJI_CATALOG, EMOJI_CATEGORIES } from '@/lib/emojiCatalog';
import { svgMarkupToDataUrl } from '@/lib/svgIcons';
import { deleteCustomIcon, importCustomIcon, listCustomIcons, type CustomIconRecord } from '@/services/customIconService';
import type { IconProviderId } from '@/types/canvas';

interface IconsModalProps {
  open: boolean;
  onClose: () => void;
  onPickIcon: (iconName: string, label: string, provider: IconProviderId, svgMarkup?: string) => void;
  onPickEmoji: (emoji: string, label: string) => void;
}

type LibraryTab = 'catalogue' | 'personal' | 'import';
type CatalogueKind = 'lucide' | 'emoji';

export default function IconsModal({ open, onClose, onPickIcon, onPickEmoji }: IconsModalProps) {
  const [tab, setTab] = useState<LibraryTab>('catalogue');
  const [catalogueKind, setCatalogueKind] = useState<CatalogueKind>('lucide');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Tous');
  const [provider, setProvider] = useState<IconProviderId>('lucide');
  const [providerLoading, setProviderLoading] = useState(false);
  const [providerLoadError, setProviderLoadError] = useState(false);
  const [phosphorWeight, setPhosphorWeight] = useState<'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'>('regular');
  const [page, setPage] = useState(0);
  const [customIcons, setCustomIcons] = useState<CustomIconRecord[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importResults, setImportResults] = useState<{ name: string; ok: boolean; message: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageSize = 48;
  const activeProvider = getIconProviderAdapter(provider);

  useEffect(() => {
    if (!open || provider === 'lucide' || provider === 'koboyo') return;
    let active = true;
    setProviderLoading(true);
    setProviderLoadError(false);
    void loadIconProvider(provider)
      .then((adapter) => {
        if (active) {
          setProviderLoading(false);
          setProviderLoadError(!adapter);
        }
      })
      .catch(() => {
        if (active) {
          setProviderLoading(false);
          setProviderLoadError(true);
        }
      });
    return () => { active = false; };
  }, [open, provider]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void listCustomIcons()
      .then((icons) => { if (active) setCustomIcons(icons); })
      .catch(() => { if (active) setImportResults([{ name: 'Bibliothèque', ok: false, message: 'Impossible de lire le stockage local.' }]); });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredIcons = activeProvider?.search(query, category) ?? [];
  const filteredEmojis = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return EMOJI_CATALOG.filter((item) =>
      (category === 'Tous' || item.category === category) &&
      (!normalized ||
        item.emoji.includes(normalized) ||
        item.label.toLocaleLowerCase().includes(normalized) ||
        item.category.toLocaleLowerCase().includes(normalized) ||
        item.keywords.some((keyword) => keyword.toLocaleLowerCase().includes(normalized)))
    );
  }, [query, category]);
  const filteredCustomIcons = customIcons.filter((icon) =>
    !query.trim() || icon.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  const catalogueLength = catalogueKind === 'lucide' ? filteredIcons.length : filteredEmojis.length;
  const pageCount = Math.max(1, Math.ceil(catalogueLength / pageSize));
  const visibleIcons = filteredIcons.slice(page * pageSize, (page + 1) * pageSize);
  const visibleEmojis = filteredEmojis.slice(page * pageSize, (page + 1) * pageSize);
  const categories = catalogueKind === 'emoji' ? EMOJI_CATEGORIES : activeProvider?.getCategories() ?? ['Tous'];

  const changeTab = (next: LibraryTab) => {
    setTab(next);
    setQuery('');
    setCategory('Tous');
    setPage(0);
    setImportResults([]);
  };

  const importFiles = async (files: FileList | File[]) => {
    const selected = Array.from(files);
    if (!selected.length) return;
    setIsImporting(true);
    setTab('import');
    setImportResults([]);
    const results: { name: string; ok: boolean; message: string }[] = [];
    for (const file of selected) {
      if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
        results.push({ name: file.name, ok: false, message: 'Format refusé : fichier SVG attendu.' });
        continue;
      }
      if (file.size === 0 || file.size > 512 * 1024) {
        results.push({ name: file.name, ok: false, message: file.size > 512 * 1024 ? 'Fichier supérieur à 512 Ko.' : 'Fichier vide.' });
        continue;
      }
      try {
        const label = file.name.replace(/\.svg$/i, '').replace(/[_-]+/g, ' ').trim();
        const imported = await importCustomIcon(label, await file.text());
        if (!imported) {
          results.push({ name: file.name, ok: false, message: 'SVG invalide ou contenu non autorisé.' });
        } else {
          results.push({ name: file.name, ok: true, message: 'Importé et enregistré sur cet appareil.' });
          setCustomIcons((current) => [...current.filter((item) => item.id !== imported.id), imported].sort((a, b) => a.label.localeCompare(b.label)));
        }
      } catch {
        results.push({ name: file.name, ok: false, message: 'Échec de lecture ou d’enregistrement.' });
      }
      setImportResults([...results]);
    }
    setImportResults(results);
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (icon: CustomIconRecord) => {
    try {
      await deleteCustomIcon(icon.id);
      setCustomIcons((current) => current.filter((item) => item.id !== icon.id));
    } catch {
      setImportResults([{ name: icon.label, ok: false, message: 'Suppression impossible.' }]);
    }
  };

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="Bibliothèque d’icônes et d’emojis"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[440px] flex-col border-l border-black/10 bg-white shadow-2xl dark:border-white/10 dark:bg-[#202024]"
    >
      <header className="flex items-center justify-between border-b border-black/10 px-4 py-3 dark:border-white/10">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-[#4DA1FF]/12 p-2 text-[#287DCE] dark:text-[#75B9FF]"><Shapes className="h-4 w-4" /></div>
          <div><h2 className="text-sm font-semibold">Bibliothèque visuelle</h2><p className="text-[11px] opacity-55">Ressources locales · disponibles hors ligne</p></div>
        </div>
        <button type="button" aria-label="Fermer la bibliothèque" onClick={onClose} className="koboyo-btn p-2"><X className="h-4 w-4" /></button>
      </header>

      <nav className="grid grid-cols-3 gap-1 border-b border-black/10 p-2 dark:border-white/10" aria-label="Sections de la bibliothèque">
        <button type="button" onClick={() => changeTab('catalogue')} aria-pressed={tab === 'catalogue'} className={`koboyo-btn flex items-center justify-center gap-1.5 px-2 py-2 text-xs ${tab === 'catalogue' ? 'bg-[#4DA1FF] text-white' : ''}`}><Shapes className="h-3.5 w-3.5" />Catalogue</button>
        <button type="button" onClick={() => changeTab('personal')} aria-pressed={tab === 'personal'} className={`koboyo-btn flex items-center justify-center gap-1.5 px-2 py-2 text-xs ${tab === 'personal' ? 'bg-[#4DA1FF] text-white' : ''}`}><ImagePlus className="h-3.5 w-3.5" />Mes SVG ({customIcons.length})</button>
        <button type="button" onClick={() => changeTab('import')} aria-pressed={tab === 'import'} className={`koboyo-btn flex items-center justify-center gap-1.5 px-2 py-2 text-xs ${tab === 'import' ? 'bg-[#4DA1FF] text-white' : ''}`}><Upload className="h-3.5 w-3.5" />Importer</button>
      </nav>

      {tab === 'catalogue' && (
        <>
          <div className="space-y-3 border-b border-black/10 p-3 dark:border-white/10">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-black/[0.04] p-1 dark:bg-white/[0.05]">
              <button type="button" onClick={() => { setCatalogueKind('lucide'); setCategory('Tous'); setPage(0); }} className={`rounded-md px-3 py-2 text-xs font-medium ${catalogueKind === 'lucide' ? 'bg-white shadow-sm dark:bg-[#34343A]' : 'opacity-65'}`}>Icônes Lucide</button>
              <button type="button" onClick={() => { setCatalogueKind('emoji'); setCategory('Tous'); setPage(0); }} className={`rounded-md px-3 py-2 text-xs font-medium ${catalogueKind === 'emoji' ? 'bg-white shadow-sm dark:bg-[#34343A]' : 'opacity-65'}`}><Smile className="mr-1 inline h-3.5 w-3.5" />Emojis offline</button>
            </div>
            {catalogueKind === 'lucide' && (
              <div className="flex gap-2">
                {ICON_PROVIDER_INFO.map((item) => <button key={item.id} type="button" disabled={!item.enabled} title={item.description} aria-pressed={provider === item.id} onClick={() => { setProvider(item.id); setProviderLoading(item.id !== 'lucide' && !getIconProviderAdapter(item.id)); setProviderLoadError(false); setCategory('Tous'); setPage(0); }} className={`koboyo-btn px-3 py-1.5 text-xs ${provider === item.id ? 'bg-[#4DA1FF] text-white' : ''} ${!item.enabled ? 'cursor-not-allowed opacity-40' : ''}`}>{item.label}{!item.enabled ? ' · verrouillé' : ''}</button>)}
              </div>
            )}
            {provider === 'phosphor' && (
              <label className="flex items-center justify-between gap-2 text-xs">
                <span className="opacity-65">Style Phosphor</span>
                <select value={phosphorWeight} onChange={(event) => setPhosphorWeight(event.target.value as typeof phosphorWeight)} className="koboyo-btn bg-transparent px-2 py-1.5">
                  <option value="thin">Thin</option><option value="light">Light</option><option value="regular">Regular</option><option value="bold">Bold</option><option value="fill">Fill</option><option value="duotone">Duotone</option>
                </select>
              </label>
            )}
            <label className="flex items-center gap-2 rounded-lg border border-black/10 bg-black/[0.02] px-3 py-2 dark:border-white/15 dark:bg-white/[0.03]">
              <Search className="h-4 w-4 opacity-50" />
              <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder={catalogueKind === 'emoji' ? 'Rechercher un emoji ou une catégorie…' : 'Rechercher une icône…'} className="w-full bg-transparent text-sm outline-none" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((item) => <button key={item} type="button" onClick={() => { setCategory(item); setPage(0); }} className={`koboyo-btn px-2.5 py-1 text-[11px] ${category === item ? 'bg-[#4DA1FF] text-white' : ''}`}>{item}</button>)}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {catalogueKind === 'lucide' ? (
              providerLoading ? <p className="col-span-4 py-12 text-center text-sm opacity-60">Chargement du catalogue {provider}…</p> : providerLoadError || !activeProvider ? <p className="col-span-4 py-12 text-center text-sm text-red-500">Impossible de charger cette bibliothèque. Vérifie l’installation des dépendances.</p> : (
                <div className="grid grid-cols-4 gap-2">
                  {visibleIcons.map((item) => { const Icon = item.Component; return <button key={item.name} type="button" title={item.label} onClick={() => {
                    const svgMarkup = provider === 'lucide' ? undefined : renderToStaticMarkup(React.createElement(Icon, provider === 'phosphor' ? { size: 96, color: 'currentColor', weight: phosphorWeight } : { size: 96, color: 'currentColor', stroke: 2 }));
                    onPickIcon(item.name, item.label, provider, svgMarkup);
                    onClose();
                  }} className="koboyo-btn flex min-h-[76px] flex-col items-center justify-center gap-2 p-2 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"><Icon className="h-6 w-6" weight={provider === 'phosphor' ? phosphorWeight : undefined} /><span className="w-full truncate text-center text-[10px] opacity-75">{item.label}</span></button>; })}
                </div>
              )
            ) : (
              <div className="grid grid-cols-6 gap-1.5">
                {visibleEmojis.map((item, index) => <button key={item.emoji + index} type="button" title={item.category} onClick={() => { onPickEmoji(item.emoji, item.category); onClose(); }} className="koboyo-btn koboyo-emoji flex aspect-square items-center justify-center text-[27px] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]">{item.emoji}</button>)}
              </div>
            )}
            {catalogueLength === 0 && <p className="py-12 text-center text-sm opacity-55">Aucun résultat pour cette recherche.</p>}
          </div>
          <footer className="flex items-center justify-between border-t border-black/10 px-4 py-3 text-xs dark:border-white/10">
            <span className="opacity-60">{catalogueLength} résultat{catalogueLength > 1 ? 's' : ''} · {page + 1}/{pageCount}</span>
            <div className="flex gap-2"><button type="button" aria-label="Page précédente" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="koboyo-btn p-2 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label="Page suivante" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} className="koboyo-btn p-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div>
          </footer>
        </>
      )}

      {tab === 'personal' && (
        <>
          <div className="border-b border-black/10 p-3 dark:border-white/10">
            <label className="flex items-center gap-2 rounded-lg border border-black/10 px-3 py-2 dark:border-white/15"><Search className="h-4 w-4 opacity-50" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher dans mes SVG…" className="w-full bg-transparent text-sm outline-none" /></label>
            <p className="mt-2 text-[11px] opacity-55">Ces SVG sont enregistrés dans la base locale de Yekola. Ils restent disponibles sans connexion sur cet appareil.</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {filteredCustomIcons.length ? <div className="grid grid-cols-3 gap-2">{filteredCustomIcons.map((icon) => <div key={icon.id} className="relative min-w-0"><button type="button" title={`Ajouter ${icon.label} au canvas`} onClick={() => { onPickIcon(icon.id, icon.label, 'lucide', icon.svg); onClose(); }} className="koboyo-btn flex min-h-24 w-full flex-col items-center justify-center gap-2 p-2"><svg viewBox="0 0 24 24" className="h-8 w-8"><image href={svgMarkupToDataUrl(icon.svg)} width="24" height="24" preserveAspectRatio="xMidYMid meet" /></svg><span className="w-full truncate text-center text-[10px]">{icon.label}</span></button><button type="button" aria-label={`Supprimer ${icon.label}`} title="Supprimer de Mes SVG" onClick={() => void handleDelete(icon)} className="absolute right-1 top-1 rounded bg-black/10 p-1 hover:bg-red-500 hover:text-white"><Trash2 className="h-3 w-3" /></button></div>)}</div> : <p className="py-16 text-center text-sm opacity-55">Aucun SVG personnel. Ouvre l’onglet Importer pour en ajouter plusieurs.</p>}
          </div>
          <footer className="border-t border-black/10 p-3 dark:border-white/10"><button type="button" onClick={() => changeTab('import')} className="koboyo-btn flex w-full items-center justify-center gap-2 bg-[#4DA1FF] px-3 py-2.5 text-xs font-medium text-white"><Upload className="h-4 w-4" />Importer des SVG</button></footer>
        </>
      )}

      {tab === 'import' && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <p className="mb-3 text-sm font-semibold">Importer plusieurs fichiers SVG</p>
          <p className="mb-4 text-xs leading-relaxed opacity-65">Sélectionne plusieurs fichiers ou dépose-les dans la zone. Chaque SVG est vérifié séparément, puis enregistré dans la bibliothèque locale. Limite : 512 Ko par fichier.</p>
          <div onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }} onDragLeave={(event) => { event.preventDefault(); setIsDragging(false); }} onDrop={(event) => { event.preventDefault(); setIsDragging(false); void importFiles(event.dataTransfer.files); }} className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors ${isDragging ? 'border-[#4DA1FF] bg-[#4DA1FF]/10' : 'border-black/20 dark:border-white/20'}`}>
            <Upload className="mx-auto mb-3 h-8 w-8 opacity-55" />
            <p className="text-sm font-medium">{isDragging ? 'Dépose les fichiers ici' : 'Glisse-dépose tes fichiers SVG'}</p>
            <p className="my-2 text-xs opacity-55">ou</p>
            <button type="button" disabled={isImporting} onClick={() => fileInputRef.current?.click()} className="koboyo-btn bg-[#4DA1FF] px-4 py-2 text-xs font-medium text-white disabled:opacity-50">{isImporting ? 'Import en cours…' : 'Choisir plusieurs fichiers'}</button>
            <input ref={fileInputRef} type="file" accept=".svg,image/svg+xml" multiple className="sr-only" disabled={isImporting} onChange={(event) => { if (event.target.files) void importFiles(event.target.files); }} />
          </div>
          {importResults.length > 0 && <section className="mt-5 space-y-2"><div className="flex items-center justify-between"><h3 className="text-xs font-semibold">Résultats de l’import</h3><span className="text-[11px] opacity-60">{importResults.filter((item) => item.ok).length} réussi(s) / {importResults.length}</span></div>{importResults.map((item, index) => <div key={item.name + index} className="flex items-start gap-2 rounded-lg border border-black/10 p-2.5 text-xs dark:border-white/10"><span className={item.ok ? 'text-emerald-600' : 'text-red-500'}>{item.ok ? '✓' : '✕'}</span><div className="min-w-0"><p className="truncate font-medium">{item.name}</p><p className="mt-0.5 opacity-60">{item.message}</p></div></div>)}</section>}
          <div className="mt-5 rounded-lg bg-black/[0.035] p-3 text-[11px] leading-relaxed opacity-70 dark:bg-white/[0.04]">Sécurité : les scripts, événements, styles actifs et références externes sont supprimés ou refusés. Les fichiers rejetés ne sont pas ajoutés à la bibliothèque.</div>
          <button type="button" onClick={() => changeTab('personal')} className="koboyo-btn mt-4 w-full px-3 py-2.5 text-xs">Voir Mes SVG ({customIcons.length})</button>
        </div>
      )}
    </aside>
  );
}
