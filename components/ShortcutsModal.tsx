'use client';

import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: {
  title: string;
  items: { label: string; keys: string[] }[];
}[] = [
  {
    title: 'Outils',
    items: [
      { label: 'Sélectionner', keys: ['V'] },
      { label: 'Main (déplacer le canevas)', keys: ['H'] },
      { label: 'Sélection au lasso', keys: ['Q'] },
      { label: 'Badge d’étape numéroté', keys: ['B'] },
      { label: 'Gomme', keys: ['E'] },
      { label: 'Ajouter un commentaire', keys: ['C'] },
      { label: 'Rectangle', keys: ['R'] },
      { label: 'Ellipse', keys: ['O'] },
      { label: 'Connecteur / Flèche', keys: ['A'] },
      { label: 'Texte', keys: ['T'] },
      { label: 'Dessin libre', keys: ['P'] },
      { label: 'Importer une image', keys: ['I'] },
      { label: "Bibliothèque d'icônes", keys: ['S'] },
      { label: 'Bibliothèque d’images', keys: ['Shift + S'] },
      { label: 'Bibliothèque d’images', keys: ['Shift + S'] },
      { label: 'Intégrer un contenu web', keys: ['W'] },
      { label: 'Pointeur Laser', keys: ['L'] },
    ],
  },
  {
    title: 'Navigation & Zoom',
    items: [
      { label: 'Zoom au curseur', keys: ['Molette'] },
      { label: 'Zoom avant / arrière', keys: ['Ctrl', '+ / -'] },
      { label: 'Zoom 100 %', keys: ['Ctrl', '0'] },
      { label: "Ajuster à l'écran", keys: ['Shift', '1'] },
      { label: 'Panoramique rapide', keys: ['Espace', 'Glisser'] },
    ],
  },
  {
    title: 'Édition & Manipulation',
    items: [
      { label: 'Créer une forme liée à droite', keys: ['Tab'] },
      { label: 'Éditer le texte', keys: ['Entrée / Double-clic'] },
      { label: 'Déplacer de 1 / 10 / 100 px', keys: ['Flèches', 'Shift + Flèches', 'Ctrl + Shift + Flèches'] },
      { label: 'Dupliquer', keys: ['Ctrl', 'D'] },
      { label: 'Dupliquer au glisser', keys: ['Alt', 'Glisser'] },
      { label: 'Grouper / Dégrouper', keys: ['Ctrl', 'G / Shift + G'] },
      { label: 'Gras / Italique / Souligné', keys: ['Ctrl', 'B / I / U'] },
      { label: 'Barré', keys: ['Ctrl', 'Shift', 'X'] },
      { label: 'Menu contextuel', keys: ['Clic droit'] },
      { label: 'Panoramique au clic droit', keys: ['Clic droit', 'Glisser'] },
      { label: 'Annuler / Rétablir', keys: ['Ctrl', 'Z / Y'] },
      { label: 'Panneau Diagram-as-Code', keys: ['Alt', 'D'] },
      { label: 'Supprimer', keys: ['Suppr'] },
    ],
  },
];

export default function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Raccourcis clavier"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="koboyo-toolbar w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/10 dark:border-white/10">
          <h2 className="text-base font-semibold">Raccourcis clavier</h2>
          <button
            type="button"
            aria-label="Fermer les raccourcis clavier"
            onClick={onClose}
            className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2.5">
              <h3 className="text-xs font-semibold opacity-60">{group.title}</h3>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 py-1 border-b border-black/[0.05] dark:border-white/[0.06] text-xs"
                  >
                    <span>{item.label}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.1] font-mono text-[11px]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
