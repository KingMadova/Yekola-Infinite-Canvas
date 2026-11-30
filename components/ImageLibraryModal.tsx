'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, Search, ImagePlus } from 'lucide-react';
import type { CanvasElement } from '@/types/canvas';

interface ImageLibraryModalProps {
  open: boolean;
  images: CanvasElement[];
  onClose: () => void;
  onPick: (imageId: string) => void;
}

export default function ImageLibraryModal({
  open,
  images,
  onClose,
  onPick,
}: ImageLibraryModalProps) {
  const [query, setQuery] = useState('');


  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredImages = normalizedQuery
    ? images.filter((image) =>
        (image.imageName || image.text || 'image').toLocaleLowerCase().includes(normalizedQuery)
      )
    : images;

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bibliothèque d’images"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <section
        className="w-full max-w-3xl max-h-[82vh] overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202024] shadow-2xl flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="text-sm font-semibold">Bibliothèque d’images</h2>
            <p className="text-xs opacity-60 mt-0.5">
              Réutilise les images déjà importées dans ce tableau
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
              placeholder="Rechercher une image…"
              className="w-full rounded-lg border border-black/10 dark:border-white/15 bg-transparent pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#4DA1FF]"
            />
          </label>
        </div>

        <div className="overflow-y-auto p-5">
          {filteredImages.length === 0 ? (
            <div className="min-h-48 flex flex-col items-center justify-center text-center opacity-60">
              <ImagePlus className="w-8 h-8 mb-3" />
              <p className="text-sm font-medium">
                {images.length === 0 ? 'Aucune image dans ce tableau' : 'Aucun résultat'}
              </p>
              <p className="text-xs mt-1">
                {images.length === 0
                  ? 'Importe une image pour la retrouver ici et la réutiliser.'
                  : 'Essaie un autre nom de fichier.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredImages.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => onPick(image.id)}
                  className="group min-w-0 rounded-xl border border-black/10 dark:border-white/10 p-2 text-left hover:border-[#4DA1FF] hover:bg-[#4DA1FF]/5 transition-colors"
                >
                  <div className="relative aspect-[4/3] rounded-lg bg-black/[0.04] dark:bg-white/[0.05] overflow-hidden flex items-center justify-center">
                    {image.imageDataUrl ? (
                      <Image
                        src={image.imageDataUrl}
                        alt={image.imageName || `Image ${index + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-contain"
                      />
                    ) : (
                      <ImagePlus className="w-7 h-7 opacity-35" />
                    )}
                  </div>
                  <span className="block mt-2 text-xs font-medium truncate">
                    {image.imageName || image.text || `Image ${index + 1}`}
                  </span>
                  <span className="block text-[10px] opacity-50 mt-0.5">
                    {Math.round(image.width)} × {Math.round(image.height)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
