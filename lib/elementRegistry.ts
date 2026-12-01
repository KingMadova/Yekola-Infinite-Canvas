import {
  getConnectorEndpoints,
  getEdgeAnchorPoint,
  getElementBounds,
  isPointInElement,
  type Bounds,
} from './geometry';
import { generateElementPaths, type RoughRenderResult } from './roughRenderer';
import { SHAPE_TYPES, type CanvasElement, type ElementType, type Point, type ThemeMode } from './types';

export type ElementCategory = 'shape' | 'connector' | 'freehand' | 'text' | 'media' | 'data';

export interface ElementDefinition {
  type: ElementType;
  category: ElementCategory;
  supportsText: boolean;
  supportsRotation: boolean;
  getBounds: (el: CanvasElement) => Bounds;
  hitTest: (
    point: Point,
    el: CanvasElement,
    elementsMap: Map<string, CanvasElement>,
    tolerance?: number
  ) => boolean;
  getAnchorPoint: (target: CanvasElement, toward: Point) => Point;
  generatePaths: (
    el: CanvasElement,
    theme: ThemeMode,
    elementsMap: Map<string, CanvasElement>
  ) => RoughRenderResult;
  serialize: (el: CanvasElement) => CanvasElement;
  deserialize: (raw: CanvasElement) => CanvasElement;
}

function createStandardDefinition(
  type: ElementType,
  category: ElementCategory,
  supportsText: boolean,
  supportsRotation: boolean
): ElementDefinition {
  return {
    type,
    category,
    supportsText,
    supportsRotation,
    getBounds: getElementBounds,
    hitTest: isPointInElement,
    getAnchorPoint: getEdgeAnchorPoint,
    generatePaths: generateElementPaths,
    serialize: (el) => ({ ...el }),
    deserialize: (raw) => ({ ...raw }),
  };
}

const registryEntries = new Map<ElementType, ElementDefinition>();

for (const shapeType of SHAPE_TYPES) {
  registryEntries.set(shapeType, createStandardDefinition(shapeType, 'shape', true, true));
}

registryEntries.set('text', {
  ...createStandardDefinition('text', 'text', true, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('freehand', createStandardDefinition('freehand', 'freehand', false, false));

registryEntries.set('image', {
  ...createStandardDefinition('image', 'media', false, true),
  generatePaths: () => ({ paths: [] }),
  serialize: (el) => {
    if (el.assetId) {
      const { imageDataUrl: _ignored, ...rest } = el;
      void _ignored;
      return rest as CanvasElement;
    }
    return { ...el };
  },
});

registryEntries.set('icon', {
  ...createStandardDefinition('icon', 'media', true, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('embed', {
  ...createStandardDefinition('embed', 'media', false, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('comment', {
  ...createStandardDefinition('comment', 'media', true, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('table', {
  ...createStandardDefinition('table', 'data', true, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('chart', {
  ...createStandardDefinition('chart', 'data', true, true),
  generatePaths: () => ({ paths: [] }),
});

registryEntries.set('connector', {
  ...createStandardDefinition('connector', 'connector', true, false),
  getAnchorPoint: (target, toward) => {
    const map = new Map<string, CanvasElement>([[target.id, target]]);
    const { start, end } = getConnectorEndpoints(target, map);
    const ds = Math.hypot(toward.x - start.x, toward.y - start.y);
    const de = Math.hypot(toward.x - end.x, toward.y - end.y);
    return ds <= de ? start : end;
  },
});

export const ELEMENT_REGISTRY: ReadonlyMap<ElementType, ElementDefinition> = registryEntries;

export function getElementDefinition(type: ElementType): ElementDefinition | undefined {
  return registryEntries.get(type);
}
