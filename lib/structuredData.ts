export function parseTsvRows(text: string, fallbackRows: string[][]): string[][] {
  if (!text.trim()) return fallbackRows.map((row) => [...row]);
  const lines = text.replace(/\r/g, '').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((line) => line.split('\t'));
}

export function serializeTsvRows(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.join('\t')).join('\n');
}

export function validateChartRows(rows: readonly (readonly string[])[]): string[] {
  if (rows.length === 0) return ['Ajoute au moins une ligne de données.'];
  return rows.flatMap((row, index) => {
    if (row.length > 2) return [`Ligne ${index + 1} : supprime les colonnes supplémentaires ; un graphique utilise deux colonnes.`];
    const label = (row[0] ?? '').trim();
    const rawValue = (row[1] ?? '').trim();
    if (!label) return [`Ligne ${index + 1} : le libellé est obligatoire.`];
    if (!rawValue || !Number.isFinite(Number(rawValue))) {
      return [`Ligne ${index + 1} : entre une valeur numérique valide.`];
    }
    if (Number(rawValue) < 0) {
      return [`Ligne ${index + 1} : les valeurs négatives ne sont pas prises en charge.`];
    }
    return [];
  });
}
