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
  if (chartKind === 'radar' && rows.length < 3) return ['Un graphique radar nécessite au moins trois dimensions.'];
  const errors = rows.flatMap((row, index) => {
    if (row.length > 2) return [`Ligne ${index + 1} : supprime les colonnes supplémentaires ; un graphique utilise deux colonnes.`];
    const first = (row[0] ?? '').trim();
    const second = (row[1] ?? '').trim();
    if (isXY && (!first || !second)) return [`Ligne ${index + 1} : les coordonnées X et Y sont obligatoires.`];
    if (!isXY && !first) return [`Ligne ${index + 1} : le libellé est obligatoire.`];
    if (!second) return [`Ligne ${index + 1} : entre une valeur numérique valide.`];
    if (isXY && (!Number.isFinite(Number(first)) || !Number.isFinite(Number(second)))) {
      return [`Ligne ${index + 1} : X et Y doivent être des nombres valides.`];
    }
    if (!Number.isFinite(Number(second))) {
      return [`Ligne ${index + 1} : entre une valeur numérique valide.`];
    }
    if (!isXY && Number(second) < 0) return [`Ligne ${index + 1} : les valeurs négatives ne sont pas prises en charge.`];
    return [];
  });
  if (errors.length === 0 && (chartKind === 'pie' || chartKind === 'donut') && rows.reduce((sum, row) => sum + Number(row[1]), 0) <= 0) {
    return ['La somme des valeurs doit être supérieure à zéro.'];
  }
  return errors;
}
