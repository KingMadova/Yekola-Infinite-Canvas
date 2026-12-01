export function parseTsvRows(text: string, fallbackRows: string[][]): string[][] {
  if (!text.trim()) return fallbackRows.map((row) => [...row]);
  const lines = text.replace(/\r/g, '').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((line) => line.split('\t'));
}

export function serializeTsvRows(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.join('\t')).join('\n');
}

export type ChartKind = 'bar' | 'line' | 'area' | 'scatter' | 'pie' | 'donut' | 'radar' | 'quadrant';

export function validateChartRows(rows: readonly (readonly string[])[], chartKind: ChartKind = 'bar'): string[] {
  if (rows.length === 0) return ['Ajoute au moins une ligne de données.'];
  const isXY = chartKind === 'scatter' || chartKind === 'quadrant';
  return rows.flatMap((row, index) => {
    if (row.length > 2) return [`Ligne ${index + 1} : supprime les colonnes supplémentaires ; un graphique utilise deux colonnes.`];
    const first = (row[0] ?? '').trim();
    const second = (row[1] ?? '').trim();
    if (!first || !second) return [`Ligne ${index + 1} : les deux valeurs sont obligatoires.`];
    if (!Number.isFinite(Number(first)) || !Number.isFinite(Number(second))) {
      return [isXY ? `Ligne ${index + 1} : X et Y doivent être des nombres valides.` : `Ligne ${index + 1} : entre une valeur numérique valide.`];
    }
    if (!isXY && Number(second) < 0) return [`Ligne ${index + 1} : les valeurs négatives ne sont pas prises en charge.`];
    return [];
  });
}
