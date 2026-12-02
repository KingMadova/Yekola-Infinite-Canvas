const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const MAX_SVG_BYTES = 512 * 1024;

const ALLOWED_ELEMENTS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline',
  'polygon', 'defs', 'lineargradient', 'radialgradient', 'stop',
  'clippath', 'mask', 'marker', 'title', 'desc', 'text', 'tspan',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'xmlns', 'viewbox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-opacity',
  'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap',
  'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-opacity', 'opacity', 'transform',
  'preserveaspectratio', 'id', 'offset', 'stop-color', 'stop-opacity',
  'gradientunits', 'gradienttransform', 'spreadmethod', 'fx', 'fy',
  'clip-path', 'clippathunits', 'mask', 'maskunits', 'maskcontentunits',
  'markerwidth', 'markerheight', 'markerunits', 'refx', 'refy',
  'orient', 'font-size', 'font-family', 'font-weight', 'text-anchor',
  'dominant-baseline', 'letter-spacing',
]);

/**
 * Parse and rebuild SVG using a strict element/attribute allowlist.
 * No scripts, event handlers, stylesheets, foreign objects, external URLs,
 * embedded images, or non-local references are retained.
 */
export function sanitizeSvgMarkup(source: string): string | null {
  if (typeof source !== 'string' || source.length === 0 || source.length > MAX_SVG_BYTES) {
    return null;
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) return null;
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    return null;
  }

  try {
    const document = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (document.querySelector('parsererror')) return null;
    const root = document.documentElement;
    if (!root || root.localName.toLowerCase() !== 'svg') return null;
    if (root.namespaceURI && root.namespaceURI !== SVG_NAMESPACE) return null;

    const viewBox = root.getAttribute('viewBox');
    if (viewBox) {
      const values = viewBox.trim().split(/[ ,]+/).map(Number);
      if (values.length !== 4 || !values.every(Number.isFinite) || values[2] <= 0 || values[3] <= 0) {
        return null;
      }
    } else {
      const width = Number.parseFloat(root.getAttribute('width') ?? '');
      const height = Number.parseFloat(root.getAttribute('height') ?? '');
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return null;
      }
      root.setAttribute('viewBox', `0 0 ${width} ${height}`);
    }

    root.setAttribute('xmlns', SVG_NAMESPACE);

    const cleanNode = (node: Element): void => {
      // Sanitize the root and every descendant; root-level onload/style/href
      // attributes are just as dangerous as attributes on nested elements.
      for (const attribute of Array.from(node.attributes)) {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        const isSvgNamespace = name === 'xmlns' && value === SVG_NAMESPACE;
        const hasUnsafeUrl = /(?:javascript|data|https?|file|blob):/i.test(value);
        const hasUnsafeReference =
          /url\s*\(/i.test(value) && !/^url\(\s*#[\w.-]+\s*\)$/i.test(value);
        if (
          !ALLOWED_ATTRIBUTES.has(name) ||
          name.startsWith('on') ||
          (!isSvgNamespace && hasUnsafeUrl) ||
          hasUnsafeReference ||
          name === 'href' ||
          name === 'xlink:href'
        ) {
          node.removeAttribute(attribute.name);
        }
      }

      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === 1) {
          const element = child as Element;
          const tag = element.localName.toLowerCase();
          if (!ALLOWED_ELEMENTS.has(tag) || (element.namespaceURI && element.namespaceURI !== SVG_NAMESPACE)) {
            node.removeChild(element);
            continue;
          }

          cleanNode(element);
        } else if (child.nodeType !== 3) {
          // Remove comments, processing instructions, CDATA and other node types.
          node.removeChild(child);
        }
      }
    };

    cleanNode(root);
    return new XMLSerializer().serializeToString(root);
  } catch {
    return null;
  }
}

export function svgMarkupToDataUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

/** Apply a single tint to an imported monochrome SVG without changing its geometry. */
export function tintSvgMarkup(source: string, color: string): string {
  const safeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#1F2937';
  const sanitized = sanitizeSvgMarkup(source);
  if (!sanitized) return '';

  return sanitized.replace(
    /<(svg|g|path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*)>/gi,
    (_match, elementName: string, rawAttributes: string) => {
      // Keep the XML self-closing marker at the end of the tag. Appending
      // attributes after "/" creates invalid markup such as <path ... / fill="...">.
      const selfClosing = /\/\s*$/.test(rawAttributes);
      let attributes = selfClosing
        ? rawAttributes.replace(/\/\s*$/, '')
        : rawAttributes;

      const fillMatch = attributes.match(/\bfill\s*=\s*(["'])(.*?)\1/i);
      if (fillMatch && !/^(none|transparent)$/i.test(fillMatch[2])) {
        attributes = attributes.replace(fillMatch[0], 'fill="' + safeColor + '"');
      } else if (!fillMatch && !/\bstroke\s*=/i.test(attributes)) {
        attributes += ' fill="' + safeColor + '"';
      }

      const strokeMatch = attributes.match(/\bstroke\s*=\s*(["'])(.*?)\1/i);
      if (strokeMatch && !/^(none|transparent)$/i.test(strokeMatch[2])) {
        attributes = attributes.replace(strokeMatch[0], 'stroke="' + safeColor + '"');
      }

      return '<' + elementName + attributes + (selfClosing ? ' /' : '') + '>';
    }
  );
}
