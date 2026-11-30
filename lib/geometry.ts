import {
  CanvasElement,
  ConnectorAnchorId,
  PALETTE_COLORS,
  Point,
  THEME_TOKENS,
  ThemeMode,
  ViewportState,
} from './types';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export function resolveStrokeColor(strokeColor: string, theme: ThemeMode): string {
  if (strokeColor === 'ink' || !strokeColor) {
    return THEME_TOKENS[theme].ink;
  }
  return strokeColor;
}

export function resolveFillColor(
  fillColor: string,
  fillStyle: CanvasElement['fillStyle'],
  theme: ThemeMode
): string | null {
  if (fillStyle === 'outline' || fillColor === 'none' || !fillColor) {
    return null;
  }
  const paletteMatch = PALETTE_COLORS.find(
    (c) => c.hex.toLowerCase() === fillColor.toLowerCase()
  );
  if (fillStyle === 'pastel') {
    if (paletteMatch) {
      return theme === 'light' ? paletteMatch.pastelLight : paletteMatch.pastelDark;
    }
    return theme === 'light' ? `${fillColor}33` : `${fillColor}44`;
  }
  // 'solid' or 'hachure'
  return fillColor;
}

export function getElementBounds(el: CanvasElement): Bounds {
  let bounds: Bounds;

  if (el.type === 'connector') {
    const p1 = el.startPoint ?? { x: el.x, y: el.y };
    const p2 = el.endPoint ?? { x: el.x + el.width, y: el.y + el.height };
    const routePoints = [p1, ...(el.connectorPoints ?? []), p2];
    const padding = el.connectorStyle === 'curved' ? 48 : 0;
    const minX = Math.min(...routePoints.map((point) => point.x)) - padding;
    const minY = Math.min(...routePoints.map((point) => point.y)) - padding;
    const maxX = Math.max(...routePoints.map((point) => point.x)) + padding;
    const maxY = Math.max(...routePoints.map((point) => point.y)) + padding;
    return {
      x: minX,
      y: minY,
      width: Math.max(12, maxX - minX),
      height: Math.max(12, maxY - minY),
    };
  }

  if (el.type === 'freehand' && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      x: el.x + minX,
      y: el.y + minY,
      width: Math.max(8, maxX - minX),
      height: Math.max(8, maxY - minY),
    };
  }

  bounds = {
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };

  if (!el.angle) return bounds;

  // Return the axis-aligned bounds of the rotated element. This is used by
  // viewport culling and the spatial index, so an unrotated box is not safe.
  const center = {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  };
  const corners = [
    rotatePoint({ x: bounds.x, y: bounds.y }, center, el.angle),
    rotatePoint({ x: bounds.x + bounds.width, y: bounds.y }, center, el.angle),
    rotatePoint({ x: bounds.x + bounds.width, y: bounds.y + bounds.height }, center, el.angle),
    rotatePoint({ x: bounds.x, y: bounds.y + bounds.height }, center, el.angle),
  ];
  const minX = Math.min(...corners.map((point) => point.x));
  const minY = Math.min(...corners.map((point) => point.y));
  const maxX = Math.max(...corners.map((point) => point.x));
  const maxY = Math.max(...corners.map((point) => point.y));

  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function getGroupBounds(elements: CanvasElement[]): Bounds | null {
  if (elements.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const bounds = getElementBounds(el);
    minX = Math.min(minX, bounds.x);
    minY = Math.min(minY, bounds.y);
    maxX = Math.max(maxX, bounds.x + bounds.width);
    maxY = Math.max(maxY, bounds.y + bounds.height);
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function rotatePoint(point: Point, center: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function screenToWorld(screen: Point, viewport: ViewportState): Point {
  return {
    x: (screen.x - viewport.panX) / viewport.zoom,
    y: (screen.y - viewport.panY) / viewport.zoom,
  };
}

export function worldToScreen(world: Point, viewport: ViewportState): Point {
  return {
    x: world.x * viewport.zoom + viewport.panX,
    y: world.y * viewport.zoom + viewport.panY,
  };
}

export function zoomAtPoint(
  viewport: ViewportState,
  screenPoint: Point,
  nextZoom: number
): ViewportState {
  const clampedZoom = Math.min(4, Math.max(0.15, Number(nextZoom.toFixed(3))));
  const worldBefore = screenToWorld(screenPoint, viewport);
  return {
    zoom: clampedZoom,
    panX: screenPoint.x - worldBefore.x * clampedZoom,
    panY: screenPoint.y - worldBefore.y * clampedZoom,
  };
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function getConnectorEndpoints(
  connector: CanvasElement,
  elementsMap: Map<string, CanvasElement>
): { start: Point; end: Point } {
  let start = connector.startPoint ?? { x: connector.x, y: connector.y };
  let end = connector.endPoint ?? {
    x: connector.x + connector.width,
    y: connector.y + connector.height,
  };

  const startTarget = connector.startBindingId
    ? elementsMap.get(connector.startBindingId)
    : undefined;
  const endTarget = connector.endBindingId
    ? elementsMap.get(connector.endBindingId)
    : undefined;

  const endRef = endTarget
    ? { x: endTarget.x + endTarget.width / 2, y: endTarget.y + endTarget.height / 2 }
    : end;
  const startRef = startTarget
    ? { x: startTarget.x + startTarget.width / 2, y: startTarget.y + startTarget.height / 2 }
    : start;

  if (startTarget) {
    start = connector.startAnchorId
      ? getNamedAnchorPoint(startTarget, connector.startAnchorId)
      : getEdgeAnchorPoint(startTarget, endRef);
  }
  if (endTarget) {
    end = connector.endAnchorId
      ? getNamedAnchorPoint(endTarget, connector.endAnchorId)
      : getEdgeAnchorPoint(endTarget, startRef);
  }

  return { start, end };
}

function getPolygonAnchorVertices(target: CanvasElement): Point[] | null {
  const x = target.x;
  const y = target.y;
  const w = target.width;
  const h = target.height;
  const regular = (sides: number): Point[] =>
    Array.from({ length: sides }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / sides;
      return {
        x: x + w / 2 + Math.cos(angle) * w * 0.47,
        y: y + h / 2 + Math.sin(angle) * h * 0.47,
      };
    });

  switch (target.type) {
    case 'parallelogram':
      return [{ x: x + w * 0.22, y }, { x: x + w, y }, { x: x + w * 0.78, y: y + h }, { x, y: y + h }];
    case 'trapezoid':
      return [{ x: x + w * 0.18, y }, { x: x + w * 0.82, y }, { x: x + w, y: y + h }, { x, y: y + h }];
    case 'hexagon':
      return regular(6);
    case 'pentagon':
      return regular(5);
    case 'octagon':
      return regular(8);
    case 'cross':
    case 'plus': {
      const t = target.type === 'cross' ? 0.34 : 0.36;
      const px = w * t;
      const py = h * t;
      return [
        { x: x + px, y }, { x: x + w - px, y }, { x: x + w - px, y: y + py },
        { x: x + w, y: y + py }, { x: x + w, y: y + h - py },
        { x: x + w - px, y: y + h - py }, { x: x + w - px, y: y + h },
        { x: x + px, y: y + h }, { x: x + px, y: y + h - py },
        { x, y: y + h - py }, { x, y: y + py }, { x: x + px, y: y + py },
      ];
    }
    case 'arrowUp':
      return [{ x: x + w / 2, y }, { x: x + w, y: y + h * 0.42 }, { x: x + w * 0.68, y: y + h * 0.42 }, { x: x + w * 0.68, y: y + h }, { x: x + w * 0.32, y: y + h }, { x: x + w * 0.32, y: y + h * 0.42 }, { x, y: y + h * 0.42 }];
    case 'arrowDown':
      return [{ x: x + w * 0.32, y }, { x: x + w * 0.68, y }, { x: x + w * 0.68, y: y + h * 0.58 }, { x: x + w, y: y + h * 0.58 }, { x: x + w / 2, y: y + h }, { x, y: y + h * 0.58 }, { x: x + w * 0.32, y: y + h * 0.58 }];
    case 'arrowLeft':
      return [{ x, y: y + h / 2 }, { x: x + w * 0.42, y }, { x: x + w * 0.42, y: y + h * 0.32 }, { x: x + w, y: y + h * 0.32 }, { x: x + w, y: y + h * 0.68 }, { x: x + w * 0.42, y: y + h * 0.68 }, { x: x + w * 0.42, y: y + h }];
    case 'arrowRight':
      return [{ x: x + w, y: y + h / 2 }, { x: x + w * 0.58, y }, { x: x + w * 0.58, y: y + h * 0.32 }, { x, y: y + h * 0.32 }, { x, y: y + h * 0.68 }, { x: x + w * 0.58, y: y + h * 0.68 }, { x: x + w * 0.58, y: y + h }];
    case 'chevron':
      return [{ x, y }, { x: x + w * 0.56, y }, { x: x + w, y: y + h / 2 }, { x: x + w * 0.56, y: y + h }, { x, y: y + h }, { x: x + w * 0.44, y: y + h / 2 }];
    case 'manualInput':
      return [{ x, y: y + h * 0.22 }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
    case 'bolt':
      return [{ x: x + w * 0.58, y }, { x: x + w * 0.18, y: y + h * 0.55 }, { x: x + w * 0.46, y: y + h * 0.55 }, { x: x + w * 0.36, y: y + h }, { x: x + w * 0.84, y: y + h * 0.38 }, { x: x + w * 0.56, y: y + h * 0.38 }];
    case 'cube':
      return [{ x: x + w / 2, y }, { x: x + w, y: y + h * 0.25 }, { x: x + w, y: y + h * 0.75 }, { x: x + w / 2, y: y + h }, { x, y: y + h * 0.75 }, { x, y: y + h * 0.25 }];
    default:
      return null;
  }
}

function sampleCubic(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  steps = 12
): Point[] {
  const points: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    points.push({
      x: mt ** 3 * p0.x + 3 * mt ** 2 * t * p1.x + 3 * mt * t ** 2 * p2.x + t ** 3 * p3.x,
      y: mt ** 3 * p0.y + 3 * mt ** 2 * t * p1.y + 3 * mt * t ** 2 * p2.y + t ** 3 * p3.y,
    });
  }
  return points;
}

function sampleQuadratic(
  p0: Point,
  p1: Point,
  p2: Point,
  steps = 8
): Point[] {
  const points: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    points.push({
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    });
  }
  return points;
}

/** Sampled outlines for curved shapes whose bounds are too coarse for connector snapping. */
function getCurvedAnchorVertices(target: CanvasElement): Point[] | null {
  const { x, y, width: w, height: h } = target;
  const point = (px: number, py: number): Point => ({ x: x + px, y: y + py });
  const outline: Point[] = [];
  const appendCubic = (
    from: Point,
    c1: Point,
    c2: Point,
    to: Point
  ) => outline.push(...sampleCubic(from, c1, c2, to));
  const appendQuadratic = (from: Point, control: Point, to: Point) =>
    outline.push(...sampleQuadratic(from, control, to));

  switch (target.type) {
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radiusX = i % 2 === 0 ? w * 0.48 : w * 0.21;
        const radiusY = i % 2 === 0 ? h * 0.48 : h * 0.21;
        outline.push(point(w / 2 + Math.cos(angle) * radiusX, h / 2 + Math.sin(angle) * radiusY));
      }
      return outline;
    }
    case 'heart': {
      const p0 = point(w / 2, h * 0.9);
      const p1 = point(w * 0.08, h * 0.29);
      outline.push(p0);
      appendCubic(p0, point(w * 0.38, h * 0.79), point(w * 0.04, h * 0.54), p1);
      const p2 = point(w / 2, h * 0.27);
      appendCubic(p1, point(w * 0.12, h * 0.02), point(w * 0.42, h * 0.02), p2);
      const p3 = point(w * 0.92, h * 0.29);
      appendCubic(p2, point(w * 0.58, h * 0.02), point(w * 0.88, h * 0.02), p3);
      appendCubic(p3, point(w * 0.96, h * 0.54), point(w * 0.62, h * 0.79), p0);
      return outline;
    }
    case 'cloud': {
      const p0 = point(w * 0.25, h * 0.78);
      const p1 = point(w * 0.16, h * 0.46);
      outline.push(p0);
      appendCubic(p0, point(w * 0.08, h * 0.78), point(w * 0.04, h * 0.56), p1);
      const p2 = point(w * 0.45, h * 0.22);
      appendCubic(p1, point(w * 0.12, h * 0.25), point(w * 0.30, h * 0.14), p2);
      const p3 = point(w * 0.80, h * 0.32);
      appendCubic(p2, point(w * 0.54, h * 0.08), point(w * 0.76, h * 0.12), p3);
      const p4 = point(w * 0.84, h * 0.74);
      appendCubic(p3, point(w * 0.94, h * 0.36), point(w * 0.96, h * 0.62), p4);
      const p5 = point(w * 0.55, h * 0.80);
      appendCubic(p4, point(w * 0.82, h * 0.82), point(w * 0.68, h * 0.84), p5);
      appendCubic(p5, point(w * 0.44, h * 0.84), point(w * 0.33, h * 0.82), p0);
      return outline;
    }
    case 'speechBubble': {
      const radius = Math.min(18, w * 0.14, h * 0.18);
      const bodyHeight = h * 0.78;
      let current = point(radius, 0);
      outline.push(current);
      const topRight = point(w - radius, 0);
      outline.push(topRight);
      let next = point(w, radius);
      appendQuadratic(topRight, point(w, 0), next);
      current = next;
      next = point(w, bodyHeight - radius);
      outline.push(next);
      const bottomRight = point(w - radius, bodyHeight);
      appendQuadratic(next, point(w, bodyHeight), bottomRight);
      outline.push(point(w * 0.38, bodyHeight), point(w * 0.18, h), point(w * 0.22, bodyHeight), point(radius, bodyHeight));
      next = point(0, bodyHeight - radius);
      appendQuadratic(point(radius, bodyHeight), point(0, bodyHeight), next);
      outline.push(point(0, radius));
      appendQuadratic(point(0, radius), point(0, 0), point(radius, 0));
      return outline;
    }
    case 'cylinder': {
      const ry = Math.min(18, h * 0.16);
      outline.push(point(0, ry), point(0, h - ry));
      for (let i = 1; i <= 12; i++) {
        const angle = Math.PI - (Math.PI * i) / 12;
        outline.push(point(w / 2 + Math.cos(angle) * (w / 2), h - ry + Math.sin(angle) * ry));
      }
      outline.push(point(w, ry));
      for (let i = 1; i <= 12; i++) {
        const angle = -(Math.PI * i) / 12;
        outline.push(point(w / 2 + Math.cos(angle) * (w / 2), ry + Math.sin(angle) * ry));
      }
      return outline;
    }
    case 'queue': {
      const rx = Math.min(18, w * 0.14);
      outline.push(point(rx, 0), point(w - rx, 0));
      for (let i = 1; i <= 12; i++) {
        const angle = -Math.PI / 2 + (Math.PI * i) / 12;
        outline.push(point(w - rx + Math.cos(angle) * rx, h / 2 + Math.sin(angle) * (h / 2)));
      }
      outline.push(point(rx, h));
      for (let i = 1; i <= 12; i++) {
        const angle = Math.PI / 2 + (Math.PI * i) / 12;
        outline.push(point(rx + Math.cos(angle) * rx, h / 2 + Math.sin(angle) * (h / 2)));
      }
      return outline;
    }
    default:
      return null;
  }
}


export function getNamedAnchorPoint(
  target: CanvasElement,
  anchorId: ConnectorAnchorId
): Point {
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  const reach = Math.max(target.width, target.height) + 1;
  const directions: Record<ConnectorAnchorId, Point> = {
    north: { x: cx, y: cy - reach },
    east: { x: cx + reach, y: cy },
    south: { x: cx, y: cy + reach },
    west: { x: cx - reach, y: cy },
  };
  const localTarget = target.angle ? { ...target, angle: 0 } : target;
  const localAnchor = getEdgeAnchorPoint(localTarget, directions[anchorId]);
  return target.angle
    ? rotatePoint(localAnchor, { x: cx, y: cy }, target.angle)
    : localAnchor;
}

export interface ConnectorSnapResult {
  element: CanvasElement;
  anchorId: ConnectorAnchorId;
  point: Point;
  distance: number;
}

/** Snap to the nearest visible cardinal port, not merely to a shape's bounding box. */
export function findSnapAnchor(
  point: Point,
  elements: CanvasElement[],
  excludeIds: Set<string> = new Set(),
  snapRadius = 26
): ConnectorSnapResult | null {
  const anchorIds: ConnectorAnchorId[] = ['north', 'east', 'south', 'west'];
  let best: ConnectorSnapResult | null = null;

  for (let index = elements.length - 1; index >= 0; index--) {
    const element = elements[index];
    if (excludeIds.has(element.id) || element.type === 'connector' || element.type === 'freehand') {
      continue;
    }

    const pointerInsideShape = isPointInElement(point, element, new Map(), 0);
    for (const anchorId of anchorIds) {
      const anchor = getNamedAnchorPoint(element, anchorId);
      const distance = Math.hypot(point.x - anchor.x, point.y - anchor.y);
      // Avoid snapping from the middle of compact shapes; inside, only the port itself is magnetic.
      if (pointerInsideShape && distance > 8) continue;
      if (distance <= snapRadius && (!best || distance < best.distance - 0.001)) {
        best = { element, anchorId, point: anchor, distance };
      }
    }
  }

  return best;
}

export function getEdgeAnchorPoint(target: CanvasElement, toward: Point): Point {
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;

  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
    return { x: cx + target.width / 2, y: cy };
  }

  // Rotate target point into local unrotated space
  const localToward = target.angle
    ? rotatePoint(toward, { x: cx, y: cy }, -target.angle)
    : toward;
  const ldx = localToward.x - cx;
  const ldy = localToward.y - cy;

  let localAnchor: Point;
  const hw = target.width / 2;
  const hh = target.height / 2;

  if (target.type === 'ellipse') {
    // Intersect the center-to-target ray with the ellipse equation:
    // (x / hw)^2 + (y / hh)^2 = 1. Using the ray's polar angle directly
    // produces incorrect points on non-circular ellipses.
    const safeHalfWidth = Math.max(0.001, hw);
    const safeHalfHeight = Math.max(0.001, hh);
    const denominator = Math.sqrt(
      (ldx * ldx) / (safeHalfWidth * safeHalfWidth) +
      (ldy * ldy) / (safeHalfHeight * safeHalfHeight)
    );
    const scale = denominator > 0 ? 1 / denominator : 1;
    localAnchor = {
      x: cx + ldx * scale,
      y: cy + ldy * scale,
    };
  } else if (target.type === 'diamond') {
    // Diamond perimeter: |x/hw| + |y/hh| = 1
    const denom = Math.abs(ldx) / Math.max(1, hw) + Math.abs(ldy) / Math.max(1, hh);
    const scale = denom > 0 ? 1 / denom : 1;
    localAnchor = {
      x: cx + ldx * scale,
      y: cy + ldy * scale,
    };
  } else if (target.type === 'triangle') {
    // Ray from center (cx, cy) along (ldx, ldy) intersected with triangle edges
    const verts: Point[] = [
      { x: target.x + hw, y: target.y },
      { x: target.x + target.width, y: target.y + target.height },
      { x: target.x, y: target.y + target.height },
    ];
    let bestT = Infinity;
    for (let i = 0; i < 3; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % 3];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const denom = ldx * ey - ldy * ex;
      if (Math.abs(denom) < 1e-6) continue;
      const ax = a.x - cx;
      const ay = a.y - cy;
      const t = (ax * ey - ay * ex) / denom;
      const u = (ax * ldy - ay * ldx) / denom;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < bestT) {
        bestT = t;
      }
    }
    const scale = Number.isFinite(bestT) ? bestT : 1;
    localAnchor = {
      x: cx + ldx * scale,
      y: cy + ldy * scale,
    };
  } else {
    const vertices = getPolygonAnchorVertices(target) ?? getCurvedAnchorVertices(target);
    if (vertices) {
      let bestT = Infinity;
      for (let i = 0; i < vertices.length; i++) {
        const a = vertices[i];
        const b = vertices[(i + 1) % vertices.length];
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const denom = ldx * ey - ldy * ex;
        if (Math.abs(denom) < 1e-6) continue;
        const ax = a.x - cx;
        const ay = a.y - cy;
        const t = (ax * ey - ay * ex) / denom;
        const u = (ax * ldy - ay * ldx) / denom;
        if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < bestT) bestT = t;
      }
      const scale = Number.isFinite(bestT) ? bestT : 1;
      localAnchor = { x: cx + ldx * scale, y: cy + ldy * scale };
    } else {
      // Axis-aligned rectangle perimeter intersection
      const tx = Math.abs(ldx) > 0.0001 ? hw / Math.abs(ldx) : Infinity;
      const ty = Math.abs(ldy) > 0.0001 ? hh / Math.abs(ldy) : Infinity;
      const t = Math.min(tx, ty);
      localAnchor = {
        x: cx + ldx * t,
        y: cy + ldy * t,
      };
    }
  }

  return target.angle
    ? rotatePoint(localAnchor, { x: cx, y: cy }, target.angle)
    : localAnchor;
}

export function getConnectorPolyline(
  start: Point,
  end: Point,
  style: CanvasElement['connectorStyle'],
  waypoints: Point[] = []
): Point[] {
  if (style === 'straight') {
    return [start, end];
  }
  if (style === 'multi' && waypoints.length > 0) {
    return [start, ...waypoints, end];
  }
  if (style === 'curved') {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const direction = dx >= 0 ? 1 : -1;
    const offset = Math.max(40, Math.abs(dx) * 0.45, Math.abs(dy) * 0.2);
    const control1 = { x: start.x + direction * offset, y: start.y };
    const control2 = { x: end.x - direction * offset, y: end.y };
    const points: Point[] = [];
    const segments = 20;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const mt = 1 - t;
      const mt3 = mt * mt * mt;
      const mt2t = 3 * mt * mt * t;
      const mtt2 = 3 * mt * t * t;
      const t3 = t * t * t;
      points.push({
        x: mt3 * start.x + mt2t * control1.x + mtt2 * control2.x + t3 * end.x,
        y: mt3 * start.y + mt2t * control1.y + mtt2 * control2.y + t3 * end.y,
      });
    }
    return points;
  }
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const midX = start.x + dx / 2;
    return [
      start,
      { x: midX, y: start.y },
      { x: midX, y: end.y },
      end,
    ];
  }
  const midY = start.y + dy / 2;
  return [
    start,
    { x: start.x, y: midY },
    { x: end.x, y: midY },
    end,
  ];
}

export function getConnectorMidpoint(points: Point[]): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const length = Math.hypot(
      points[i + 1].x - points[i].x,
      points[i + 1].y - points[i].y
    );
    segmentLengths.push(length);
    totalLength += length;
  }

  if (totalLength === 0) return points[0];
  let remaining = totalLength / 2;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segmentLength = segmentLengths[i];
    if (remaining <= segmentLength || i === segmentLengths.length - 1) {
      const ratio = segmentLength > 0 ? remaining / segmentLength : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * ratio,
        y: points[i].y + (points[i + 1].y - points[i].y) * ratio,
      };
    }
    remaining -= segmentLength;
  }
  return points[points.length - 1];
}

function isPointInPolygon(point: Point, vertices: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const current = vertices[i];
    const previous = vertices[j];
    const crosses =
      current.y > point.y !== previous.y > point.y &&
      point.x <
        ((previous.x - current.x) * (point.y - current.y)) /
          (previous.y - current.y || Number.EPSILON) +
          current.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function isPointInElement(
  point: Point,
  el: CanvasElement,
  elementsMap: Map<string, CanvasElement>,
  tolerance = 8
): boolean {
  if (el.type === 'connector') {
    const { start, end } = getConnectorEndpoints(el, elementsMap);
    const poly = getConnectorPolyline(start, end, el.connectorStyle ?? 'elbow', el.connectorPoints);
    for (let i = 0; i < poly.length - 1; i++) {
      if (distanceToSegment(point, poly[i], poly[i + 1]) <= tolerance) {
        return true;
      }
    }
    return false;
  }

  if (el.type === 'freehand' && el.points && el.points.length > 0) {
    for (let i = 0; i < el.points.length - 1; i++) {
      const a = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
      const b = { x: el.x + el.points[i + 1].x, y: el.y + el.points[i + 1].y };
      if (distanceToSegment(point, a, b) <= Math.max(tolerance, el.strokeWidth + 4)) {
        return true;
      }
    }
    return false;
  }

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const local = el.angle ? rotatePoint(point, { x: cx, y: cy }, -el.angle) : point;

  if (el.type === 'ellipse') {
    const rx = Math.max(1, el.width / 2 + tolerance);
    const ry = Math.max(1, el.height / 2 + tolerance);
    const nx = (local.x - cx) / rx;
    const ny = (local.y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }

  let outline: Point[] | null = null;
  if (el.type === 'diamond') {
    outline = [
      { x: cx, y: el.y },
      { x: el.x + el.width, y: cy },
      { x: cx, y: el.y + el.height },
      { x: el.x, y: cy },
    ];
  } else if (el.type === 'triangle') {
    outline = [
      { x: cx, y: el.y },
      { x: el.x + el.width, y: el.y + el.height },
      { x: el.x, y: el.y + el.height },
    ];
  } else {
    outline = getPolygonAnchorVertices(el) ?? getCurvedAnchorVertices(el);
  }

  if (outline) {
    if (isPointInPolygon(local, outline)) return true;
    return outline.some((vertex, index) =>
      distanceToSegment(local, vertex, outline[(index + 1) % outline.length]) <= tolerance
    );
  }

  return (
    local.x >= el.x - tolerance &&
    local.x <= el.x + el.width + tolerance &&
    local.y >= el.y - tolerance &&
    local.y <= el.y + el.height + tolerance
  );
}

export function findSnapTarget(
  point: Point,
  elements: CanvasElement[],
  excludeIds: Set<string> = new Set(),
  snapRadius = 26
): CanvasElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (excludeIds.has(el.id)) continue;
    if (el.type === 'connector' || el.type === 'freehand') continue;
    if (
      point.x >= el.x - snapRadius &&
      point.x <= el.x + el.width + snapRadius &&
      point.y >= el.y - snapRadius &&
      point.y <= el.y + el.height + snapRadius
    ) {
      return el;
    }
  }
  return null;
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const orientation = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const onSegment = (p: Point, q: Point, r: Point) =>
    q.x >= Math.min(p.x, r.x) - 1e-8 &&
    q.x <= Math.max(p.x, r.x) + 1e-8 &&
    q.y >= Math.min(p.y, r.y) - 1e-8 &&
    q.y <= Math.max(p.y, r.y) + 1e-8;

  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
      ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  return (
    (Math.abs(o1) < 1e-8 && onSegment(a, c, b)) ||
    (Math.abs(o2) < 1e-8 && onSegment(a, d, b)) ||
    (Math.abs(o3) < 1e-8 && onSegment(c, a, d)) ||
    (Math.abs(o4) < 1e-8 && onSegment(c, b, d))
  );
}

export function isBoundsIntersectingPolygon(bounds: Bounds, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  const corners: Point[] = [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
  ];
  if (corners.some((corner) => isPointInPolygon(corner, polygon))) return true;
  if (polygon.some((point) =>
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  )) return true;

  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    for (let j = 0; j < polygon.length; j++) {
      if (segmentsIntersect(a, b, polygon[j], polygon[(j + 1) % polygon.length])) return true;
    }
  }
  return false;
}

export function isPolylineIntersectingPolygon(polyline: Point[], polygon: Point[]): boolean {
  if (polyline.length === 0 || polygon.length < 3) return false;
  if (polyline.some((point) => isPointInPolygon(point, polygon))) return true;
  for (let i = 0; i < polyline.length - 1; i++) {
    for (let j = 0; j < polygon.length; j++) {
      if (segmentsIntersect(polyline[i], polyline[i + 1], polygon[j], polygon[(j + 1) % polygon.length])) {
        return true;
      }
    }
  }
  return false;
}

export function createLinkedShapeToRight(
  source: CanvasElement,
  newShapeId: string,
  newConnectorId: string,
  seedShape: number,
  seedConnector: number,
  existingElements: CanvasElement[] = []
): { shape: CanvasElement; connector: CanvasElement } {
  const gap = 110;
  const targetX = source.x + source.width + gap;
  let targetY = source.y;

  const nonConnectors = existingElements.filter(
    (e) => e.id !== source.id && e.type !== 'connector' && e.type !== 'freehand'
  );
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate: Bounds = {
      x: targetX,
      y: targetY,
      width: source.width,
      height: source.height,
    };
    const collides = nonConnectors.some((other) =>
      boundsIntersect(candidate, getElementBounds(other))
    );
    if (!collides) break;
    targetY += source.height + 36;
  }

  const newShape: CanvasElement = {
    ...source,
    id: newShapeId,
    x: targetX,
    y: targetY,
    angle: 0,
    seed: seedShape,
    text: 'Nouvelle étape',
  };
  const startPoint: Point = {
    x: source.x + source.width,
    y: source.y + source.height / 2,
  };
  const endPoint: Point = {
    x: newShape.x,
    y: newShape.y + newShape.height / 2,
  };
  const connector: CanvasElement = {
    id: newConnectorId,
    type: 'connector',
    x: startPoint.x,
    y: startPoint.y,
    width: endPoint.x - startPoint.x,
    height: 0,
    angle: 0,
    seed: seedConnector,
    strokeColor: source.strokeColor,
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: source.strokeWidth,
    strokeStyle: source.strokeStyle,
    fontFamily: source.fontFamily,
    fontSize: 14,
    text: '',
    startPoint,
    endPoint,
    startBindingId: source.id,
    endBindingId: newShape.id,
    startAnchorId: 'east',
    endAnchorId: 'west',
    connectorStyle: 'elbow',
  };
  return { shape: newShape, connector };
}

export function computeFitViewport(
  elements: CanvasElement[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 96
): ViewportState {
  const bounds = getGroupBounds(elements);
  if (!bounds || bounds.width === 0 || bounds.height === 0) {
    return { panX: 0, panY: 0, zoom: 1 };
  }
  const availW = Math.max(200, viewportWidth - padding * 2);
  const availH = Math.max(200, viewportHeight - padding * 2);
  const scale = Math.min(1.5, Math.max(0.2, Math.min(availW / bounds.width, availH / bounds.height)));
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  return {
    zoom: Number(scale.toFixed(3)),
    panX: viewportWidth / 2 - cx * scale,
    panY: viewportHeight / 2 - cy * scale,
  };
}

export function applyResize(
  initial: Bounds,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minSize = 24
): Bounds {
  let { x, y, width, height } = initial;

  if (handle.includes('e')) {
    width = Math.max(minSize, initial.width + dx);
  }
  if (handle.includes('s')) {
    height = Math.max(minSize, initial.height + dy);
  }
  if (handle.includes('w')) {
    const nextW = Math.max(minSize, initial.width - dx);
    x = initial.x + (initial.width - nextW);
    width = nextW;
  }
  if (handle.includes('n')) {
    const nextH = Math.max(minSize, initial.height - dy);
    y = initial.y + (initial.height - nextH);
    height = nextH;
  }

  return { x, y, width, height };
}
