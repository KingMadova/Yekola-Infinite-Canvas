'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Check, ImagePlus, Pencil, RefreshCw, Search, Trash2, X } from 'lucide-react';
import type { CanvasElement } from '@/types/canvas';

interface ImageLibraryModalProps {
  open: boolean;
  images: CanvasElement[];
  onClose: () => void;
  onPick: (imageId: string) => void;
  onRename: (imageId: string, name: string) => void;
  onReplace: (imageId: string, file: File) => void;
  onDelete: (imageId: string) => void;
}

export default function ImageLibraryModal({
  open,
  images,
  onClose,
  onPick,
  onRename,
  onReplace,
  onDelete,
}: ImageLibraryModalProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const libraryImages = useMemo(() => {
    const unique = new Map<string, CanvasElement>();
    for (const image of images) {
      const key = image.assetId || image.id;
      if (!unique.has(key)) unique.set(key, image);
    }
    return [...unique.values()].sort((a, b) =>
      (a.imageName || 'image').localeCompare(b.imageName || 'image')
    );
  }, [images]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredImages = normalizedQuery
    ? libraryImages.filter((image) =>
        (image.imageName || image.text || 'image').toLocaleLowerCase().includes(normalizedQuery)
      )
    : libraryImages;

  if (!open) return null;

  const startRename = (image: CanvasElement) => {
    setEditingId(image.id);
    setDraftName(image.imageName || 'Image sans nom');
  };

  const confirmRename = (imageId: string) => {
    const name = draftName.trim();
    if (name) onRename(imageId, name.slice(0, 120));
    setEditingId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bibliothèque d’images"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <section
        className="w-full max-w-4xl max-h-[86vh] overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202024] shadow-2xl flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="text-sm font-semibold">Bibliothèque d’images</h2>
            <p className="text-xs opacity-60 mt-0.5">
              {libraryImages.length} image{libraryImages.length > 1 ? 's' : ''} · réutilisables sur ce tableau
            </p>
          </div>
          <button
            type="button"
            aria-label="Fermer la bibliothèque"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-5 py-3 border-b border-black/10 dark:border-white/10">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-45" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par nom de fichier…"
              aria-label="Rechercher une image"
              className="w-full rounded-lg border border-black/10 dark:border-white/15 bg-transparent pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#4DA1FF]"
            />
          </label>
        </div>

        <input
          ref={replaceInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && replaceTargetId) onReplace(replaceTargetId, file);
            event.target.value = '';
            setReplaceTargetId(null);
          }}
        />

        <div className="overflow-y-auto p-5">
          {filteredImages.length === 0 ? (
            <div className="min-h-48 flex flex-col items-center justify-center text-center opacity-60">
              <ImagePlus className="w-8 h-8 mb-3" />
              <p className="text-sm font-medium">
                {libraryImages.length === 0 ? 'Aucune image dans ce tableau' : 'Aucun résultat'}
              </p>
              <p className="text-xs mt-1">
                {libraryImages.length === 0
                  ? 'Importe une image depuis la barre d’outils pour la retrouver ici.'
                  : 'Essaie un autre nom de fichier.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredImages.map((image, index) => (
                <article
                  key={image.assetId || image.id}
                  className="min-w-0 overflow-hidden rounded-xl border border-black/10 dark:border-white/10 p-2"
                >
                  <div className="relative aspect-[4/3] rounded-lg bg-black/[0.04] dark:bg-white/[0.05] overflow-hidden flex items-center justify-center">
                    {image.imageDataUrl ? (
                      <Image
                        src={image.imageDataUrl}
                        alt={image.imageName || `Image ${index + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-contain"
                      />
                    ) : (
                      <ImagePlus className="w-7 h-7 opacity-35" />
                    )}
                  </div>

                  {editingId === image.id ? (
                    <div className="flex items-center gap-1 mt-2">
                      <input
                        autoFocus
                        value={draftName}
                        onChange={(event) => setDraftName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') confirmRename(image.id);
                          if (event.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Nouveau nom de l’image"
                        className="min-w-0 flex-1 rounded-md border border-black/15 dark:border-white/15 bg-transparent px-2 py-1 text-xs"
                      />
                      <button type="button" aria-label="Enregistrer le nom" onClick={() => confirmRename(image.id)} className="rounded-md p-1.5 hover:bg-black/5 dark:hover:bg-white/10">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" aria-label="Annuler le renommage" onClick={() => setEditingId(null)} className="rounded-md p-1.5 hover:bg-black/5 dark:hover:bg-white/10">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="min-w-0 truncate text-xs font-medium" title={image.imageName || 'Image sans nom'}>
                        {image.imageName || `Image ${index + 1}`}
                      </span>
                      <span className="shrink-0 text-[10px] opacity-50">
                        {Math.round(image.width)} × {Math.round(image.height)}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => onPick(image.id)}
                      className="col-span-2 rounded-lg bg-[#4DA1FF] px-2 py-2 text-xs font-semibold text-white hover:bg-[#368ce8]"
                    >
                      Insérer sur le canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => startRename(image)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-black/10 dark:border-white/10 px-2 py-1.5 text-xs hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <Pencil className="w-3 h-3" /> Renommer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceTargetId(image.id);
                        replaceInputRef.current?.click();
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg border border-black/10 dark:border-white/10 px-2 py-1.5 text-xs hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <RefreshCw className="w-3 h-3" /> Remplacer
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(image.id)}
                      className="col-span-2 flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" /> Supprimer de la bibliothèque et du canvas
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
