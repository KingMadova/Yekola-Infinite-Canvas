export interface InlineTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
}

/** Parse a deliberately small, safe Markdown subset for SVG text rendering. */
export function parseInlineMarkdown(value: string): InlineTextRun[] {
  const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|`[^`]+`)/g;
  const runs: InlineTextRun[] = [];
  let cursor = 0;

  for (const match of value.matchAll(tokenPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (index > cursor) runs.push({ text: value.slice(cursor, index) });

    if (token.startsWith('**')) {
      runs.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('__')) {
      runs.push({ text: token.slice(2, -2), underline: true });
    } else if (token.startsWith('~~')) {
      runs.push({ text: token.slice(2, -2), strikethrough: true });
    } else if (token.startsWith('`')) {
      runs.push({ text: token.slice(1, -1), code: true });
    } else {
      runs.push({ text: token.slice(1, -1), italic: true });
    }
    cursor = index + token.length;
  }

  if (cursor < value.length || runs.length === 0) {
    runs.push({ text: value.slice(cursor) });
  }
  return runs;
}

/** Return only safe external HTTP(S) links for SVG anchors. */
export function getSafeExternalUrl(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
