import { blobToDataUrl, prepareElementsForJsonExport } from '@/services/storageService';
import { getGroupBounds } from './geometry';
import { CanvasDocument, THEME_TOKENS } from '@/types/canvas';

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '') || 'koboyo-canvas'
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

async function buildStandaloneSvgMarkup(
  svgElement: SVGSVGElement,
  doc: CanvasDocument
): Promise<{
  markup: string;
  width: number;
  height: number;
}> {
  const bounds = getGroupBounds(doc.elements);
  const pad = 48;
  const minX = bounds ? bounds.x - pad : 0;
  const minY = bounds ? bounds.y - pad : 0;
  const width = bounds ? Math.max(400, Math.ceil(bounds.width + pad * 2)) : 800;
  const height = bounds ? Math.max(300, Math.ceil(bounds.height + pad * 2)) : 600;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((node) => node.remove());

  const worldGroup = clone.querySelector('[data-world-group="true"]');
  if (worldGroup) {
    worldGroup.removeAttribute('transform');
  }

  await inlineBlobImages(clone);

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

export async function exportCanvasAsPng(
  svgElement: SVGSVGElement | null,
  doc: CanvasDocument
): Promise<void> {
  if (!svgElement) return;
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
