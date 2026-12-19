import { blobToDataUrl, prepareElementsForJsonExport } from '@/services/storageService';
import { getElementBounds, getGroupBounds } from './geometry';
import { BoardRecord, CanvasDocument, THEME_TOKENS, ThemeMode } from '@/types/canvas';

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '') || 'yekola-canvas'
  );
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


export async function exportProjectAsYekola(
  boards: BoardRecord[],
  activeBoardId: string | null,
  preferences: { theme: ThemeMode; showGrid: boolean }
): Promise<void> {
  const projectBoards = await Promise.all(
    boards.map(async (board) => ({
      ...board,
      elements: await prepareElementsForJsonExport(board.id, board.elements),
    }))
  );

  const payload = {
    format: 'yekola-project',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    activeBoardId,
    preferences,
    boards: projectBoards,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/vnd.yekola.project+json;charset=utf-8' });
  downloadBlob('yekola-project.yekola', blob);
}

export async function exportDocumentAsJson(
  boardId: string | undefined,
  doc: CanvasDocument
): Promise<void> {
  const elements = boardId
    ? await prepareElementsForJsonExport(boardId, doc.elements)
    : doc.elements;
  const payload: CanvasDocument = {
    ...doc,
    elements,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  downloadBlob(`${slugifyTitle(doc.title)}.json`, blob);
}

async function inlineBlobImages(clone: SVGSVGElement): Promise<void> {
  const imageNodes = Array.from(clone.querySelectorAll('image'));
  await Promise.all(
    imageNodes.map(async (node) => {
      const href =
        node.getAttribute('href') ||
        node.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (!href || !href.startsWith('blob:')) return;
      try {
        const res = await fetch(href);
        const blob = await res.blob();
        const dataUrl = await blobToDataUrl(blob);
        if (dataUrl) {
          node.setAttribute('href', dataUrl);
        }
      } catch {
        // Keep original href if conversion fails
      }
    })
  );
}

const fontDataUrlCache = new Map<string, Promise<string | null>>();

function normalizeFontFamilyName(raw: string): string {
  return raw.replace(/['"]/g, '').trim().toLowerCase();
}

function parseUnicodeRangeToken(token: string): [number, number] | null {
  const cleaned = token.trim().replace(/^U\+/i, '');
  if (!cleaned) return null;
  if (cleaned.includes('-')) {
    const [startHex, endHex] = cleaned.split('-');
    const start = Number.parseInt(startHex, 16);
    const end = Number.parseInt(endHex, 16);
    if (Number.isNaN(start) || Number.isNaN(end)) return null;
    return [start, end];
  }
  if (cleaned.includes('?')) {
    const start = Number.parseInt(cleaned.replace(/\?/g, '0'), 16);
    const end = Number.parseInt(cleaned.replace(/\?/g, 'f'), 16);
    if (Number.isNaN(start) || Number.isNaN(end)) return null;
    return [start, end];
  }
  const single = Number.parseInt(cleaned, 16);
  if (Number.isNaN(single)) return null;
  return [single, single];
}

function unicodeRangeMatchesCodePoints(unicodeRange: string, codePoints: number[]): boolean {
  if (!unicodeRange.trim() || codePoints.length === 0) return true;
  const ranges = unicodeRange
    .split(',')
    .map(parseUnicodeRangeToken)
    .filter((r): r is [number, number] => r !== null);
  if (ranges.length === 0) return true;

  for (const cp of codePoints) {
    for (const [start, end] of ranges) {
      if (cp >= start && cp <= end) return true;
    }
  }
  return false;
}

function extractPreferredFontSource(
  srcValue: string,
  baseHref: string
): { resolvedUrl: string; format: string } | null {
  const candidates: { resolvedUrl: string; format: string; priority: number }[] = [];
  const regex = /url\(\s*['"]?([^'")]+)['"]?\s*\)(?:\s*format\(\s*['"]?([^'")]+)['"]?\s*\))?/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(srcValue)) !== null) {
    const rawUrl = match[1]?.trim();
    if (!rawUrl) continue;
    const explicitFormat = match[2]?.toLowerCase() ?? '';
    let resolvedUrl = rawUrl;

    if (!rawUrl.startsWith('data:')) {
      try {
        const parsed = new URL(rawUrl, baseHref);
        // Offline-first guard: only resolve same-origin local/SW-cached fonts, never external CDNs
        if (typeof window !== 'undefined' && parsed.origin !== window.location.origin) {
          continue;
        }
        resolvedUrl = parsed.toString();
      } catch {
        continue;
      }
    }

    const isWoff2 = explicitFormat === 'woff2' || /\.woff2(\?|$)/i.test(rawUrl);
    const isWoff = explicitFormat === 'woff' || /\.woff(\?|$)/i.test(rawUrl);
    const format = isWoff2 ? 'woff2' : isWoff ? 'woff' : explicitFormat || 'woff2';
    const priority = rawUrl.startsWith('data:') ? 3 : isWoff2 ? 2 : isWoff ? 1 : 0;
    candidates.push({ resolvedUrl, format, priority });
  }

  candidates.sort((a, b) => b.priority - a.priority);
  return candidates[0] ?? null;
}

async function fetchFontAsDataUrl(url: string): Promise<string | null> {
  if (url.startsWith('data:')) return url;
  const cached = fontDataUrlCache.get(url);
  if (cached) return cached;

  const task = (async () => {
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      return dataUrl || null;
    } catch {
      return null;
    }
  })();

  fontDataUrlCache.set(url, task);
  return task;
}

function collectFontFaceRulesFromRuleList(
  rules: CSSRuleList,
  baseHref: string,
  out: { rule: CSSFontFaceRule; baseHref: string }[]
): void {
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (typeof CSSFontFaceRule !== 'undefined' && rule instanceof CSSFontFaceRule) {
      out.push({ rule, baseHref });
    } else if ('cssRules' in rule) {
      try {
        const nested = (rule as CSSGroupingRule).cssRules;
        if (nested) {
          collectFontFaceRulesFromRuleList(nested, baseHref, out);
        }
      } catch {
        // Ignore restricted grouping rules
      }
    }
  }
}

async function buildEmbeddedFontCss(doc: CanvasDocument): Promise<string> {
  if (typeof document === 'undefined') return '';

  const textChunks: string[] = [];
  const usedFamilies = new Set<string>();

  for (const el of doc.elements) {
    if (el.text && el.text.trim().length > 0) {
      textChunks.push(el.text);
      usedFamilies.add(normalizeFontFamilyName(el.fontFamily || 'Balsamiq Sans'));
    }
  }

  if (usedFamilies.size === 0 || textChunks.length === 0) {
    return '';
  }

  const allText = textChunks.join('');
  const codePoints = Array.from(allText)
    .map((ch) => ch.codePointAt(0))
    .filter((cp): cp is number => cp !== undefined);

  const fontFaceRules: { rule: CSSFontFaceRule; baseHref: string }[] = [];
  for (let i = 0; i < document.styleSheets.length; i++) {
    const sheet = document.styleSheets[i];
    try {
      const baseHref = sheet.href || window.location.href;
      if (sheet.href) {
        const parsed = new URL(sheet.href, window.location.href);
        if (parsed.origin !== window.location.origin) continue;
      }
      if (sheet.cssRules) {
        collectFontFaceRulesFromRuleList(sheet.cssRules, baseHref, fontFaceRules);
      }
    } catch {
      // Skip stylesheets that do not allow cssRules access
    }
  }

  const resolvedCssBlocks = await Promise.all(
    fontFaceRules.map(async ({ rule, baseHref }) => {
      const style = rule.style;
      const familyRaw = style.getPropertyValue('font-family');
      if (!familyRaw || !usedFamilies.has(normalizeFontFamilyName(familyRaw))) {
        return null;
      }

      const unicodeRange = style.getPropertyValue('unicode-range');
      if (unicodeRange && !unicodeRangeMatchesCodePoints(unicodeRange, codePoints)) {
        return null;
      }

      const srcValue = style.getPropertyValue('src');
      const source = extractPreferredFontSource(srcValue, baseHref);
      if (!source) return null;

      const dataUrl = await fetchFontAsDataUrl(source.resolvedUrl);
      if (!dataUrl) return null;

      const fontStyle = style.getPropertyValue('font-style') || 'normal';
      const fontWeight = style.getPropertyValue('font-weight') || '400';
      const unicodeLine = unicodeRange ? `\n  unicode-range: ${unicodeRange};` : '';

      return `@font-face {\n  font-family: ${familyRaw};\n  font-style: ${fontStyle};\n  font-weight: ${fontWeight};\n  src: url("${dataUrl}") format("${source.format}");${unicodeLine}\n}`;
    })
  );

  return resolvedCssBlocks.filter((block): block is string => Boolean(block)).join('\n');
}

async function buildStandaloneSvgMarkup(
  svgElement: SVGSVGElement,
  doc: CanvasDocument,
  regionBounds?: { x: number; y: number; width: number; height: number }
): Promise<{
  markup: string;
  width: number;
  height: number;
}> {
  const bounds = regionBounds ?? getGroupBounds(doc.elements);
  const pad = regionBounds ? 0 : 48;
  const minX = bounds ? bounds.x - pad : 0;
  const minY = bounds ? bounds.y - pad : 0;
  const width = bounds ? Math.max(regionBounds ? 1 : 400, Math.ceil(bounds.width + pad * 2)) : 800;
  const height = bounds ? Math.max(regionBounds ? 1 : 300, Math.ceil(bounds.height + pad * 2)) : 600;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((node) => node.remove());

  const worldGroup = clone.querySelector('[data-world-group="true"]');
  if (worldGroup) {
    worldGroup.removeAttribute('transform');
  }

  const [, embeddedFontCss] = await Promise.all([
    inlineBlobImages(clone),
    buildEmbeddedFontCss(doc),
  ]);

  if (embeddedFontCss) {
    const svgNs = 'http://www.w3.org/2000/svg';
    let defs = clone.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS(svgNs, 'defs');
      clone.insertBefore(defs, clone.firstChild);
    }
    const styleEl = document.createElementNS(svgNs, 'style');
    styleEl.setAttribute('type', 'text/css');
    styleEl.textContent = embeddedFontCss;
    defs.appendChild(styleEl);
  }

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('viewBox', `${minX} ${minY} ${width} ${height}`);

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', String(minX));
  bgRect.setAttribute('y', String(minY));
  bgRect.setAttribute('width', String(width));
  bgRect.setAttribute('height', String(height));
  bgRect.setAttribute('fill', THEME_TOKENS[doc.theme].canvasBg);
  clone.insertBefore(bgRect, clone.firstChild);

  const serializer = new XMLSerializer();
  const markup = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  return { markup, width, height };
}

export async function exportCanvasAsSvg(
  svgElement: SVGSVGElement | null,
  doc: CanvasDocument
): Promise<void> {
  if (!svgElement) return;
  const { markup } = await buildStandaloneSvgMarkup(svgElement, doc);
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(`${slugifyTitle(doc.title)}.svg`, blob);
}

export async function exportCanvasRegionAsJson(
  boardId: string,
  doc: CanvasDocument,
  regionBounds: { x: number; y: number; width: number; height: number }
): Promise<void> {
  const intersects = (a: { x: number; y: number; width: number; height: number }) =>
    a.x <= regionBounds.x + regionBounds.width &&
    a.x + a.width >= regionBounds.x &&
    a.y <= regionBounds.y + regionBounds.height &&
    a.y + a.height >= regionBounds.y;

  const selectedElements = doc.elements.filter((element) => intersects(getElementBounds(element)));
  if (selectedElements.length === 0) return;

  const elements = await prepareElementsForJsonExport(boardId, selectedElements);
  const payload: CanvasDocument = {
    ...doc,
    title: `${doc.title} - zone`,
    showGrid: false,
    viewport: {
      panX: 48 - regionBounds.x,
      panY: 48 - regionBounds.y,
      zoom: 1,
    },
    elements,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  downloadBlob(`${slugifyTitle(doc.title)}-zone.json`, blob);
}

export async function exportCanvasRegionAsPng(
  svgElement: SVGSVGElement | null,
  doc: CanvasDocument,
  regionBounds: { x: number; y: number; width: number; height: number }
): Promise<void> {
  if (!svgElement || regionBounds.width <= 0 || regionBounds.height <= 0) return;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { markup, width, height } = await buildStandaloneSvgMarkup(svgElement, doc, regionBounds);
  const svgBlob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = THEME_TOKENS[doc.theme].canvasBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
    if (pngBlob) {
      downloadBlob(`${slugifyTitle(doc.title)}-zone.png`, pngBlob);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportCanvasAsPng(
  svgElement: SVGSVGElement | null,
  doc: CanvasDocument
): Promise<void> {
  if (!svgElement) return;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const { markup, width, height } = await buildStandaloneSvgMarkup(svgElement, doc);
  const svgBlob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }

    const scale = 2; // High-DPI export
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = THEME_TOKENS[doc.theme].canvasBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (pngBlob) {
      downloadBlob(`${slugifyTitle(doc.title)}.png`, pngBlob);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
