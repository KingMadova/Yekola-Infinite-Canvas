import {
  CanvasElement,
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
  return {
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };
}

export function getGroupBounds(elements: CanvasElement[]): Bounds | null {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    if (el.angle && el.type !== 'connector') {
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const corners = [
        rotatePoint({ x: b.x, y: b.y }, { x: cx, y: cy }, el.angle),
        rotatePoint({ x: b.x + b.width, y: b.y }, { x: cx, y: cy }, el.angle),
        rotatePoint({ x: b.x + b.width, y: b.y + b.height }, { x: cx, y: cy }, el.angle),
        rotatePoint({ x: b.x, y: b.y + b.height }, { x: cx, y: cy }, el.angle),
      ];
      for (const c of corners) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x);
        maxY = Math.max(maxY, c.y);
      }
    } else {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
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
    start = getEdgeAnchorPoint(startTarget, endRef);
  }
  if (endTarget) {
    end = getEdgeAnchorPoint(endTarget, startRef);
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
  } else if (getPolygonAnchorVertices(target)) {
    const vertices = getPolygonAnchorVertices(target)!;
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
