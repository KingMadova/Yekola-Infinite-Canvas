'use client';

import type { ChartKind, ThemeMode } from '@/types/canvas';

type TemplateId = 'table' | ChartKind;

type TableChartsMenuProps = {
  open: boolean;
  theme: ThemeMode;
  activeTool: 'table' | 'chart' | string;
  chartKind: ChartKind;
  onChooseTable: () => void;
  onChooseChart: (kind: ChartKind) => void;
};

const TEMPLATES: { id: TemplateId; label: string; description: string }[] = [
  { id: 'table', label: 'Tableau', description: 'Grille de données modifiable' },
  { id: 'bar', label: 'Barres', description: 'Comparer des valeurs par catégorie' },
  { id: 'line', label: 'Lignes', description: 'Suivre une évolution' },
  { id: 'area', label: 'Aires', description: 'Visualiser une évolution cumulée' },
  { id: 'scatter', label: 'Dispersion', description: 'Comparer deux variables numériques' },
  { id: 'pie', label: 'Secteurs', description: 'Répartition en parts' },
  { id: 'donut', label: 'Anneau', description: 'Répartition avec total central' },
  { id: 'radar', label: 'Radar', description: 'Comparer plusieurs dimensions' },
  { id: 'quadrant', label: 'Quadrants', description: 'Positionner des points sur deux axes' },
];

function TemplatePreview({ id }: { id: TemplateId }) {
  const ink = 'currentColor';
  const accent = '#4DABF7';
  if (id === 'table') {
    return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
      <rect x="3" y="3" width="38" height="28" rx="2" fill="none" stroke={ink} strokeWidth="1.7" />
      <path d="M3 12H41 M3 21H41 M16 3V31 M29 3V31" stroke={ink} strokeWidth="1.4" />
      <path d="M3 3H41V12H3Z" fill={accent} fillOpacity=".22" />
    </svg>;
  }
  if (id === 'bar') return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <path d="M4 29H41 M5 4V29" stroke={ink} strokeWidth="1.4" />
    <rect x="9" y="18" width="6" height="11" rx="1" fill={accent} />
    <rect x="19" y="10" width="6" height="19" rx="1" fill="#CC5DE8" />
    <rect x="29" y="5" width="6" height="24" rx="1" fill="#51CF66" />
  </svg>;
  if (id === 'line' || id === 'area') return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <path d="M4 29H41 M5 4V29" stroke={ink} strokeWidth="1.4" />
    {id === 'area' && <path d="M7 24L16 17L25 20L36 6V29H7Z" fill={accent} fillOpacity=".22" />}
    <path d="M7 24L16 17L25 20L36 6" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    {[ [7,24],[16,17],[25,20],[36,6] ].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="2" fill={accent} />)}
  </svg>;
  if (id === 'scatter') return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <path d="M4 29H41 M5 4V29" stroke={ink} strokeWidth="1.4" />
    {[[10,22],[16,14],[22,24],[28,9],[35,16],[13,8]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="2.5" fill={accent} />)}
  </svg>;
  if (id === 'pie' || id === 'donut') return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <circle cx="22" cy="17" r="13" fill="#4DABF7" />
    <path d="M22 17L22 4A13 13 0 0 1 34.2 21.5Z" fill="#CC5DE8" />
    <path d="M22 17L34.2 21.5A13 13 0 0 1 12 27Z" fill="#51CF66" />
    {id === 'donut' && <circle cx="22" cy="17" r="6" fill="var(--canvas-menu-bg, white)" />}
    <circle cx="22" cy="17" r="13" fill="none" stroke={ink} strokeWidth="1.1" />
  </svg>;
  if (id === 'radar') return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <path d="M22 3L38 14L32 31H12L6 14Z M22 9L32 16L28 27H16L12 16Z M22 3V17 M6 14L22 17L38 14 M12 31L22 17L32 31" fill="none" stroke={ink} strokeWidth="1" opacity=".55" />
    <path d="M22 6L34 15L27 27L13 25L11 13Z" fill={accent} fillOpacity=".25" stroke={accent} strokeWidth="1.8" />
  </svg>;
  return <svg viewBox="0 0 44 34" className="h-9 w-11" aria-hidden="true">
    <rect x="5" y="4" width="34" height="26" fill={accent} fillOpacity=".06" stroke={ink} strokeWidth="1.2" />
    <path d="M22 4V30 M5 17H39" stroke={ink} strokeWidth="1.7" />
    <circle cx="13" cy="10" r="2.5" fill="#4DABF7" />
    <circle cx="31" cy="10" r="2.5" fill="#51CF66" />
    <circle cx="12" cy="24" r="2.5" fill="#FF922B" />
    <circle cx="31" cy="24" r="2.5" fill="#CC5DE8" />
  </svg>;
}

export function TableChartsMenu({
  open,
  theme,
  activeTool,
  chartKind,
  onChooseTable,
  onChooseChart,
}: TableChartsMenuProps) {
  if (!open) return null;
  const dark = theme === 'dark';
  return (
    <div
      role="dialog"
      aria-label="Modèles de tableaux et graphiques"
      data-table-charts-menu
      className={`absolute left-12 top-0 z-40 w-[258px] max-h-[min(72vh,560px)] overflow-y-auto rounded-xl border p-3 shadow-2xl ${dark ? 'border-white/10 bg-[#202127] text-white' : 'border-black/10 bg-white text-slate-800'}`}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="mb-2.5">
        <p className="text-xs font-semibold">Tableaux & graphiques</p>
        <p className="mt-0.5 text-[10px] opacity-55">Choisis un modèle, puis dessine-le sur le canevas</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {TEMPLATES.map((template) => {
          const selected = template.id === 'table'
            ? activeTool === 'table'
            : activeTool === 'chart' && chartKind === template.id;
          return (
            <button
              key={template.id}
              type="button"
              title={`${template.label} — ${template.description}`}
              aria-label={`Créer : ${template.label}`}
              aria-pressed={selected}
              onClick={() => {
                if (template.id === 'table') onChooseTable();
                else onChooseChart(template.id);
              }}
              className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-lg border p-2 text-center transition-colors ${selected ? 'border-[#4DABF7] bg-[#4DABF7]/10 text-[#2563EB] dark:text-[#74C0FC]' : dark ? 'border-white/10 hover:bg-white/[0.07]' : 'border-black/10 hover:bg-slate-50'}`}
            >
              <TemplatePreview id={template.id} />
              <span className="text-[10px] font-medium leading-tight">{template.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
