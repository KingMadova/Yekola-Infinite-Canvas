'use client';

import React, { useMemo, useState } from 'react';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'elements'>('updated');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const visibleBoards = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('fr');
    return boards
      .filter((board) => !query || board.title.toLocaleLowerCase('fr').includes(query))
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'fr');
        if (sortBy === 'elements') return b.elements.length - a.elements.length;
        return b.updatedAt - a.updatedAt;
      });
  }, [boards, searchQuery, sortBy]);

  const confirmDelete = (boardId: string) => {
    onDeleteBoard(boardId);
    setPendingDeleteId(null);
  };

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

        <div className="px-3 pt-3 flex flex-col sm:flex-row gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Rechercher un tableau</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Rechercher un tableau…"
              className="w-full rounded-lg border border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#1C1C1F] px-3 py-2 text-sm outline-none focus:border-[#4DA1FF]"
            />
          </label>
          <label className="flex items-center gap-2 text-xs opacity-75">
            <span>Trier par</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
              className="rounded-lg border border-black/10 dark:border-white/10 bg-white/80 dark:bg-[#1C1C1F] px-2 py-2 text-sm outline-none"
            >
              <option value="updated">Modification récente</option>
              <option value="title">Nom</option>
              <option value="elements">Nombre d’éléments</option>
            </select>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {visibleBoards.length === 0 && (
            <div className="py-10 text-center text-sm opacity-60">
              {boards.length === 0
                ? 'Aucun tableau enregistré pour le moment.'
                : 'Aucun tableau ne correspond à cette recherche.'}
            </div>
          )}
          {visibleBoards.map((board) => {
            const isActive = board.id === activeBoardId;
            const isRenaming = renamingId === board.id;
            const isConfirmingDelete = pendingDeleteId === board.id;

            return (
              <div
                key={board.id}
                className={`koboyo-btn flex items-center justify-between gap-2 px-3 py-2.5 border transition-colors ${
                  isActive
                    ? 'border-[#4DA1FF]/50 bg-[#4DA1FF]/10 dark:bg-[#4DABF7]/15'
                    : 'border-black/5 dark:border-white/10 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <BoardThumbnail board={board} />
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

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1">
                        <span className="text-[11px] text-red-600 dark:text-red-400">Confirmer ?</span>
                        <button
                          type="button"
                          onClick={() => confirmDelete(board.id)}
                          className="koboyo-btn px-2 py-1 text-[11px] font-semibold bg-red-600 text-white"
                        >
                          Oui
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="koboyo-btn px-2 py-1 text-[11px]"
                        >
                          Non
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Supprimer ${board.title}`}
                        title="Supprimer"
                        onClick={() => setPendingDeleteId(board.id)}
                        className="koboyo-btn p-1.5 text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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


function BoardThumbnail({ board }: { board: BoardRecord }) {
  const elements = board.elements.slice(0, 48);
  if (elements.length === 0) {
    return (
      <div className="w-20 h-14 shrink-0 rounded-md border border-dashed border-black/15 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.03] flex items-center justify-center">
        <FolderKanban className="w-5 h-5 opacity-25" />
      </div>
    );
  }

  const bounds = elements.reduce(
    (acc, element) => ({
      minX: Math.min(acc.minX, element.x),
      minY: Math.min(acc.minY, element.y),
      maxX: Math.max(acc.maxX, element.x + Math.max(1, element.width)),
      maxY: Math.max(acc.maxY, element.y + Math.max(1, element.height)),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  );
  const width = Math.max(1, bounds.maxX - bounds.minX);
  const height = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min(68 / width, 42 / height);
  const offsetX = (80 - width * scale) / 2;
  const offsetY = (56 - height * scale) / 2;

  const safeColor = (value: string, fallback: string) =>
    /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;

  return (
    <div className="w-20 h-14 shrink-0 overflow-hidden rounded-md border border-black/10 dark:border-white/10 bg-white dark:bg-[#242428]">
      <svg viewBox="0 0 80 56" className="w-full h-full" aria-hidden="true">
        <g transform={`translate(${offsetX - bounds.minX * scale} ${offsetY - bounds.minY * scale}) scale(${scale})`}>
          {elements.map((element) => {
            const x = element.x;
            const y = element.y;
            const w = Math.max(1, element.width);
            const h = Math.max(1, element.height);
            const stroke = safeColor(element.strokeColor, '#64748b');
            const fill = safeColor(element.fillColor, '#cbd5e1');
            if (element.type === 'connector' && element.startPoint && element.endPoint) {
              return (
                <line
                  key={element.id}
                  x1={element.startPoint.x}
                  y1={element.startPoint.y}
                  x2={element.endPoint.x}
                  y2={element.endPoint.y}
                  stroke={stroke}
                  strokeWidth={Math.max(1, element.strokeWidth)}
                  vectorEffect="non-scaling-stroke"
                />
              );
            }
            if (element.type === 'ellipse') {
              return (
                <ellipse
                  key={element.id}
                  cx={x + w / 2}
                  cy={y + h / 2}
                  rx={w / 2}
                  ry={h / 2}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={Math.max(1, element.strokeWidth)}
                  vectorEffect="non-scaling-stroke"
                />
              );
            }
            return (
              <rect
                key={element.id}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={Math.min(4, w / 5, h / 5)}
                fill={element.fillColor === 'none' ? 'transparent' : fill}
                stroke={stroke}
                strokeWidth={Math.max(1, element.strokeWidth)}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
