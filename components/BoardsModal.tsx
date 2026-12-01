'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  FilePlus2,
  FolderKanban,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { BoardRecord } from '@/types/canvas';

interface BoardsModalProps {
  open: boolean;
  boards: BoardRecord[];
  activeBoardId: string;
  onClose: () => void;
  onSelectBoard: (boardId: string) => void;
  onCreateBoard: () => void;
  onDuplicateBoard: (boardId: string) => void;
  onRenameBoard: (boardId: string, newTitle: string) => void;
  onDeleteBoard: (boardId: string) => void;
}

function formatUpdatedAt(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export default function BoardsModal({
  open,
  boards,
  activeBoardId,
  onClose,
  onSelectBoard,
  onCreateBoard,
  onDuplicateBoard,
  onRenameBoard,
  onDeleteBoard,
}: BoardsModalProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  if (!open) return null;

  const commitRename = (boardId: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameBoard(boardId, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bibliothèque de tableaux de travail"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="koboyo-toolbar w-full max-w-xl max-h-[82vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-[#4DA1FF]" />
            <h2 className="text-sm font-semibold">
              Mes tableaux de travail ({boards.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onCreateBoard();
                onClose();
              }}
              className="koboyo-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 bg-[#4DA1FF] text-white hover:opacity-90"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nouveau tableau</span>
            </button>

            <button
              type="button"
              aria-label="Fermer"
              onClick={onClose}
              className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {boards.map((board) => {
            const isActive = board.id === activeBoardId;
            const isRenaming = renamingId === board.id;

            return (
              <div
                key={board.id}
                className={`koboyo-btn flex items-center justify-between gap-2 px-3 py-2.5 border transition-colors ${
                  isActive
                    ? 'border-[#4DA1FF]/50 bg-[#4DA1FF]/10 dark:bg-[#4DABF7]/15'
                    : 'border-black/5 dark:border-white/10 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isRenaming ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(board.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="w-full rounded-md border border-[#4DA1FF] bg-white dark:bg-[#1C1C1F] px-2 py-1 text-sm outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Valider le nom"
                        onClick={() => commitRename(board.id)}
                        className="koboyo-btn p-1.5 bg-[#4DA1FF] text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBoard(board.id);
                        onClose();
                      }}
                      className="w-full text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate">
                          {board.title}
                        </span>
                        {isActive && (
                          <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#4DABF7]">
                            Actif
                          </span>
                        )}
                      </div>
                      <div className="text-xs opacity-65 mt-0.5 tabular-nums">
                        {board.elements.length} élément
                        {board.elements.length > 1 ? 's' : ''} · Modifié{' '}
                        {formatUpdatedAt(board.updatedAt)}
                      </div>
                    </button>
                  )}
                </div>

                {!isRenaming && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Renommer ${board.title}`}
                      title="Renommer"
                      onClick={() => {
                        setRenamingId(board.id);
                        setDraftTitle(board.title);
                      }}
                      className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Dupliquer ${board.title}`}
                      title="Dupliquer"
                      onClick={() => onDuplicateBoard(board.id)}
                      className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Supprimer ${board.title}`}
                      title="Supprimer"
                      onClick={() => onDeleteBoard(board.id)}
                      className="koboyo-btn p-1.5 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2.5 border-t border-black/10 dark:border-white/10 text-xs opacity-70">
          Sauvegarde automatique sur cet appareil (IndexedDB). Retrouvez vos anciens tableaux ici, même hors ligne. Les exports PDF, PNG et JSON sont indépendants de cette bibliothèque.
        </div>
      </div>
    </div>
  );
}
