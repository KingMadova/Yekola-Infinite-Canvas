export interface InlineTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  href?: string;
}

/** Parse a deliberately small, safe Markdown subset for SVG text rendering. */
export function parseInlineMarkdown(value: string): InlineTextRun[] {
  const tokenPattern = /(\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|`[^`]+`)/g;
  const runs: InlineTextRun[] = [];
  let cursor = 0;

  for (const match of value.matchAll(tokenPattern)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (index > cursor) runs.push({ text: value.slice(cursor, index) });

    if (token.startsWith('[')) {
      const separator = token.indexOf('](');
      const label = token.slice(1, separator);
      const href = getSafeExternalUrl(token.slice(separator + 2, -1));
      runs.push(href ? { text: label, href } : { text: token });
    } else if (token.startsWith('**')) {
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


/**
 * Normalize common share URLs to embeddable URLs while rejecting non-HTTP schemes.
 * Generic HTTP(S) URLs are allowed in sandboxed iframes; offline availability is not guaranteed.
 */
export function getSafeEmbedUrl(value?: string): string | undefined {
  const safeUrl = getSafeExternalUrl(value);
  if (!safeUrl) return undefined;

  try {
    const parsed = new URL(safeUrl);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (hostname === 'youtu.be' || hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      const videoId =
        hostname === 'youtu.be'
          ? parsed.pathname.split('/').filter(Boolean)[0]
          : parsed.searchParams.get('v') ??
            parsed.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
      if (!videoId || !/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) return undefined;
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }

    if ((hostname === 'google.com' || hostname === 'maps.google.com') && parsed.pathname.startsWith('/maps')) {
      parsed.protocol = 'https:';
      parsed.searchParams.set('output', 'embed');
      return parsed.href;
    }

    return parsed.href;
  } catch {
    return undefined;
  }
}
