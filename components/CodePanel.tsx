'use client';

import React, { useEffect, useId, useState } from 'react';
import { Check, Code2, Play, X } from 'lucide-react';
import {
  compileDiagramToElements,
  serializeElementsToKoboyoCode,
} from '@/diagram/compiler';
import { parseDiagramSource, DiagramDiagnostic } from '@/diagram/parser';
import { CanvasElement } from '@/types/canvas';
import { namespaceDiagramElements } from '@/lib/diagramApply';

interface CodePanelProps {
  open: boolean;
  elements: CanvasElement[];
  onClose: () => void;
  onApplyElements: (nextElements: CanvasElement[]) => void;
}

interface CodePanelInnerProps extends Omit<CodePanelProps, 'open'> {
  diagramGroupId: string;
}

const DIAGRAM_TEMPLATES: { id: string; label: string; source: string }[] = [
  {
    id: 'flowchart',
    label: 'Flowchart',
    source: [
      'flowchart',
      '',
      'client = Application Web [rectangle, blue]',
      'gw = API Gateway [diamond, purple]',
      'db = Base PostgreSQL [cylinder, green, bold]',
      'q = File Événements [queue, orange]',
      '',
      'client -> gw: HTTPS',
      'gw -> db: SQL',
      'gw --> q: Async',
    ].join('\n'),
  },
  {
    id: 'sequence',
    label: 'Séquence',
    source: [
      'sequence',
      '',
      'user = Navigateur [rectangle, blue]',
      'api = Serveur API [rectangle, purple]',
      'db = PostgreSQL [cylinder, green]',
      '',
      'user -> api: POST /login',
      'api -> db: SELECT user',
      'db --> api: Row',
      'api --> user: 200 OK (JWT)',
    ].join('\n'),
  },
  {
    id: 'mindmap',
    label: 'Mindmap',
    source: [
      'mindmap',
      '',
      'root = Yekola PWA [ellipse, blue, bold]',
      'a = Hors Ligne [rectangle, green]',
      'b = Dessin RoughJS [rectangle, orange]',
      'c = Diagram-as-Code [rectangle, purple]',
      'd = Export PNG/SVG [rectangle, teal]',
      '',
      'root - a',
      'root - b',
      'root - c',
      'root - d',
    ].join('\n'),
  },
  {
    id: 'erd',
    label: 'ERD',
    source: [
      'erd',
      '',
      'User = Utilisateur [rectangle, blue] {',
      '  id: uuid PK',
      '  email: string',
      '  role: enum',
      '}',
      'Board = Tableau [rectangle, green] {',
      '  id: uuid PK',
      '  owner_id: uuid FK',
      '  title: string',
      '}',
      '',
      'User -> Board: 1..N',
    ].join('\n'),
  },
  {
    id: 'chart',
    label: 'Graphique',
    source: [
      'chart bar',
      '',
      'Janvier: 42 [blue]',
      'Février: 68 [teal]',
      'Mars: 94 [green]',
      'Avril: 81 [purple]',
    ].join('\n'),
  },
];

function CodePanelInner({
  elements,
  onClose,
  onApplyElements,
  diagramGroupId,
}: CodePanelInnerProps) {
  const [code, setCode] = useState(() => serializeElementsToKoboyoCode(elements));
  const [appliedFlash, setAppliedFlash] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DiagramDiagnostic[]>([]);

  useEffect(() => {
    if (!appliedFlash) return;
    const t = setTimeout(() => setAppliedFlash(false), 1200);
    return () => clearTimeout(t);
  }, [appliedFlash]);

  const handleApply = (sourceToCompile = code) => {
    const ast = parseDiagramSource(sourceToCompile);
    const nextDiagnostics = ast.diagnostics ?? [];
    setDiagnostics(nextDiagnostics);
    if (nextDiagnostics.some((diagnostic) => diagnostic.severity === 'error')) return;
    const parsed = compileDiagramToElements(sourceToCompile);
    if (parsed.length > 0) {
      onApplyElements(namespaceDiagramElements(parsed, diagramGroupId));
      setAppliedFlash(true);
    }
  };

  return (
    <aside
      aria-label="Panneau Diagram-as-Code"
      className="koboyo-toolbar fixed top-20 right-4 bottom-20 w-[26rem] max-w-[calc(100vw-2rem)] z-30 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-[#4DA1FF]" />
          <h2 className="text-sm font-semibold">Diagram-as-Code</h2>
        </div>
        <button
          type="button"
          aria-label="Fermer le panneau Code"
          onClick={onClose}
          className="koboyo-btn p-1.5 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2 border-b border-black/10 dark:border-white/10 flex flex-wrap gap-1">
        {DIAGRAM_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              setCode(tpl.source);
              handleApply(tpl.source);
            }}
            className="koboyo-btn px-2 py-1 text-[11px] font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-[#4DA1FF]/15 hover:text-[#2563EB] dark:hover:text-[#4DABF7] transition-colors"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="px-4 py-2 text-[11px] opacity-75 border-b border-black/10 dark:border-white/10 space-y-0.5">
        <div>
          <code>id = Label [cylinder, blue, bold]</code> · <code>{`{ champs }`}</code>
        </div>
        <div>
          Liens : <code>-&gt;</code>, <code>--&gt;</code>, <code>-</code>, <code>&lt;-&gt;</code>
        </div>
      </div>

      <textarea
        aria-label="Éditeur Diagram-as-Code"
        value={code}
        onChange={(e) => {
          const nextCode = e.target.value;
          setCode(nextCode);
          setDiagnostics(parseDiagramSource(nextCode).diagnostics ?? []);
        }}
        spellCheck={false}
        className="flex-1 w-full p-4 bg-transparent resize-none outline-none text-xs leading-relaxed"
        style={{ fontFamily: '"JetBrains Mono", monospace' }}
      />

      {diagnostics.length > 0 && (
        <div
          role={diagnostics.some((diagnostic) => diagnostic.severity === 'error') ? 'alert' : 'status'}
          aria-live="polite"
          className={`max-h-28 overflow-y-auto px-4 py-2 border-t text-[11px] space-y-1 ${diagnostics.some((diagnostic) => diagnostic.severity === 'error') ? 'border-red-500/25 bg-red-500/5' : 'border-amber-500/20 bg-amber-500/5'}`}
        >
          {diagnostics.map((diagnostic, index) => (
            <p key={`${diagnostic.line}-${index}`}>
              <span className="font-semibold">
                {diagnostic.severity === 'error' ? 'Erreur' : 'Avertissement'} · Ligne {diagnostic.line} :
              </span>{' '}
              {diagnostic.message}
            </p>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-black/10 dark:border-white/10">
        <button
          type="button"
          onClick={() => {
            const nextCode = serializeElementsToKoboyoCode(elements);
            setCode(nextCode);
            setDiagnostics(parseDiagramSource(nextCode).diagnostics ?? []);
          }}
          className="koboyo-btn px-3 py-1.5 text-xs font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
        >
          Synchroniser depuis le canevas
        </button>

        <button
          type="button"
          onClick={() => handleApply(code)}
          className="koboyo-btn px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 bg-[#4DA1FF] text-white hover:opacity-90"
        >
          {appliedFlash ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Appliqué</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Générer</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export default function CodePanel({
  open,
  elements,
  onClose,
  onApplyElements,
}: CodePanelProps) {
  const reactId = useId();
  const diagramGroupId = `diagram-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (!open) return null;
  return (
    <CodePanelInner
      elements={elements}
      onClose={onClose}
      onApplyElements={onApplyElements}
      diagramGroupId={diagramGroupId}
    />
  );
}
