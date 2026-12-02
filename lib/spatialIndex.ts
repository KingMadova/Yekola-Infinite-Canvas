import { CanvasElement } from '@/types/canvas';
import { boundsIntersect } from '@/lib/geometry';

export interface SpatialBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasSpatialIndex {
  cellSize: number;
  cells: Map<string, Set<string>>;
  oversizedIds: Set<string>;
  elementById: Map<string, CanvasElement>;
  boundsById: Map<string, SpatialBounds>;
  orderById: Map<string, number>;
  /** Connector IDs keyed by the shapes they are bound to. */
  boundConnectorIdsByElementId: Map<string, Set<string>>;
}

function cellKey(x: number, y: number): string {
  return `${x}:${y}`;
}

/** Build a uniform-grid index once per element collection, not once per pointer move. */
export function buildCanvasSpatialIndex(
  elements: CanvasElement[],
  boundsById: Map<string, SpatialBounds>,
  cellSize = 512
): CanvasSpatialIndex {
  const cells = new Map<string, Set<string>>();
  const oversizedIds = new Set<string>();
  const elementById = new Map<string, CanvasElement>();
  const orderById = new Map<string, number>();
  const boundConnectorIdsByElementId = new Map<string, Set<string>>();

  elements.forEach((element, order) => {
    if (element.type === 'connector') {
      for (const targetId of [element.startBindingId, element.endBindingId]) {
        if (!targetId) continue;
        const connectorIds = boundConnectorIdsByElementId.get(targetId) ?? new Set<string>();
        connectorIds.add(element.id);
        boundConnectorIdsByElementId.set(targetId, connectorIds);
      }
    }
    const bounds = boundsById.get(element.id);
    if (!bounds) return;
    elementById.set(element.id, element);
    orderById.set(element.id, order);

    const minCellX = Math.floor(bounds.x / cellSize);
    const minCellY = Math.floor(bounds.y / cellSize);
    const maxCellX = Math.floor((bounds.x + bounds.width) / cellSize);
    const maxCellY = Math.floor((bounds.y + bounds.height) / cellSize);
    const coveredCells = (maxCellX - minCellX + 1) * (maxCellY - minCellY + 1);

    if (coveredCells > 256) {
      oversizedIds.add(element.id);
      return;
    }

    for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
      for (let cellY = minCellY; cellY <= maxCellY; cellY++) {
        const key = cellKey(cellX, cellY);
        const bucket = cells.get(key) ?? new Set<string>();
        bucket.add(element.id);
        cells.set(key, bucket);
      }
    }
  });

  return {
    cellSize,
    cells,
    oversizedIds,
    elementById,
    boundsById,
    orderById,
    boundConnectorIdsByElementId,
  };
}

/** Return visible candidates in original z-order, with exact bounds filtering. */
export function queryCanvasSpatialIndex(
  index: CanvasSpatialIndex,
  queryBounds: SpatialBounds
): CanvasElement[] {
  const minCellX = Math.floor(queryBounds.x / index.cellSize);
  const minCellY = Math.floor(queryBounds.y / index.cellSize);
  const maxCellX = Math.floor((queryBounds.x + queryBounds.width) / index.cellSize);
  const maxCellY = Math.floor((queryBounds.y + queryBounds.height) / index.cellSize);
  const candidateIds = new Set(index.oversizedIds);

  for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
    for (let cellY = minCellY; cellY <= maxCellY; cellY++) {
      const bucket = index.cells.get(cellKey(cellX, cellY));
      if (bucket) for (const id of bucket) candidateIds.add(id);
    }
  }

  return Array.from(candidateIds)
    .filter((id) => {
      const bounds = index.boundsById.get(id);
      return bounds ? boundsIntersect(bounds, queryBounds) : false;
    })
    .sort((a, b) => (index.orderById.get(a) ?? 0) - (index.orderById.get(b) ?? 0))
    .map((id) => index.elementById.get(id))
    .filter((element): element is CanvasElement => Boolean(element));
}
