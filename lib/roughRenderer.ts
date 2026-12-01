import rough from 'roughjs';
import type { Options as RoughOptions, Drawable } from 'roughjs/bin/core';
import {
  getConnectorEndpoints,
  getConnectorPolyline,
  resolveFillColor,
  resolveStrokeColor,
} from './geometry';
import { CanvasElement, Point, ThemeMode } from './types';

export interface RenderedPathSpec {
  d: string;
  stroke: string;
  strokeWidth: number;
  fill: string;
  strokeDasharray?: string;
}

export interface RoughRenderResult {
  paths: RenderedPathSpec[];
  polyline?: Point[];
}

export interface RoughCacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
}

const generator = rough.generator();
const DEFAULT_MAX_CACHE_ENTRIES = 2000;
let maxCacheEntries = DEFAULT_MAX_CACHE_ENTRIES;
const roughCache = new Map<string, RoughRenderResult>();
const pointsKeyCache = new WeakMap<Point[], string>();
let cacheHits = 0;
let cacheMisses = 0;

export function getRoughCacheStats(): RoughCacheStats {
  return {
    size: roughCache.size,
    maxEntries: maxCacheEntries,
    hits: cacheHits,
    misses: cacheMisses,
  };
}

export function resetRoughCacheStats(): void {
  cacheHits = 0;
  cacheMisses = 0;
}

export function clearRoughCache(): void {
  roughCache.clear();
}

export function setRoughCacheLimit(limit: number): void {
  const normalized = Math.max(1, Math.floor(limit));
  maxCacheEntries = normalized;
  while (roughCache.size > maxCacheEntries) {
    const oldestKey = roughCache.keys().next().value;
    if (oldestKey === undefined) break;
    roughCache.delete(oldestKey);
  }
}

function getPointsSignature(points: Point[]): string {
  const cached = pointsKeyCache.get(points);
  if (cached !== undefined) return cached;
  let sig = '';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    sig += `${i > 0 ? ';' : ''}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }
  pointsKeyCache.set(points, sig);
  return sig;
}

function getFromLru(key: string): RoughRenderResult | undefined {
  const hit = roughCache.get(key);
  if (!hit) return undefined;
  // Promote to most-recently-used position
  roughCache.delete(key);
  roughCache.set(key, hit);
  cacheHits += 1;
  return hit;
}

function putInLru(key: string, value: RoughRenderResult): RoughRenderResult {
  cacheMisses += 1;
  if (roughCache.has(key)) {
    roughCache.delete(key);
  } else if (roughCache.size >= maxCacheEntries) {
    const oldestKey = roughCache.keys().next().value;
    if (oldestKey !== undefined) {
      roughCache.delete(oldestKey);
    }
  }
  roughCache.set(key, value);
  return value;
}

function getDashArray(strokeStyle: CanvasElement['strokeStyle'], strokeWidth: number): string | undefined {
  if (strokeStyle === 'dotted') {
    return `1 ${Math.max(5, strokeWidth * 2.4)}`;
  }
  if (strokeStyle === 'dashed') {
    return `${Math.max(8, strokeWidth * 3.5)} ${Math.max(6, strokeWidth * 2.5)}`;
  }
  return undefined;
}

function drawableToSpecs(
  drawable: Drawable,
  stroke: string,
  strokeWidth: number,
  fill: string | null,
  dashArray?: string
): RenderedPathSpec[] {
  const ops = generator.toPaths(drawable);
  return ops.map((op, idx) => {
    const setType = drawable.sets[idx]?.type;
    const isFillOp = setType === 'fillPath' || (op.fill && op.fill !== 'none');
    const isHachure = setType === 'fillSketch';
    if (isHachure) {
      return {
        d: op.d,
        stroke: fill || op.stroke || stroke,
        strokeWidth: op.strokeWidth || 1.3,
        fill: 'none',
      };
    }
    return {
      d: op.d,
      stroke: isFillOp ? 'none' : op.stroke === 'none' ? 'none' : stroke,
      strokeWidth: isFillOp ? 0 : op.strokeWidth || strokeWidth,
      fill: isFillOp ? fill || op.fill || 'none' : 'none',
      strokeDasharray: isFillOp ? undefined : dashArray,
    };
  });
}

function buildArrowHeadSpecs(
  tip: Point,
  from: Point,
  stroke: string,
  strokeWidth: number,
  seed: number,
  baseOpts: RoughOptions
): RenderedPathSpec[] {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const arrowLen = Math.max(11, strokeWidth * 4.2);
  const spread = Math.PI / 6.5;

  const leftWing: Point = {
    x: tip.x - arrowLen * Math.cos(angle - spread),
    y: tip.y - arrowLen * Math.sin(angle - spread),
  };
  const rightWing: Point = {
    x: tip.x - arrowLen * Math.cos(angle + spread),
    y: tip.y - arrowLen * Math.sin(angle + spread),
  };

  const arrowDrawable = generator.linearPath(
    [
      [leftWing.x, leftWing.y],
      [tip.x, tip.y],
      [rightWing.x, rightWing.y],
    ],
    {
      ...baseOpts,
      seed,
      fill: undefined,
      roughness: 0.75,
    }
  );
  return drawableToSpecs(arrowDrawable, stroke, strokeWidth, null);
}

function buildCloudPath(w: number, h: number): string {
  return [
    `M ${w * 0.25} ${h * 0.78}`,
    `C ${w * 0.08} ${h * 0.78}, ${w * 0.04} ${h * 0.56}, ${w * 0.16} ${h * 0.46}`,
    `C ${w * 0.12} ${h * 0.25}, ${w * 0.30} ${h * 0.14}, ${w * 0.45} ${h * 0.22}`,
    `C ${w * 0.54} ${h * 0.08}, ${w * 0.76} ${h * 0.12}, ${w * 0.80} ${h * 0.32}`,
    `C ${w * 0.94} ${h * 0.36}, ${w * 0.96} ${h * 0.62}, ${w * 0.84} ${h * 0.74}`,
    `C ${w * 0.82} ${h * 0.82}, ${w * 0.68} ${h * 0.84}, ${w * 0.55} ${h * 0.80}`,
    `C ${w * 0.44} ${h * 0.84}, ${w * 0.33} ${h * 0.82}, ${w * 0.25} ${h * 0.78} Z`,
  ].join(' ');
}

function buildStarPoints(w: number, h: number): [number, number][] {
  const cx = w / 2;
  const cy = h / 2;
  const rxOuter = w * 0.48;
  const ryOuter = h * 0.48;
  const rxInner = w * 0.21;
  const ryInner = h * 0.21;
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rx = i % 2 === 0 ? rxOuter : rxInner;
    const ry = i % 2 === 0 ? ryOuter : ryInner;
    pts.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return pts;
}

function buildRegularPolygonPoints(w: number, h: number, sides: number): [number, number][] {
  const points: [number, number][] = [];
  const radiusX = w * 0.47;
  const radiusY = h * 0.47;
  for (let i = 0; i < sides; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / sides;
    points.push([w / 2 + Math.cos(angle) * radiusX, h / 2 + Math.sin(angle) * radiusY]);
  }
  return points;
}

function buildHeartPath(w: number, h: number): string {
  return [
    `M ${w / 2} ${h * 0.9}`,
    `C ${w * 0.38} ${h * 0.79}, ${w * 0.04} ${h * 0.54}, ${w * 0.08} ${h * 0.29}`,
    `C ${w * 0.12} ${h * 0.02}, ${w * 0.42} ${h * 0.02}, ${w / 2} ${h * 0.27}`,
    `C ${w * 0.58} ${h * 0.02}, ${w * 0.88} ${h * 0.02}, ${w * 0.92} ${h * 0.29}`,
    `C ${w * 0.96} ${h * 0.54}, ${w * 0.62} ${h * 0.79}, ${w / 2} ${h * 0.9} Z`,
  ].join(' ');
}

function buildCrossPoints(w: number, h: number, thickness = 0.34): [number, number][] {
  const x = w * thickness;
  const y = h * thickness;
  return [
    [x, 0], [w - x, 0], [w - x, y], [w, y], [w, h - y],
    [w - x, h - y], [w - x, h], [x, h], [x, h - y], [0, h - y],
    [0, y], [x, y],
  ];
}

function buildSpeechBubblePath(w: number, h: number): string {
  const r = Math.min(18, w * 0.14, h * 0.18);
  const bodyH = h * 0.78;
  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `Q ${w} 0 ${w} ${r}`,
    `L ${w} ${bodyH - r}`,
    `Q ${w} ${bodyH} ${w - r} ${bodyH}`,
    `L ${w * 0.38} ${bodyH}`,
    `L ${w * 0.18} ${h}`,
    `L ${w * 0.22} ${bodyH}`,
    `L ${r} ${bodyH}`,
    `Q 0 ${bodyH} 0 ${bodyH - r}`,
    `L 0 ${r}`,
    `Q 0 0 ${r} 0 Z`,
  ].join(' ');
}

export function generateElementPaths(
  el: CanvasElement,
  theme: ThemeMode,
  elementsMap: Map<string, CanvasElement>
): RoughRenderResult {
  const stroke = resolveStrokeColor(el.strokeColor, theme);
  const fill = resolveFillColor(el.fillColor, el.fillStyle, theme);
  const dashArray = getDashArray(el.strokeStyle, el.strokeWidth);

  if (el.type === 'connector') {
    const { start, end } = getConnectorEndpoints(el, elementsMap);
    const connStyle = el.connectorStyle ?? 'elbow';
    const showEndArrow = el.connectorArrowEnd !== false;
    const showStartArrow = el.connectorArrowStart === true;
    const seed = el.seed || 1;
    const waypointKey = (el.connectorPoints ?? []).map((point) => `${point.x},${point.y}`).join(';');
    const key = `conn|${theme}|${start.x},${start.y}|${end.x},${end.y}|${connStyle}|${waypointKey}|${showStartArrow ? 1 : 0}|${showEndArrow ? 1 : 0}|${stroke}|${el.strokeWidth}|${el.strokeStyle}|${seed}`;

    const cached = getFromLru(key);
    if (cached) return cached;

    const baseOpts: RoughOptions = {
      seed,
      roughness: 1.0,
      bowing: 0.7,
      stroke,
      strokeWidth: el.strokeWidth,
      fill: undefined,
    };

    const polyline = getConnectorPolyline(start, end, connStyle, el.connectorPoints);
    const pairs: [number, number][] = polyline.map((p) => [p.x, p.y]);
    const drawable = generator.linearPath(pairs, baseOpts);
    const linePaths = drawableToSpecs(drawable, stroke, el.strokeWidth, null, dashArray);

    const arrowPaths: RenderedPathSpec[] = [];
    if (showEndArrow && polyline.length >= 2) {
      arrowPaths.push(
        ...buildArrowHeadSpecs(
          polyline[polyline.length - 1],
          polyline[polyline.length - 2],
          stroke,
          el.strokeWidth,
          seed + 7,
          baseOpts
        )
      );
    }
    if (showStartArrow && polyline.length >= 2) {
      arrowPaths.push(
        ...buildArrowHeadSpecs(
          polyline[0],
          polyline[1],
          stroke,
          el.strokeWidth,
          seed + 13,
          baseOpts
        )
      );
    }

    return putInLru(key, {
      paths: [...linePaths, ...arrowPaths],
      polyline,
    });
  }

  if (el.type === 'freehand') {
    const pts = el.points ?? [];
    if (pts.length < 2) return { paths: [] };
    const ptsSig = getPointsSignature(pts);
    const strokeCol = el.isHighlighter ? el.fillColor || '#FFD43B' : stroke;
    const key = `free|${theme}|${el.isHighlighter ? 1 : 0}|${strokeCol}|${el.strokeWidth}|${el.strokeStyle}|${ptsSig}`;

    const cached = getFromLru(key);
    if (cached) return cached;

    const pathD = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    return putInLru(key, {
      paths: [
        {
          d: pathD,
          stroke: strokeCol,
          strokeWidth: el.isHighlighter ? Math.max(14, el.strokeWidth * 5) : el.strokeWidth,
          fill: 'none',
          strokeDasharray: dashArray,
        },
      ],
    });
  }

  const w = Math.max(8, el.width);
  const h = Math.max(8, el.height);
  const seed = el.seed || 1;
  const shapeKey = `shape|${el.type}|${theme}|${w}|${h}|${stroke}|${fill ?? 'none'}|${el.fillStyle}|${el.strokeWidth}|${el.strokeStyle}|${seed}`;

  const cachedShape = getFromLru(shapeKey);
  if (cachedShape) return cachedShape;

  const roughFillStyle =
    el.fillStyle === 'hachure' ? 'hachure' : fill ? 'solid' : undefined;

  const baseOpts: RoughOptions = {
    seed,
    roughness: el.type === 'sticky' ? 0.9 : 1.35,
    bowing: 1.1,
    stroke,
    strokeWidth: el.strokeWidth,
    fill: fill ?? undefined,
    fillStyle: roughFillStyle,
    fillWeight: el.fillStyle === 'hachure' ? 1.35 : undefined,
    hachureGap: el.fillStyle === 'hachure' ? 8.5 : undefined,
    hachureAngle: -41,
  };

  let result: RoughRenderResult;
  switch (el.type) {
    case 'rectangle':
    case 'sticky': {
      const d = generator.rectangle(0, 0, w, h, baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'ellipse': {
      const d = generator.ellipse(w / 2, h / 2, w, h, baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'diamond': {
      const d = generator.polygon(
        [
          [w / 2, 0],
          [w, h / 2],
          [w / 2, h],
          [0, h / 2],
        ],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'triangle': {
      const d = generator.polygon(
        [
          [w / 2, 0],
          [w, h],
          [0, h],
        ],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'parallelogram': {
      const d = generator.polygon(
        [[w * 0.22, 0], [w, 0], [w * 0.78, h], [0, h]],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'trapezoid': {
      const d = generator.polygon(
        [[w * 0.18, 0], [w * 0.82, 0], [w, h], [0, h]],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'hexagon':
    case 'pentagon':
    case 'octagon': {
      const sides = el.type === 'hexagon' ? 6 : el.type === 'pentagon' ? 5 : 8;
      const d = generator.polygon(buildRegularPolygonPoints(w, h, sides), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'heart': {
      const d = generator.path(buildHeartPath(w, h), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'cross': {
      const d = generator.polygon(buildCrossPoints(w, h), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'plus': {
      const d = generator.polygon(buildCrossPoints(w, h, 0.36), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'bolt': {
      const d = generator.polygon(
        [[w * 0.58, 0], [w * 0.18, h * 0.55], [w * 0.46, h * 0.55],
          [w * 0.36, h], [w * 0.84, h * 0.38], [w * 0.56, h * 0.38]],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'document': {
      const fold = Math.min(w * 0.22, h * 0.2);
      const d = generator.path(
        `M 0 0 L ${w - fold} 0 L ${w} ${fold} L ${w} ${h * 0.82} Q ${w * 0.75} ${h * 0.72} ${w * 0.5} ${h * 0.82} Q ${w * 0.25} ${h * 0.92} 0 ${h * 0.82} Z M ${w - fold} 0 L ${w - fold} ${fold} L ${w} ${fold}`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'predefinedProcess': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const left = generator.line(w * 0.16, 0, w * 0.16, h, { ...baseOpts, seed: seed + 31, fill: undefined });
      const right = generator.line(w * 0.84, 0, w * 0.84, h, { ...baseOpts, seed: seed + 32, fill: undefined });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(left, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(right, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'manualInput': {
      const d = generator.polygon(
        [[0, h * 0.22], [w, 0], [w, h], [0, h]],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'checkbox':
    case 'crossbox': {
      const box = generator.rectangle(0, 0, w, h, baseOpts);
      const mark = el.type === 'checkbox'
        ? generator.linearPath([[w * 0.2, h * 0.52], [w * 0.42, h * 0.76], [w * 0.82, h * 0.2]], {
            ...baseOpts, seed: seed + 41, fill: undefined, strokeWidth: Math.max(2, el.strokeWidth),
          })
        : generator.linearPath([[w * 0.22, h * 0.22], [w * 0.78, h * 0.78], [w * 0.5, h * 0.5], [w * 0.78, h * 0.22], [w * 0.22, h * 0.78]], {
            ...baseOpts, seed: seed + 42, fill: undefined, strokeWidth: Math.max(2, el.strokeWidth),
          });
      result = {
        paths: [
          ...drawableToSpecs(box, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(mark, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'arrowUp':
    case 'arrowDown':
    case 'arrowLeft':
    case 'arrowRight': {
      let points: [number, number][];
      if (el.type === 'arrowUp') {
        points = [[w / 2, 0], [w, h * 0.42], [w * 0.68, h * 0.42], [w * 0.68, h], [w * 0.32, h], [w * 0.32, h * 0.42], [0, h * 0.42]];
      } else if (el.type === 'arrowDown') {
        points = [[w * 0.32, 0], [w * 0.68, 0], [w * 0.68, h * 0.58], [w, h * 0.58], [w / 2, h], [0, h * 0.58], [w * 0.32, h * 0.58]];
      } else if (el.type === 'arrowLeft') {
        points = [[0, h / 2], [w * 0.42, 0], [w * 0.42, h * 0.32], [w, h * 0.32], [w, h * 0.68], [w * 0.42, h * 0.68], [w * 0.42, h]];
      } else {
        points = [[w, h / 2], [w * 0.58, 0], [w * 0.58, h * 0.32], [0, h * 0.32], [0, h * 0.68], [w * 0.58, h * 0.68], [w * 0.58, h]];
      }
      const d = generator.polygon(points, baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'chevron': {
      const d = generator.polygon(
        [[0, 0], [w * 0.56, 0], [w, h / 2], [w * 0.56, h], [0, h], [w * 0.44, h / 2]],
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'cube': {
      const d = generator.path(
        `M ${w / 2} 0 L ${w} ${h * 0.25} L ${w} ${h * 0.75} L ${w / 2} ${h} L 0 ${h * 0.75} L 0 ${h * 0.25} Z M 0 ${h * 0.25} L ${w / 2} ${h * 0.5} L ${w} ${h * 0.25} M ${w / 2} ${h * 0.5} L ${w / 2} ${h}`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'actor': {
      const head = generator.ellipse(w / 2, h * 0.2, Math.min(w * 0.28, h * 0.28), Math.min(w * 0.28, h * 0.28), {
        ...baseOpts, seed: seed + 51, fill: undefined,
      });
      const body = generator.path(
        `M ${w / 2} ${h * 0.34} L ${w / 2} ${h * 0.7} M ${w * 0.2} ${h * 0.48} L ${w * 0.8} ${h * 0.48} M ${w / 2} ${h * 0.7} L ${w * 0.22} ${h} M ${w / 2} ${h * 0.7} L ${w * 0.78} ${h}`,
        { ...baseOpts, seed: seed + 52, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(head, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(body, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'doubleCircle': {
      const outer = generator.ellipse(w / 2, h / 2, w, h, baseOpts);
      const inner = generator.ellipse(w / 2, h / 2, w * 0.78, h * 0.78, {
        ...baseOpts, seed: seed + 61, fill: undefined,
      });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(inner, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'card': {
      const fold = Math.min(w * 0.24, h * 0.24);
      const d = generator.path(
        `M 0 0 L ${w - fold} 0 L ${w} ${fold} L ${w} ${h} L 0 ${h} Z M ${w - fold} 0 L ${w - fold} ${fold} L ${w} ${fold}`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'delay': {
      const r = h / 2;
      const d = generator.path(
        `M 0 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w - r} ${h} L 0 ${h} Z`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'forkJoin': {
      const outer = generator.rectangle(0, h * 0.36, w, h * 0.28, baseOpts);
      result = { paths: drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'multiDocument': {
      const back = generator.rectangle(w * 0.16, 0, w * 0.76, h * 0.78, {
        ...baseOpts, seed: seed + 71, fill: undefined,
      });
      const middle = generator.rectangle(w * 0.08, h * 0.1, w * 0.76, h * 0.78, {
        ...baseOpts, seed: seed + 72, fill: undefined,
      });
      const front = generator.rectangle(0, h * 0.2, w * 0.76, h * 0.78, baseOpts);
      result = {
        paths: [
          ...drawableToSpecs(back, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(middle, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(front, stroke, el.strokeWidth, fill, dashArray),
        ],
      };
      break;
    }
    case 'multiProcess': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const left = generator.line(w * 0.14, 0, w * 0.14, h, { ...baseOpts, seed: seed + 81, fill: undefined });
      const right = generator.line(w * 0.86, 0, w * 0.86, h, { ...baseOpts, seed: seed + 82, fill: undefined });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(left, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(right, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'package': {
      const d = generator.path(
        `M 0 ${h * 0.22} L ${w * 0.28} ${h * 0.22} L ${w * 0.4} 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z M ${w * 0.28} ${h * 0.22} L ${w * 0.4} ${h * 0.44} L ${w} ${h * 0.44}`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'component': {
      const outer = generator.rectangle(w * 0.12, 0, w * 0.76, h, baseOpts);
      const tabs = generator.path(
        `M 0 ${h * 0.25} L ${w * 0.12} ${h * 0.25} L ${w * 0.12} ${h * 0.75} L 0 ${h * 0.75} Z M ${w * 0.88} ${h * 0.25} L ${w} ${h * 0.25} L ${w} ${h * 0.75} L ${w * 0.88} ${h * 0.75} Z`,
        { ...baseOpts, seed: seed + 91, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(tabs, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'brace': {
      const d = generator.path(
        `M ${w * 0.72} 0 C ${w * 0.32} 0 ${w * 0.62} ${h * 0.4} ${w * 0.28} ${h / 2} C ${w * 0.62} ${h * 0.6} ${w * 0.32} ${h} ${w * 0.72} ${h}`,
        { ...baseOpts, fill: undefined }
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, null, dashArray) };
      break;
    }
    case 'phoneFrame':
    case 'tabletFrame': {
      const radius = Math.min(w * 0.1, h * 0.08);
      const outer = generator.path(
        `M ${radius} 0 H ${w - radius} Q ${w} 0 ${w} ${radius} V ${h - radius} Q ${w} ${h} ${w - radius} ${h} H ${radius} Q 0 ${h} 0 ${h - radius} V ${radius} Q 0 0 ${radius} 0 Z`,
        baseOpts
      );
      const details = el.type === 'phoneFrame'
        ? generator.path(
            `M ${w * 0.38} ${h * 0.055} H ${w * 0.62} M ${w * 0.48} ${h * 0.93} H ${w * 0.52}`,
            { ...baseOpts, seed: seed + 101, fill: undefined }
          )
        : generator.path(
            `M ${w * 0.46} ${h * 0.045} H ${w * 0.54} M ${w * 0.48} ${h * 0.95} H ${w * 0.52}`,
            { ...baseOpts, seed: seed + 102, fill: undefined }
          );
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(details, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'browserFrame': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const header = generator.path(
        `M 0 ${h * 0.17} H ${w} M ${w * 0.2} ${h * 0.085} H ${w * 0.92}`,
        { ...baseOpts, seed: seed + 111, fill: undefined }
      );
      const dots = [0.07, 0.12, 0.17].map((ratio, index) =>
        generator.ellipse(w * ratio, h * 0.085, 5, 5, {
          ...baseOpts, seed: seed + 112 + index, fill: undefined,
        })
      );
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(header, stroke, el.strokeWidth, null, dashArray),
          ...dots.flatMap((dot) => drawableToSpecs(dot, stroke, el.strokeWidth, null, dashArray)),
        ],
      };
      break;
    }
    case 'desktopFrame': {
      const screen = generator.rectangle(0, 0, w, h * 0.72, baseOpts);
      const stand = generator.path(
        `M ${w / 2} ${h * 0.72} V ${h * 0.9} M ${w * 0.34} ${h * 0.9} H ${w * 0.66}`,
        { ...baseOpts, seed: seed + 121, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(screen, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(stand, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'swimlane':
    case 'verticalSwimlane': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const divider = el.type === 'swimlane'
        ? generator.line(w * 0.22, 0, w * 0.22, h, { ...baseOpts, seed: seed + 131, fill: undefined })
        : generator.line(0, h * 0.22, w, h * 0.22, { ...baseOpts, seed: seed + 132, fill: undefined });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(divider, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'boundary': {
      const d = generator.rectangle(0, 0, w, h, { ...baseOpts, fill: undefined });
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, null, '8 6') };
      break;
    }
    case 'wireButton':
    case 'wireInput':
    case 'wireDropdown':
    case 'wireAlert':
    case 'wireTextArea':
    case 'wireModal':
    case 'wireNavbar':
    case 'wireTabs':
    case 'wireCard': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const detailsPath =
        el.type === 'wireInput'
          ? `M ${w * 0.08} ${h * 0.78} H ${w * 0.92}`
          : el.type === 'wireDropdown'
          ? `M ${w * 0.82} ${h * 0.42} L ${w * 0.9} ${h * 0.58} L ${w * 0.98} ${h * 0.42}`
          : el.type === 'wireAlert'
          ? `M ${w * 0.12} ${h * 0.28} V ${h * 0.58} M ${w * 0.12} ${h * 0.72} V ${h * 0.73}`
          : el.type === 'wireTextArea'
          ? `M ${w * 0.08} ${h * 0.24} H ${w * 0.92} M ${w * 0.08} ${h * 0.42} H ${w * 0.82} M ${w * 0.08} ${h * 0.6} H ${w * 0.9} M ${w * 0.08} ${h * 0.78} H ${w * 0.62}`
          : el.type === 'wireModal'
          ? `M 0 ${h * 0.2} H ${w} M ${w * 0.08} ${h * 0.4} H ${w * 0.92} M ${w * 0.08} ${h * 0.58} H ${w * 0.82} M ${w * 0.08} ${h * 0.76} H ${w * 0.88}`
          : el.type === 'wireNavbar'
          ? `M 0 ${h * 0.82} H ${w} M ${w * 0.2} 0 V ${h * 0.82} M ${w * 0.8} 0 V ${h * 0.82}`
          : el.type === 'wireTabs'
          ? `M 0 ${h * 0.28} H ${w} M ${w * 0.25} 0 V ${h * 0.28} M ${w * 0.5} 0 V ${h * 0.28} M ${w * 0.75} 0 V ${h * 0.28}`
          : el.type === 'wireCard'
          ? `M 0 ${h * 0.24} H ${w} M ${w * 0.08} ${h * 0.38} H ${w * 0.92} M ${w * 0.08} ${h * 0.52} H ${w * 0.78} M ${w * 0.08} ${h * 0.68} H ${w * 0.86}`
          : '';
      const details = detailsPath
        ? generator.path(detailsPath, { ...baseOpts, seed: seed + 151, fill: undefined })
        : null;
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...(details ? drawableToSpecs(details, stroke, el.strokeWidth, null, dashArray) : []),
        ],
      };
      break;
    }
    case 'wireCheckbox': {
      const box = generator.rectangle(0, 0, Math.min(w, h), Math.min(w, h), baseOpts);
      const tick = generator.path(
        `M ${w * 0.12} ${h * 0.52} L ${w * 0.28} ${h * 0.72} L ${w * 0.58} ${h * 0.24}`,
        { ...baseOpts, seed: seed + 161, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(box, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(tick, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'wireRadio': {
      const outer = generator.ellipse(Math.min(w, h) / 2, h / 2, Math.min(w, h) * 0.78, Math.min(w, h) * 0.78, baseOpts);
      const inner = generator.ellipse(Math.min(w, h) / 2, h / 2, Math.min(w, h) * 0.34, Math.min(w, h) * 0.34, {
        ...baseOpts, seed: seed + 162,
      });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(inner, stroke, el.strokeWidth, stroke, dashArray),
        ],
      };
      break;
    }
    case 'wireToggle': {
      const r = h / 2;
      const outer = generator.path(
        `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`,
        baseOpts
      );
      const knob = generator.ellipse(w - r, r, h * 0.72, h * 0.72, {
        ...baseOpts, seed: seed + 163, fill: undefined,
      });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(knob, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'wireBadge': {
      const r = h / 2;
      const d = generator.path(
        `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`,
        baseOpts
      );
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'wireProgress': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const progress = generator.rectangle(w * 0.02, h * 0.12, w * 0.62, h * 0.76, {
        ...baseOpts, seed: seed + 171,
      });
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(progress, stroke, 0, fill ?? stroke, undefined),
        ],
      };
      break;
    }
    case 'wireAvatar': {
      const head = generator.ellipse(w / 2, h * 0.3, w * 0.34, h * 0.34, {
        ...baseOpts, seed: seed + 181, fill: undefined,
      });
      const shoulders = generator.path(
        `M ${w * 0.16} ${h} C ${w * 0.16} ${h * 0.52} ${w * 0.84} ${h * 0.52} ${w * 0.84} ${h}`,
        { ...baseOpts, seed: seed + 182, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(head, stroke, el.strokeWidth, null, dashArray),
          ...drawableToSpecs(shoulders, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'wireImage': {
      const outer = generator.rectangle(0, 0, w, h, baseOpts);
      const imageMark = generator.path(
        `M 0 ${h} L ${w * 0.42} ${h * 0.46} L ${w * 0.62} ${h * 0.68} L ${w * 0.78} ${h * 0.5} L ${w} ${h} M ${w * 0.18} ${h * 0.18} A ${Math.min(w, h) * 0.06} ${Math.min(w, h) * 0.06} 0 1 0 ${w * 0.3} ${h * 0.18}`,
        { ...baseOpts, seed: seed + 183, fill: undefined }
      );
      result = {
        paths: [
          ...drawableToSpecs(outer, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(imageMark, stroke, el.strokeWidth, null, dashArray),
        ],
      };
      break;
    }
    case 'stepBadge': {
      const diameter = Math.min(w, h);
      const badge = generator.ellipse(w / 2, h / 2, diameter, diameter, baseOpts);
      result = { paths: drawableToSpecs(badge, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'cylinder': {
      const ry = Math.min(18, h * 0.16);
      const bodyPath = [
        `M 0 ${ry}`,
        `L 0 ${h - ry}`,
        `A ${w / 2} ${ry} 0 0 0 ${w} ${h - ry}`,
        `L ${w} ${ry}`,
        `A ${w / 2} ${ry} 0 0 0 0 ${ry} Z`,
      ].join(' ');
      const bodyDrawable = generator.path(bodyPath, baseOpts);
      const topCap = generator.ellipse(w / 2, ry, w, ry * 2, {
        ...baseOpts,
        seed: seed + 19,
      });
      result = {
        paths: [
          ...drawableToSpecs(bodyDrawable, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(topCap, stroke, el.strokeWidth, fill, dashArray),
        ],
      };
      break;
    }
    case 'queue': {
      const rx = Math.min(18, w * 0.14);
      const bodyPath = [
        `M ${rx} 0`,
        `L ${w - rx} 0`,
        `A ${rx} ${h / 2} 0 0 1 ${w - rx} ${h}`,
        `L ${rx} ${h}`,
        `A ${rx} ${h / 2} 0 0 1 ${rx} 0 Z`,
      ].join(' ');
      const bodyDrawable = generator.path(bodyPath, baseOpts);
      const rightCap = generator.ellipse(w - rx, h / 2, rx * 2, h, {
        ...baseOpts,
        seed: seed + 23,
      });
      result = {
        paths: [
          ...drawableToSpecs(bodyDrawable, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(rightCap, stroke, el.strokeWidth, fill, dashArray),
        ],
      };
      break;
    }
    case 'cloud': {
      const d = generator.path(buildCloudPath(w, h), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'star': {
      const d = generator.polygon(buildStarPoints(w, h), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    case 'speechBubble': {
      const d = generator.path(buildSpeechBubblePath(w, h), baseOpts);
      result = { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
      break;
    }
    default:
      return { paths: [] };
  }

  return putInLru(shapeKey, result);
}
