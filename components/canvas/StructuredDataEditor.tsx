'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CanvasElement, ThemeMode } from '@/lib/types';
import { ChartRenderer } from '@/components/canvas/ChartRenderer';
import { parseTsvRows, serializeTsvRows, validateChartRows } from '@/lib/structuredData';

type StructuredDataEditorProps = {
  element: CanvasElement;
  theme: ThemeMode;
  onCommit: (text: string, options?: Partial<CanvasElement>) => void;
  onCancel: () => void;
};

export function StructuredDataEditor({ element, theme, onCommit, onCancel }: StructuredDataEditorProps) {
  const isChart = element.type === 'chart';
  const chartKind = element.chartKind ?? 'bar';
  const isXYChart = chartKind === 'scatter' || chartKind === 'quadrant';
  const supportsMultipleSeries = chartKind === 'bar' || chartKind === 'line' || chartKind === 'area';
  const [rows, setRows] = useState<string[][]>(() => parseTsvRows(
    element.text ?? '',
    isChart ? (isXYChart ? [['2', '8'], ['5', '4'], ['8', '9'], ['10', '3']] : chartKind === 'radar' ? [['Vitesse', '8'], ['Qualité', '7'], ['Coût', '5']] : [['Produit A', '12'], ['Produit B', '18']]) : [['En-tête 1', 'En-tête 2'], ['', '']]
  ));
  const [pasteNotice, setPasteNotice] = useState('');
  const [tableStyle, setTableStyle] = useState<NonNullable<CanvasElement['tableStyle']>>(element.tableStyle ?? 'grid');
  const [tableCellAlign, setTableCellAlign] = useState<NonNullable<CanvasElement['tableCellAlign']>>(element.tableCellAlign ?? 'left');
  const [tableDensity, setTableDensity] = useState<NonNullable<CanvasElement['tableDensity']>>(element.tableDensity ?? 'comfortable');
  const [tableBorder, setTableBorder] = useState<NonNullable<CanvasElement['tableBorder']>>(element.tableBorder ?? 'all');
  const [tableHeaderColor, setTableHeaderColor] = useState(element.tableHeaderColor ?? '#4DABF7');
  const [seriesNames, setSeriesNames] = useState<string[]>(element.chartSeriesNames ?? []);
  const [seriesColors, setSeriesColors] = useState<string[]>(element.chartSeriesColors ?? []);
  const [chartXAxisLabel, setChartXAxisLabel] = useState(element.chartXAxisLabel ?? '');
  const [chartYAxisLabel, setChartYAxisLabel] = useState(element.chartYAxisLabel ?? '');
  const [chartShowLegend, setChartShowLegend] = useState(element.chartShowLegend !== false);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const isDark = theme === 'dark';

  const columnCount = isChart ? Math.max(2, ...rows.map((row) => row.length)) : Math.max(1, ...rows.map((row) => row.length));
  const normalizedRows = useMemo(
    () => rows.map((row) => Array.from({ length: columnCount }, (_, index) => row[index] ?? '')),
    [columnCount, rows]
  );
  const chartErrors = useMemo(
    () => (isChart ? validateChartRows(normalizedRows, chartKind) : []),
    [chartKind, isChart, normalizedRows]
  );

  const chartOptions = useMemo<Partial<CanvasElement>>(() => isChart ? {
    chartSeriesNames: normalizedRows[0]?.slice(1).map((_, index) => seriesNames[index]?.trim() || `Série ${index + 1}`),
    chartSeriesColors: normalizedRows[0]?.slice(1).map((_, index) => seriesColors[index] || ''),
    chartXAxisLabel, chartYAxisLabel, chartShowLegend,
  } : {}, [isChart, normalizedRows, seriesNames, seriesColors, chartXAxisLabel, chartYAxisLabel, chartShowLegend]);

  useEffect(() => {
    firstInputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        if (chartErrors.length === 0 && normalizedRows.length > 0) {
          onCommit(serializeTsvRows(normalizedRows), isChart ? chartOptions : { tableStyle, tableCellAlign, tableDensity, tableBorder, tableHeaderColor });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chartErrors.length, normalizedRows, onCancel, onCommit, isChart, tableStyle, tableCellAlign, tableDensity, tableBorder, tableHeaderColor, chartOptions]);

  const updateCell = (rowIndex: number, columnIndex: number, value: string) => {
    setRows((current) => current.map((row, index) => {
      if (index !== rowIndex) return row;
      const next = [...row];
      while (next.length <= columnIndex) next.push('');
      next[columnIndex] = value;
      return next;
    }));
  };

  const addRow = () => setRows((current) => [...current, Array.from({ length: columnCount }, () => '')]);
  const removeRow = (index: number) => setRows((current) => current.length <= 1 ? current : current.filter((_, rowIndex) => rowIndex !== index));
  const addColumn = () => {
    if (isChart && !supportsMultipleSeries) return;
    setRows((current) => current.map((row) => [...row, '']));
  };
  const removeColumn = (index: number) => {
    if (columnCount <= 1 || (isChart && (!supportsMultipleSeries || index < 2))) return;
    setRows((current) => current.map((row) => row.filter((_, columnIndex) => columnIndex !== index)));
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>, rowIndex: number, columnIndex: number) => {
    const pasted = event.clipboardData.getData('text/plain');
    if (!pasted.includes('\t') && !pasted.includes('\n')) return;
    event.preventDefault();
    const matrix = pasted.replace(/\r/g, '').split('\n').filter((line, index, all) => line !== '' || index < all.length - 1).map((line) => line.split('\t'));
    if (isChart && (!supportsMultipleSeries && matrix.some((pasteRow) => pasteRow.length > 2) || (isXYChart && matrix.some((pasteRow) => pasteRow.length > 2)))) {
      setPasteNotice('Ce type de graphique accepte deux colonnes au maximum. Le collage n’a pas été appliqué.');
      return;
    }
    setPasteNotice('');
    setRows((current) => {
      const next = current.map((row) => [...row]);
      matrix.forEach((pasteRow, pasteRowIndex) => {
        const targetRow = rowIndex + pasteRowIndex;
        while (next.length <= targetRow) next.push(Array.from({ length: columnCount }, () => ''));
        pasteRow.forEach((value, pasteColumnIndex) => {
          const targetColumn = columnIndex + pasteColumnIndex;
          while (next[targetRow].length <= targetColumn) next[targetRow].push('');
          next[targetRow][targetColumn] = value;
        });
      });
      return next;
    });
  };

  const panel = isDark
    ? 'border-white/10 bg-[#17191f] text-[#e5e7eb]'
    : 'border-black/10 bg-white text-[#1f2937]';
  const input = isDark
    ? 'border-white/15 bg-[#22252d] text-white placeholder:text-white/35'
    : 'border-black/15 bg-white text-[#1f2937] placeholder:text-black/35';



  const commit = () => {
    if (chartErrors.length > 0 || normalizedRows.length === 0) return;
    onCommit(serializeTsvRows(normalizedRows), isChart ? chartOptions : { tableStyle, tableCellAlign, tableDensity, tableBorder, tableHeaderColor });
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6"
      role="presentation"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget && chartErrors.length === 0) commit();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="structured-data-title"
        className={`flex max-h-[min(82vh,760px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border shadow-2xl ${panel}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-current/10 px-4 py-3 sm:px-5">
          <div>
            <h2 id="structured-data-title" className="text-sm font-semibold">
              {isChart ? 'Modifier les données du graphique' : 'Modifier le tableau'}
            </h2>
            <p className="mt-1 text-xs opacity-65">
              {isChart ? (isXYChart ? 'Chaque ligne contient une coordonnée X et une coordonnée Y.' : supportsMultipleSeries ? 'Première colonne : catégorie. Chaque colonne suivante représente une série numérique.' : 'Chaque ligne représente une catégorie et sa valeur.') : 'Modifie les cellules directement. Tu peux aussi coller une plage depuis un tableur.'}
            </p>
          </div>
          <button type="button" onClick={onCancel} className="rounded-md px-2 py-1 text-sm opacity-70 hover:bg-current/10" aria-label="Fermer">✕</button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-5">
          {!isChart && (
            <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-current/10 p-3 sm:grid-cols-5">
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-65">Style d’en-tête</span>
                <select value={tableStyle} onChange={(event) => setTableStyle(event.target.value as NonNullable<CanvasElement['tableStyle']>)} className={`rounded-md border px-2 py-2 ${input}`}>
                  <option value="grid">Classique</option><option value="striped">Alterné</option><option value="minimal">Minimal</option><option value="bold">Contrasté</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-65">Alignement</span>
                <select value={tableCellAlign} onChange={(event) => setTableCellAlign(event.target.value as NonNullable<CanvasElement['tableCellAlign']>)} className={`rounded-md border px-2 py-2 ${input}`}>
                  <option value="left">Gauche</option><option value="center">Centré</option><option value="right">Droite</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-65">Densité</span>
                <select value={tableDensity} onChange={(event) => setTableDensity(event.target.value as NonNullable<CanvasElement['tableDensity']>)} className={`rounded-md border px-2 py-2 ${input}`}>
                  <option value="comfortable">Confortable</option><option value="compact">Compacte</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-65">Bordures</span>
                <select value={tableBorder} onChange={(event) => setTableBorder(event.target.value as NonNullable<CanvasElement['tableBorder']>)} className={`rounded-md border px-2 py-2 ${input}`}>
                  <option value="all">Toutes</option><option value="horizontal">Horizontales</option><option value="vertical">Verticales</option><option value="none">Aucune</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="opacity-65">Couleur d’en-tête</span>
                <input type="color" value={tableHeaderColor} onChange={(event) => setTableHeaderColor(event.target.value)} className="h-9 w-full cursor-pointer rounded-md border border-current/15 bg-transparent p-1" />
              </label>
            </div>
          )}
          {isChart && supportsMultipleSeries && (
            <div className="mb-4 grid gap-3 rounded-lg border border-current/10 p-3 sm:grid-cols-2">
              <div className="sm:col-span-2 text-xs font-semibold">Paramètres du graphique</div>
              {normalizedRows[0]?.slice(1).map((_, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input aria-label={`Nom de la série ${index + 1}`} value={seriesNames[index] ?? ''} onChange={(event) => setSeriesNames((current) => { const next = [...current]; next[index] = event.target.value; return next; })} placeholder={`Série ${index + 1}`} className={`min-w-0 flex-1 rounded-md border px-2 py-2 text-xs ${input}`} />
                  <input aria-label={`Couleur de la série ${index + 1}`} type="color" value={seriesColors[index] || ['#4DABF7','#CC5DE8','#51CF66','#FF922B','#F06595'][index % 5]} onChange={(event) => setSeriesColors((current) => { const next = [...current]; next[index] = event.target.value; return next; })} className="h-9 w-10 cursor-pointer rounded border border-current/15 bg-transparent p-1" />
                </div>
              ))}
              <label className="flex flex-col gap-1 text-xs">Titre de l’axe X<input value={chartXAxisLabel} onChange={(event) => setChartXAxisLabel(event.target.value)} maxLength={60} className={`rounded-md border px-2 py-2 ${input}`} /></label>
              <label className="flex flex-col gap-1 text-xs">Titre de l’axe Y<input value={chartYAxisLabel} onChange={(event) => setChartYAxisLabel(event.target.value)} maxLength={60} className={`rounded-md border px-2 py-2 ${input}`} /></label>
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" checked={chartShowLegend} onChange={(event) => setChartShowLegend(event.target.checked)} /> Afficher la légende</label>
            </div>
          )}
          {isChart && chartErrors.length === 0 && (
            <div className="mb-4 rounded-lg border border-current/10 p-3">
              <p className="mb-2 text-xs font-semibold">Aperçu en direct</p>
              <svg viewBox="0 0 420 240" className="h-48 w-full" role="img" aria-label="Aperçu du graphique">
                <ChartRenderer element={{ ...element, x: 0, y: 0, width: 420, height: 240, text: serializeTsvRows(normalizedRows), chartSeriesNames: chartOptions.chartSeriesNames, chartSeriesColors: chartOptions.chartSeriesColors, chartXAxisLabel, chartYAxisLabel, chartShowLegend }} theme={theme} />
              </svg>
            </div>
          )}
          <div className="overflow-x-auto rounded-lg border border-current/10">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={isDark ? 'bg-white/[0.06]' : 'bg-slate-50'}>
                  {Array.from({ length: columnCount }, (_, columnIndex) => (
                    <th key={columnIndex} className="min-w-36 border-b border-r border-current/10 px-2 py-2 font-medium last:border-r-0">
                      <div className="flex items-center justify-between gap-2">
                        <span>{isChart ? (columnIndex === 0 ? (isXYChart ? 'X' : 'Catégorie') : columnIndex === 1 ? (isXYChart ? 'Y' : 'Série 1') : `Série ${columnIndex}`) : `Colonne ${columnIndex + 1}`}</span>
                        {columnCount > 1 && (!isChart || (supportsMultipleSeries && columnIndex >= 2)) && (
                          <button type="button" onClick={() => removeColumn(columnIndex)} className="rounded px-1 opacity-55 hover:bg-red-500/10 hover:text-red-500" aria-label={`Supprimer la colonne ${columnIndex + 1}`}>×</button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="w-10 border-b border-current/10" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {normalizedRows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="group">
                    {row.map((value, columnIndex) => (
                      <td key={columnIndex} className="border-b border-r border-current/10 p-1 last:border-r-0">
                        <input
                          ref={rowIndex === 0 && columnIndex === 0 ? firstInputRef : undefined}
                          aria-label={`Ligne ${rowIndex + 1}, ${isChart ? (isXYChart ? (columnIndex === 0 ? 'coordonnée X' : 'coordonnée Y') : (columnIndex === 0 ? 'catégorie' : `valeur série ${columnIndex}`)) : `colonne ${columnIndex + 1}`}`}
                          type={isChart && (isXYChart || columnIndex > 0) ? 'number' : 'text'}
                          min={isChart && !isXYChart && columnIndex > 0 ? 0 : undefined}
                          step={isChart && (isXYChart || columnIndex > 0) ? 'any' : undefined}
                          value={value}
                          onChange={(event) => updateCell(rowIndex, columnIndex, event.target.value)}
                          onPaste={(event) => handlePaste(event, rowIndex, columnIndex)}
                          className={`w-full min-w-28 rounded-md border px-2 py-2 outline-none focus:border-[#4DA1FF] focus:ring-2 focus:ring-[#4DA1FF]/20 ${input}`}
                        />
                      </td>
                    ))}
                    <td className="border-b border-current/10 p-1 text-center">
                      <button type="button" onClick={() => removeRow(rowIndex)} disabled={normalizedRows.length <= 1} className="rounded px-2 py-1 opacity-45 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-15" aria-label={`Supprimer la ligne ${rowIndex + 1}`}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pasteNotice && <p role="alert" className="mt-3 text-xs text-amber-600 dark:text-amber-300">{pasteNotice}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={addRow} className="rounded-md border border-current/15 px-3 py-2 text-xs font-medium hover:bg-current/5">+ Ajouter une ligne</button>
            {(!isChart || supportsMultipleSeries) && <button type="button" onClick={addColumn} className="rounded-md border border-current/15 px-3 py-2 text-xs font-medium hover:bg-current/5">{isChart ? '+ Ajouter une série' : '+ Ajouter une colonne'}</button>}
          </div>

          {isChart && chartErrors.length > 0 && (
            <div role="alert" className="mt-4 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
              <p className="mb-1 font-semibold">Corrige ces données avant de valider :</p>
              <ul className="list-inside list-disc space-y-1">{chartErrors.map((error, index) => <li key={index}>{error}</li>)}</ul>
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-current/10 px-4 py-3 sm:px-5">
          <p className="text-[11px] opacity-55">Échap : annuler · Ctrl/Cmd + Entrée : valider</p>
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="rounded-md border border-current/15 px-3 py-2 text-xs font-medium hover:bg-current/5">Annuler</button>
            <button type="button" onClick={commit} disabled={chartErrors.length > 0 || normalizedRows.length === 0} className="rounded-md bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-40">Appliquer</button>
          </div>
        </footer>
      </section>
    </div>
  );
}
