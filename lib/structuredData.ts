import type { ChartKind } from '@/types/canvas';

export function parseTsvRows(text: string, fallbackRows: string[][]): string[][] {
  if (!text.trim()) return fallbackRows.map((row) => [...row]);
  const lines = text.replace(/\r/g, '').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((line) => line.split('\t'));
}

export function serializeTsvRows(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.join('\t')).join('\n');
}

export function validateChartRows(rows: readonly (readonly string[])[], chartKind: ChartKind = 'bar'): string[] {
  if (rows.length === 0) return ['Ajoute au moins une ligne de données.'];
  const isXY = chartKind === 'scatter' || chartKind === 'quadrant';
  const supportsMultipleSeries = chartKind === 'bar' || chartKind === 'line' || chartKind === 'area';
  if (chartKind === 'radar' && rows.length < 3) return ['Un graphique radar nécessite au moins trois dimensions.'];
  const errors = rows.flatMap((row, index) => {
    if (row.length > 2 && !supportsMultipleSeries) return [`Ligne ${index + 1} : ce type de graphique accepte deux colonnes au maximum.`];
    const first = (row[0] ?? '').trim();
    if (isXY && (!first || !(row[1] ?? '').trim())) return [`Ligne ${index + 1} : les coordonnées X et Y sont obligatoires.`];
    if (!isXY && !first) return [`Ligne ${index + 1} : le libellé est obligatoire.`];
    const values = row.slice(1);
    if (values.length === 0 || values.some((value) => !value.trim())) return [`Ligne ${index + 1} : toutes les séries doivent avoir une valeur.`];
    if (isXY && (!Number.isFinite(Number(first)) || !Number.isFinite(Number(values[0])))) {
      return [`Ligne ${index + 1} : X et Y doivent être des nombres valides.`];
    }
    if (values.some((value) => !Number.isFinite(Number(value)))) {
      return [`Ligne ${index + 1} : toutes les valeurs des séries doivent être numériques.`];
    }
    if (!isXY && values.some((value) => Number(value) < 0)) {
      return [`Ligne ${index + 1} : les valeurs négatives ne sont pas prises en charge.`];
    }
    return [];
  });
  if (errors.length === 0 && (chartKind === 'pie' || chartKind === 'donut') && rows.reduce((sum, row) => sum + Number(row[1]), 0) <= 0) {
    return ['La somme des valeurs doit être supérieure à zéro.'];
  }
  return errors;
}
