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

const generator = rough.generator();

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
): {
  paths: RenderedPathSpec[];
  polyline?: Point[];
} {
  const stroke = resolveStrokeColor(el.strokeColor, theme);
  const fill = resolveFillColor(el.fillColor, el.fillStyle, theme);
  const dashArray = getDashArray(el.strokeStyle, el.strokeWidth);

  const roughFillStyle =
    el.fillStyle === 'hachure' ? 'hachure' : fill ? 'solid' : undefined;

  const baseOpts: RoughOptions = {
    seed: el.seed || 1,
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

  if (el.type === 'connector') {
    const { start, end } = getConnectorEndpoints(el, elementsMap);
    const polyline = getConnectorPolyline(start, end, el.connectorStyle ?? 'elbow');
    const pairs: [number, number][] = polyline.map((p) => [p.x, p.y]);
    const drawable = generator.linearPath(pairs, {
      ...baseOpts,
      fill: undefined,
      roughness: 1.0,
      bowing: 0.7,
    });
    const linePaths = drawableToSpecs(drawable, stroke, el.strokeWidth, null, dashArray);

    const showEndArrow = el.connectorArrowEnd !== false;
    const showStartArrow = el.connectorArrowStart === true;

    const arrowPaths: RenderedPathSpec[] = [];
    if (showEndArrow && polyline.length >= 2) {
      arrowPaths.push(
        ...buildArrowHeadSpecs(
          polyline[polyline.length - 1],
          polyline[polyline.length - 2],
          stroke,
          el.strokeWidth,
          (el.seed || 1) + 7,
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
          (el.seed || 1) + 13,
          baseOpts
        )
      );
    }

    return {
      paths: [...linePaths, ...arrowPaths],
      polyline,
    };
  }

  if (el.type === 'freehand') {
    const pts = el.points ?? [];
    if (pts.length < 2) return { paths: [] };
    const pathD = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    return {
      paths: [
        {
          d: pathD,
          stroke: el.isHighlighter ? el.fillColor || '#FFD43B' : stroke,
          strokeWidth: el.isHighlighter ? Math.max(14, el.strokeWidth * 5) : el.strokeWidth,
          fill: 'none',
          strokeDasharray: dashArray,
        },
      ],
    };
  }

  const w = Math.max(8, el.width);
  const h = Math.max(8, el.height);

  switch (el.type) {
    case 'rectangle':
    case 'sticky': {
      const d = generator.rectangle(0, 0, w, h, baseOpts);
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
    }
    case 'ellipse': {
      const d = generator.ellipse(w / 2, h / 2, w, h, baseOpts);
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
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
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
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
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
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
        seed: (el.seed || 1) + 19,
      });
      return {
        paths: [
          ...drawableToSpecs(bodyDrawable, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(topCap, stroke, el.strokeWidth, fill, dashArray),
        ],
      };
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
        seed: (el.seed || 1) + 23,
      });
      return {
        paths: [
          ...drawableToSpecs(bodyDrawable, stroke, el.strokeWidth, fill, dashArray),
          ...drawableToSpecs(rightCap, stroke, el.strokeWidth, fill, dashArray),
        ],
      };
    }
    case 'cloud': {
      const d = generator.path(buildCloudPath(w, h), baseOpts);
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
    }
    case 'star': {
      const d = generator.polygon(buildStarPoints(w, h), baseOpts);
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
    }
    case 'speechBubble': {
      const d = generator.path(buildSpeechBubblePath(w, h), baseOpts);
      return { paths: drawableToSpecs(d, stroke, el.strokeWidth, fill, dashArray) };
    }
    default:
      return { paths: [] };
  }
}
