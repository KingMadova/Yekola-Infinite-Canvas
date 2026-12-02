import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyResize,
  computeFitViewport,
  createLinkedShapeToRight,
  getConnectorEndpoints,
  getConnectorMidpoint,
  getConnectorPolyline,
  getNamedAnchorPoint,
  findSnapAnchor,
  getElementBounds,
  getGroupBounds,
  getEdgeAnchorPoint,
  isBoundsIntersectingPolygon,
  isPolylineIntersectingPolygon,
  isPointInElement,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
} from './geometry';
import {
  parseDiagramCodeToElements,
  serializeElementsToDiagramCode,
} from './diagramCode';
import { CanvasElement, DEFAULT_STYLE, SHAPE_TYPES, ShapeType } from './types';
import { ELEMENT_REGISTRY, getElementDefinition } from './elementRegistry';
import { clearRoughCache, generateElementPaths, getRoughCacheStats, resetRoughCacheStats, setRoughCacheLimit } from './roughRenderer';
import { getSafeEmbedUrl, parseInlineMarkdown } from './richText';
import { buildCanvasSpatialIndex, queryCanvasSpatialIndex } from './spatialIndex';
import { mergeDiagramElements, namespaceDiagramElements } from './diagramApply';
import { compileDiagramToElements, serializeElementsToKoboyoCode } from '../diagram/compiler';
import { parseDiagramSource } from '../diagram/parser';
import { parseTsvRows, serializeTsvRows, validateChartRows } from './structuredData';

function makeRect(id: string, x: number, y: number, width = 160, height = 80): CanvasElement {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width,
    height,
    angle: 0,
    seed: 42,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: DEFAULT_STYLE.fillColor,
    fillStyle: DEFAULT_STYLE.fillStyle,
    strokeWidth: DEFAULT_STYLE.strokeWidth,
    strokeStyle: DEFAULT_STYLE.strokeStyle,
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 18,
    text: id,
  };
}

test('element registry covers every native shape and canvas element category', () => {
  for (const shapeType of SHAPE_TYPES) {
    assert.equal(getElementDefinition(shapeType)?.category, 'shape', `Missing shape registration: ${shapeType}`);
  }
  for (const type of ['connector', 'freehand', 'text', 'image', 'icon', 'table', 'chart', 'embed', 'comment'] as const) {
    assert.ok(ELEMENT_REGISTRY.has(type), `Missing element registration: ${type}`);
  }
  assert.equal(SHAPE_TYPES.length, new Set(SHAPE_TYPES).size, 'Shape catalog must not contain duplicates');
});

test('rotated elements expose conservative world bounds for culling and group fitting', () => {
  const rotated = makeRect('rotated', 50, 80, 100, 40);
  rotated.angle = Math.PI / 4;

  const bounds = getElementBounds(rotated);
  assert.ok(bounds.y < rotated.y - 10);
  assert.ok(bounds.y + bounds.height > rotated.y + rotated.height + 10);
  assert.ok(bounds.x > rotated.x - 1);
  assert.ok(bounds.width > rotated.width * 0.8);

  const groupBounds = getGroupBounds([rotated]);
  assert.deepEqual(groupBounds, bounds);

  const index = buildCanvasSpatialIndex(
    [rotated],
    new Map([[rotated.id, bounds]]),
    64
  );
  const rotatedOnlyArea = queryCanvasSpatialIndex(index, {
    x: bounds.x + 2,
    y: bounds.y + 2,
    width: 8,
    height: 8,
  });
  assert.deepEqual(rotatedOnlyArea.map((element) => element.id), ['rotated']);
});

test('shape hit testing follows polygon outlines instead of rectangular bounds', () => {
  const diamond = makeRect('diamond-hit', 0, 0, 100, 100);
  diamond.type = 'diamond';
  assert.equal(isPointInElement({ x: 5, y: 5 }, diamond, new Map()), false);
  assert.equal(isPointInElement({ x: 50, y: 10 }, diamond, new Map()), true);

  const triangle = makeRect('triangle-hit', 0, 0, 100, 100);
  triangle.type = 'triangle';
  assert.equal(isPointInElement({ x: 5, y: 5 }, triangle, new Map()), false);
  assert.equal(isPointInElement({ x: 50, y: 10 }, triangle, new Map()), true);

  const star = makeRect('star-hit', 0, 0, 100, 100);
  star.type = 'star';
  assert.equal(isPointInElement({ x: 50, y: 50 }, star, new Map()), true);
  assert.equal(isPointInElement({ x: 2, y: 2 }, star, new Map()), false);
});

test('spatial index narrows a 1,000-element canvas to nearby candidates', () => {
  const elements = Array.from({ length: 1000 }, (_, index) =>
    makeRect(`grid-${index}`, (index % 50) * 220, Math.floor(index / 50) * 140)
  );
  const bounds = new Map(elements.map((element) => [element.id, getElementBounds(element)] as const));
  const index = buildCanvasSpatialIndex(elements, bounds);
  const candidates = queryCanvasSpatialIndex(index, { x: 0, y: 0, width: 240, height: 160 });
  assert.ok(candidates.length < 10);
  assert.equal(candidates[0]?.id, 'grid-0');
});

test('spatial index narrows a 10,000-element canvas to local candidates', () => {
  const elements = Array.from({ length: 10_000 }, (_, index) =>
    makeRect(
      `large-grid-${index}`,
      (index % 100) * 220,
      Math.floor(index / 100) * 140
    )
  );
  const bounds = new Map(elements.map((element) => [element.id, getElementBounds(element)] as const));
  const index = buildCanvasSpatialIndex(elements, bounds);
  const candidates = queryCanvasSpatialIndex(index, { x: 0, y: 0, width: 240, height: 160 });

  assert.equal(candidates[0]?.id, 'large-grid-0');
  assert.ok(candidates.length < 20, `Expected local query to return fewer than 20 candidates, got ${candidates.length}`);
  assert.ok(candidates.length < elements.length / 100);
});

test('RoughJS cache reuses geometry and respects its LRU size limit', () => {
  clearRoughCache();
  resetRoughCacheStats();
  setRoughCacheLimit(2);
  const shape = makeRect('cache-a', 0, 0);
  generateElementPaths(shape, 'light', new Map());
  const afterMiss = getRoughCacheStats();
  generateElementPaths(shape, 'light', new Map());
  const afterHit = getRoughCacheStats();
  assert.ok(afterMiss.misses > 0);
  assert.ok(afterHit.hits > afterMiss.hits);

  generateElementPaths({ ...shape, seed: shape.seed + 1 }, 'light', new Map());
  generateElementPaths({ ...shape, seed: shape.seed + 2 }, 'light', new Map());
  assert.ok(getRoughCacheStats().size <= 2);

  setRoughCacheLimit(2000);
  clearRoughCache();
  resetRoughCacheStats();
});

test('spatial index maps bound elements to their connectors', () => {
  const start = makeRect('bound-start', 0, 0);
  const end = makeRect('bound-end', 260, 0);
  const connector: CanvasElement = {
    ...makeRect('bound-connector', 160, 40, 100, 0),
    type: 'connector',
    startPoint: { x: 160, y: 40 },
    endPoint: { x: 260, y: 40 },
    startBindingId: start.id,
    endBindingId: end.id,
    connectorStyle: 'straight',
  };
  const elements = [start, end, connector];
  const bounds = new Map(elements.map((element) => [element.id, getElementBounds(element)] as const));
  const index = buildCanvasSpatialIndex(elements, bounds);

  assert.deepEqual(
    [...(index.boundConnectorIdsByElementId.get(start.id) ?? [])],
    [connector.id]
  );
  assert.deepEqual(
    [...(index.boundConnectorIdsByElementId.get(end.id) ?? [])],
    [connector.id]
  );
});

test('spatial index returns only intersecting elements in original z-order', () => {
  const elements = [
    makeRect('near-a', 0, 0),
    makeRect('far', 1200, 1200),
    makeRect('near-b', 80, 80),
    makeRect('oversized', -10000, -10000, 20000, 20000),
  ];
  const bounds = new Map(elements.map((element) => [element.id, getElementBounds(element)] as const));
  const index = buildCanvasSpatialIndex(elements, bounds, 128);
  const visible = queryCanvasSpatialIndex(index, { x: 0, y: 0, width: 200, height: 200 });
  assert.deepEqual(visible.map((element) => element.id), ['near-a', 'near-b', 'oversized']);
});

test('lasso geometry detects rectangle overlap and connector crossings', () => {
  const polygon = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  assert.equal(isBoundsIntersectingPolygon({ x: 20, y: 20, width: 30, height: 30 }, polygon), true);
  assert.equal(isBoundsIntersectingPolygon({ x: 140, y: 140, width: 30, height: 30 }, polygon), false);
  assert.equal(isPolylineIntersectingPolygon([{ x: -20, y: 50 }, { x: 120, y: 50 }], polygon), true);
  assert.equal(isPolylineIntersectingPolygon([{ x: -20, y: 140 }, { x: 120, y: 140 }], polygon), false);
});

test('screenToWorld and worldToScreen are exact inverses', () => {
  const vp = { panX: 120, panY: -80, zoom: 1.5 };
  const world = { x: 340, y: 210 };
  const screen = worldToScreen(world, vp);
  const back = screenToWorld(screen, vp);
  assert.ok(Math.abs(back.x - world.x) < 1e-6);
  assert.ok(Math.abs(back.y - world.y) < 1e-6);
});

test('zoomAtPoint keeps cursor world coordinate anchored', () => {
  const vp = { panX: 50, panY: 50, zoom: 1 };
  const cursor = { x: 450, y: 350 };
  const worldBefore = screenToWorld(cursor, vp);
  const nextVp = zoomAtPoint(vp, cursor, 2);
  const worldAfter = screenToWorld(cursor, nextVp);
  assert.ok(Math.abs(worldBefore.x - worldAfter.x) < 1e-3);
  assert.ok(Math.abs(worldBefore.y - worldAfter.y) < 1e-3);
});

test('edge anchor snapping attaches connector to rectangle and ellipse boundaries', () => {
  const rect = makeRect('r1', 100, 100, 200, 100);
  const rightEdge = getEdgeAnchorPoint(rect, { x: 500, y: 150 });
  assert.equal(Math.round(rightEdge.x), 300);
  assert.equal(Math.round(rightEdge.y), 150);

  const ellipse: CanvasElement = { ...rect, id: 'e1', type: 'ellipse' };
  const topEdge = getEdgeAnchorPoint(ellipse, { x: 200, y: 0 });
  assert.equal(Math.round(topEdge.x), 200);
  assert.equal(Math.round(topEdge.y), 100);

  const hexagon: CanvasElement = { ...rect, id: 'hex', type: 'hexagon' };
  const hexagonRight = getEdgeAnchorPoint(hexagon, { x: 500, y: 150 });
  assert.ok(hexagonRight.x < 300 && hexagonRight.x > 270);
  assert.equal(Math.round(hexagonRight.y), 150);

  const arrow: CanvasElement = { ...rect, id: 'arrow', type: 'arrowRight' };
  const arrowTip = getEdgeAnchorPoint(arrow, { x: 500, y: 150 });
  assert.equal(Math.round(arrowTip.x), 300);
  assert.equal(Math.round(arrowTip.y), 150);

  const diagonalTarget = { x: 500, y: 250 };
  const diagonalEdge = getEdgeAnchorPoint(ellipse, diagonalTarget);
  const normalizedEllipseDistance =
    ((diagonalEdge.x - 200) / 100) ** 2 + ((diagonalEdge.y - 150) / 50) ** 2;
  assert.ok(Math.abs(normalizedEllipseDistance - 1) < 1e-9);
  const rayCross =
    (diagonalEdge.x - 200) * (diagonalTarget.y - 150) -
    (diagonalEdge.y - 150) * (diagonalTarget.x - 200);
  assert.ok(Math.abs(rayCross) < 1e-8);

  const triangle: CanvasElement = { ...rect, id: 't1', type: 'triangle' };
  const apexEdge = getEdgeAnchorPoint(triangle, { x: 200, y: 0 });
  assert.equal(Math.round(apexEdge.x), 200);
  assert.equal(Math.round(apexEdge.y), 100);
});

test('connector anchors follow curved shape outlines instead of their bounding boxes', () => {
  const base = makeRect('anchor-target', 100, 100, 200, 100);
  const centerY = base.y + base.height / 2;
  const rightward = { x: base.x + base.width + 300, y: centerY };

  for (const type of ['star', 'heart', 'cloud'] as const) {
    const shape: CanvasElement = { ...base, id: type, type };
    const anchor = getEdgeAnchorPoint(shape, rightward);
    assert.ok(
      anchor.x < base.x + base.width - 1,
      `${type} anchor should follow its curved/indented outline, not the right bounding-box edge`
    );
    assert.ok(anchor.x > base.x + base.width * 0.65);
    assert.ok(Math.abs(anchor.y - centerY) < 1e-6);
  }

  const diagonalTarget = { x: base.x + base.width + 300, y: base.y + 20 };
  const cylinder: CanvasElement = { ...base, id: 'cylinder', type: 'cylinder' };
  const cylinderAnchor = getEdgeAnchorPoint(cylinder, diagonalTarget);
  assert.ok(Math.abs(cylinderAnchor.x - (base.x + base.width)) < 1e-6);

  const queue: CanvasElement = { ...base, id: 'queue', type: 'queue' };
  const queueAnchor = getEdgeAnchorPoint(queue, diagonalTarget);
  assert.ok(queueAnchor.x < base.x + base.width - 0.1);
  assert.ok(queueAnchor.x > base.x + base.width - 20);
});

test('curved and multi-point connectors expose their route geometry', () => {
  const start = { x: 10, y: 20 };
  const end = { x: 310, y: 180 };
  const curved = getConnectorPolyline(start, end, 'curved');
  assert.equal(curved.length, 21);
  assert.deepEqual(curved[0], start);
  assert.deepEqual(curved[curved.length - 1], end);
  assert.notDeepEqual(curved[5], { x: 85, y: 60 });

  const waypoints = [{ x: 120, y: 20 }, { x: 120, y: 180 }];
  assert.deepEqual(getConnectorPolyline(start, end, 'multi', waypoints), [
    start,
    ...waypoints,
    end,
  ]);
});

test('connector label midpoint follows total route length', () => {
  const curved = getConnectorPolyline({ x: 10, y: 20 }, { x: 310, y: 180 }, 'curved');
  const midpoint = getConnectorMidpoint(curved);
  assert.ok(Math.abs(midpoint.x - 160) < 1);
  assert.ok(Math.abs(midpoint.y - 100) < 1);
});

test('elbow connector polyline routes cleanly through midpoint', () => {
  const poly = getConnectorPolyline({ x: 0, y: 0 }, { x: 200, y: 100 }, 'elbow');
  assert.equal(poly.length, 4);
  assert.deepEqual(poly[1], { x: 100, y: 0 });
  assert.deepEqual(poly[2], { x: 100, y: 100 });
});

test('hit testing detects points inside shapes and along bound connectors', () => {
  const a = makeRect('a', 0, 0, 100, 60);
  const b = makeRect('b', 220, 0, 100, 60);
  const { connector } = createLinkedShapeToRight(a, 'b', 'c1', 1, 2);
  connector.endBindingId = b.id;
  const map = new Map<string, CanvasElement>([
    ['a', a],
    ['b', b],
    ['c1', connector],
  ]);

  assert.equal(isPointInElement({ x: 50, y: 30 }, a, map), true);
  assert.equal(isPointInElement({ x: 150, y: 30 }, a, map), false);
  const { start, end } = getConnectorEndpoints(connector, map);
  assert.equal(Math.round(start.x), 100);
  assert.equal(Math.round(end.x), 220);
  assert.equal(isPointInElement({ x: 160, y: 30 }, connector, map), true);
});

test('createLinkedShapeToRight positions new shape to the right with bound connector', () => {
  const src = makeRect('s1', 50, 100, 160, 80);
  const { shape, connector } = createLinkedShapeToRight(src, 's2', 'conn1', 10, 20);
  assert.equal(shape.x, 50 + 160 + 110);
  assert.equal(shape.y, 100);
  assert.equal(connector.startBindingId, 's1');
  assert.equal(connector.endBindingId, 's2');
  assert.equal(connector.startAnchorId, 'east');
  assert.equal(connector.endAnchorId, 'west');
});


test('named connector ports stay on the outline and rotate with their shape', () => {
  const rect = makeRect('ports', 0, 0, 100, 60);
  assert.deepEqual(getNamedAnchorPoint(rect, 'north'), { x: 50, y: 0 });
  assert.deepEqual(getNamedAnchorPoint(rect, 'east'), { x: 100, y: 30 });
  assert.deepEqual(getNamedAnchorPoint(rect, 'south'), { x: 50, y: 60 });
  assert.deepEqual(getNamedAnchorPoint(rect, 'west'), { x: 0, y: 30 });

  const rotated = { ...rect, angle: Math.PI / 2 };
  const rotatedEast = getNamedAnchorPoint(rotated, 'east');
  assert.ok(Math.abs(rotatedEast.x - 50) < 1e-8);
  assert.ok(Math.abs(rotatedEast.y - 80) < 1e-8);
});

test('connector snapping chooses the nearest explicit port and ignores shape interiors', () => {
  const rect = makeRect('snap-ports', 0, 0, 100, 60);
  const east = findSnapAnchor({ x: 103, y: 31 }, [rect]);
  assert.equal(east?.element.id, rect.id);
  assert.equal(east?.anchorId, 'east');
  assert.deepEqual(east?.point, { x: 100, y: 30 });
  assert.equal(findSnapAnchor({ x: 50, y: 30 }, [rect]), null);
  const compact = makeRect('compact-port', 200, 0, 30, 30);
  assert.equal(findSnapAnchor({ x: 215, y: 15 }, [compact]), null);
});

test('bound connector cardinal ports follow move, resize and rotation', () => {
  const source = makeRect('port-source', 0, 0, 100, 60);
  const target = makeRect('port-target', 220, 0, 100, 60);
  const connector: CanvasElement = {
    ...makeRect('port-connector', 100, 30, 120, 0),
    type: 'connector',
    startPoint: { x: 100, y: 30 },
    endPoint: { x: 220, y: 30 },
    startBindingId: source.id,
    endBindingId: target.id,
    startAnchorId: 'east',
    endAnchorId: 'west',
  };
  const map = new Map<string, CanvasElement>([
    [source.id, source],
    [target.id, target],
    [connector.id, connector],
  ]);

  let endpoints = getConnectorEndpoints(connector, map);
  assert.deepEqual(endpoints, { start: { x: 100, y: 30 }, end: { x: 220, y: 30 } });

  const movedSource = { ...source, x: 30 };
  const resizedTarget = { ...target, x: 250, width: 140 };
  map.set(source.id, movedSource);
  map.set(target.id, resizedTarget);
  endpoints = getConnectorEndpoints(connector, map);
  assert.deepEqual(endpoints, { start: { x: 130, y: 30 }, end: { x: 250, y: 30 } });

  map.set(source.id, { ...movedSource, angle: Math.PI / 2 });
  endpoints = getConnectorEndpoints(connector, map);
  assert.ok(Math.abs(endpoints.start.x - 80) < 1e-8);
  assert.ok(Math.abs(endpoints.start.y - 80) < 1e-8);
});

test('applyResize enforces minimum dimensions from north-west handle', () => {
  const resized = applyResize({ x: 100, y: 100, width: 100, height: 100 }, 'nw', 90, 90, 24);
  assert.equal(resized.width, 24);
  assert.equal(resized.height, 24);
  assert.equal(resized.x, 176);
  assert.equal(resized.y, 176);
});

test('computeFitViewport centers diagram inside viewport', () => {
  const els = [makeRect('r1', 0, 0, 200, 100), makeRect('r2', 400, 200, 200, 100)];
  const vp = computeFitViewport(els, 1440, 900);
  assert.ok(vp.zoom > 0.2 && vp.zoom <= 1.5);
});

test('diagramCode round-trips nodes and bound edges cleanly', () => {
  const src = [
    'rect API "Passerelle API" [blue]',
    'db DB "Base PostgreSQL" [green]',
    'API -> DB : "Requêtes SQL"',
  ].join('\n');

  const elements = parseDiagramCodeToElements(src);
  assert.equal(elements.length, 3);
  const serialized = serializeElementsToDiagramCode(elements);
  assert.match(serialized, /N1 = Passerelle API \[rectangle, blue\]/);
  assert.match(serialized, /N2 = Base PostgreSQL \[cylinder, green\]/);
  assert.match(serialized, /N1 -> N2: Requêtes SQL/);
});


test('Diagram-as-Code replaces only its own generated elements', () => {
  const existingShape = makeRect('existing-shape', 10, 20);
  const existingImage: CanvasElement = { ...makeRect('existing-image', 30, 40), type: 'image' };
  const firstGenerated = namespaceDiagramElements(
    [makeRect('node', 100, 100)],
    'diagram-panel-1'
  );
  const board = [existingShape, existingImage, ...firstGenerated];

  const replacement = namespaceDiagramElements(
    [makeRect('node', 200, 200)],
    'diagram-panel-1'
  );
  const merged = mergeDiagramElements(board, replacement, 'diagram-panel-1');

  assert.deepEqual(merged.slice(0, 2).map((element) => element.id), [
    'existing-shape',
    'existing-image',
  ]);
  assert.equal(merged.length, 3);
  assert.equal(merged[2].x, 200);
  assert.equal(merged[2].diagramGroupId, 'diagram-panel-1');
});

test('Diagram-as-Code namespaces element IDs and connector bindings', () => {
  const nodeA = makeRect('node-a', 0, 0);
  const nodeB = makeRect('node-b', 200, 0);
  const connector: CanvasElement = {
    ...makeRect('edge-ab', 160, 40),
    type: 'connector',
    startBindingId: 'node-a',
    endBindingId: 'node-b',
  };

  const namespaced = namespaceDiagramElements([nodeA, nodeB, connector], 'diagram-x');
  assert.equal(namespaced[0].id, 'diagram-x:node-a');
  assert.equal(namespaced[2].startBindingId, 'diagram-x:node-a');
  assert.equal(namespaced[2].endBindingId, 'diagram-x:node-b');
});
test('Diagram-as-Code parses and compiles expanded shape aliases', () => {
  const elements = compileDiagramToElements([
    'flowchart',
    'heartNode = Customer [heart, pink]',
    'inputNode = Manual entry [manualInput, blue]',
    'heartNode -> inputNode',
  ].join('\n'));

  const shapes = elements.filter((element) => element.type !== 'connector');
  assert.equal(shapes.length, 2);
  assert.equal(shapes[0].type, 'heart');
  assert.equal(shapes[1].type, 'manualInput');
});

test('Diagram-as-Code supports device frames and wireframe aliases', () => {
  const elements = compileDiagramToElements([
    'flowchart',
    'phone = Mobile [phone]',
    'browser = Web [browser]',
    'button = Submit [button]',
    'field = Email [input]',
    'phone -> browser -> button -> field',
  ].join('\n'));
  const shapes = elements.filter((element) => element.type !== 'connector');
  assert.deepEqual(shapes.map((element) => element.type), [
    'phoneFrame',
    'browserFrame',
    'wireButton',
    'wireInput',
  ]);
});

test('Diagram-as-Code compiles chart directives into editable chart objects', () => {
  const cases = [
    { source: ['chart bar', 'January: 10', 'February: 20'].join('\n'), kind: 'bar' },
    { source: ['chart line', 'January: 10', 'February: 20'].join('\n'), kind: 'line' },
    { source: ['chart pie', 'January: 10', 'February: 20'].join('\n'), kind: 'pie' },
  ] as const;

  for (const item of cases) {
    const elements = compileDiagramToElements(item.source);
    assert.equal(elements.length, 1);
    assert.equal(elements[0].type, 'chart');
    assert.equal(elements[0].chartKind, item.kind);
    assert.equal(elements[0].text, 'January\t10\nFebruary\t20');
    if (item.kind === 'line') {
      const serialized = serializeElementsToKoboyoCode(elements);
      assert.match(serialized, /^chart line/);
      const roundTrip = compileDiagramToElements(serialized);
      assert.equal(roundTrip[0].type, 'chart');
      assert.equal(roundTrip[0].chartKind, 'line');
      assert.equal(roundTrip[0].text, elements[0].text);
    }
  }
});

test('BPMN and state-machine DSL map semantic nodes to native shapes', () => {
  const bpmn = compileDiagramToElements([
    'bpmn',
    'start = Start [startEvent]',
    'review = Review [userTask]',
    'decision = Decision [exclusiveGateway]',
    'finish = Finish [endEvent]',
    'start -> review -> decision -> finish',
  ].join('\n'));
  assert.deepEqual(
    bpmn.filter((element) => element.type !== 'connector').map((element) => element.type),
    ['ellipse', 'rectangle', 'diamond', 'doubleCircle']
  );

  const stateMachine = compileDiagramToElements([
    'statemachine',
    'initial = Initial [initialState]',
    'working = Working [state]',
    'final = Final [finalState]',
    'initial -> working -> final',
  ].join('\n'));
  assert.deepEqual(
    stateMachine.filter((element) => element.type !== 'connector').map((element) => element.type),
    ['ellipse', 'rectangle', 'doubleCircle']
  );
});

test('Diagram-as-Code reports line-numbered diagnostics for malformed lines', () => {
  const ast = parseDiagramSource([
    'flowchart',
    'start = Start [ellipse]',
    'this line is not valid syntax !!!',
    'start -> finish',
  ].join('\n'));
  assert.equal(ast.diagnostics?.length, 1);
  assert.equal(ast.diagnostics?.[0].line, 3);
  assert.equal(ast.diagnostics?.[0].severity, 'warning');
});

test('embed URLs reject unsafe schemes and normalize common share URLs', () => {
  assert.equal(getSafeEmbedUrl('javascript:alert(1)'), undefined);
  assert.equal(getSafeEmbedUrl('https://example.com/path'), 'https://example.com/path');
  assert.equal(
    getSafeEmbedUrl('https://youtu.be/abcdefghijk'),
    'https://www.youtube-nocookie.com/embed/abcdefghijk'
  );
});

test('Diagram-as-Code reports unclosed blocks, stray braces and malformed fields', () => {
  const unclosed = parseDiagramSource('erd\nUser = Utilisateur [rectangle] {\n  id: uuid PK');
  assert.equal(unclosed.diagnostics?.[0]?.severity, 'error');
  assert.equal(unclosed.diagnostics?.[0]?.line, 2);

  const malformed = parseDiagramSource('erd\nUser = Utilisateur [rectangle] {\n  champ invalide\n}');
  assert.equal(malformed.diagnostics?.[0]?.severity, 'warning');
  assert.equal(malformed.diagnostics?.[0]?.line, 3);

  const strayBrace = parseDiagramSource('}\nA = Application');
  assert.equal(strayBrace.diagnostics?.[0]?.severity, 'error');
  assert.equal(strayBrace.diagnostics?.[0]?.line, 1);
});

test('inline Markdown parses safe text formatting without HTML', () => {
  const runs = parseInlineMarkdown('A **bold** *italic* __underlined__ ~~removed~~ `code`');
  assert.deepEqual(runs, [
    { text: 'A ' },
    { text: 'bold', bold: true },
    { text: ' ' },
    { text: 'italic', italic: true },
    { text: ' ' },
    { text: 'underlined', underline: true },
    { text: ' ' },
    { text: 'removed', strikethrough: true },
    { text: ' ' },
    { text: 'code', code: true },
  ]);
});

test('inline Markdown links allow only safe HTTP and HTTPS destinations', () => {
  assert.deepEqual(parseInlineMarkdown('Open [documentation](https://example.com/guide)'), [
    { text: 'Open ' },
    { text: 'documentation', href: 'https://example.com/guide' },
  ]);

  assert.deepEqual(parseInlineMarkdown('[unsafe](javascript:alert(1))'), [
    { text: '[unsafe](javascript:alert(1))' },
  ]);

  assert.deepEqual(parseInlineMarkdown('[relative](../guide)'), [
    { text: '[relative](../guide)' },
  ]);
});

test('web embed URLs are normalized safely and reject executable schemes', () => {
  assert.equal(
    getSafeEmbedUrl('https://www.youtube.com/watch?v=AbCdEf12345'),
    'https://www.youtube-nocookie.com/embed/AbCdEf12345'
  );
  assert.equal(
    getSafeEmbedUrl('https://youtu.be/AbCdEf12345'),
    'https://www.youtube-nocookie.com/embed/AbCdEf12345'
  );
  assert.match(getSafeEmbedUrl('https://www.google.com/maps/place/Paris') ?? '', /output=embed/);
  assert.equal(getSafeEmbedUrl('javascript:alert(1)'), undefined);
  assert.equal(getSafeEmbedUrl('data:text/html,hello'), undefined);
});

test('expanded native shape catalog produces SVG paths', () => {
  const shapeTypes: ShapeType[] = [
    'parallelogram',
    'trapezoid',
    'hexagon',
    'pentagon',
    'octagon',
    'heart',
    'cross',
    'plus',
    'bolt',
    'document',
    'predefinedProcess',
    'manualInput',
    'checkbox',
    'crossbox',
    'arrowUp',
    'arrowDown',
    'arrowLeft',
    'arrowRight',
    'chevron',
    'cube',
    'actor',
    'doubleCircle',
    'card',
    'delay',
    'forkJoin',
    'multiDocument',
    'multiProcess',
    'package',
    'component',
    'brace',
    'phoneFrame',
    'tabletFrame',
    'browserFrame',
    'desktopFrame',
    'swimlane',
    'verticalSwimlane',
    'boundary',
    'wireButton',
    'wireInput',
    'wireCheckbox',
    'wireRadio',
    'wireToggle',
    'wireDropdown',
    'wireCard',
    'wireBadge',
    'wireProgress',
    'wireAlert',
    'wireNavbar',
    'wireTabs',
    'wireAvatar',
    'wireImage',
    'wireTextArea',
    'wireModal',
    'stepBadge',
  ];

  for (const type of shapeTypes) {
    const shape: CanvasElement = { ...makeRect(`shape-${type}`, 0, 0), type };
    const rendered = generateElementPaths(shape, 'light', new Map());
    assert.ok(rendered.paths.length > 0, `expected SVG paths for ${type}`);
  }
});


test('structured TSV parsing and serialization preserve empty cells', () => {
  const rows = parseTsvRows('Nom\tValeur\r\nAlpha\t12\r\nBeta\t', []);
  assert.deepEqual(rows, [['Nom', 'Valeur'], ['Alpha', '12'], ['Beta', '']]);
  assert.equal(serializeTsvRows(rows), 'Nom\tValeur\nAlpha\t12\nBeta\t');
});

test('chart data validation reports missing labels, invalid numbers and negative values', () => {
  assert.deepEqual(validateChartRows([
    ['Produit A', '12'],
    ['', '8'],
    ['Produit C', 'abc'],
    ['Produit D', '-2'],
  ]), [
    'Ligne 2 : le libellé est obligatoire.',
    'Ligne 3 : toutes les valeurs des séries doivent être numériques.',
    'Ligne 4 : les valeurs négatives ne sont pas prises en charge.',
  ]);
  assert.deepEqual(validateChartRows([['Produit A', '0']]), []);
  assert.deepEqual(validateChartRows([['Produit A', '12', 'série non prise en charge']], 'pie'), [
    'Ligne 1 : ce type de graphique accepte deux colonnes au maximum.',
  ]);
});

test('bar, line and area charts validate multiple numeric series', () => {
  assert.deepEqual(validateChartRows([
    ['Janvier', '12', '8'],
    ['Février', '16', '11'],
  ], 'bar'), []);
  assert.deepEqual(validateChartRows([['Janvier', '12', '']], 'line'), [
    'Ligne 1 : toutes les séries doivent avoir une valeur.',
  ]);
  assert.deepEqual(validateChartRows([['Janvier', '12', 'abc']], 'area'), [
    'Ligne 1 : toutes les valeurs des séries doivent être numériques.',
  ]);
  assert.deepEqual(validateChartRows([['Janvier', '12', '8']], 'pie'), [
    'Ligne 1 : ce type de graphique accepte deux colonnes au maximum.',
  ]);
});

test('scatter and quadrant charts validate numeric X/Y coordinates', () => {
  assert.deepEqual(validateChartRows([['2', '8'], ['-3', '4'], ['5.5', '-1']], 'scatter'), []);
  assert.deepEqual(validateChartRows([['A', '8']], 'scatter'), [
    'Ligne 1 : X et Y doivent être des nombres valides.',
  ]);
  assert.deepEqual(validateChartRows([['', '8']], 'quadrant'), [
    'Ligne 1 : les coordonnées X et Y sont obligatoires.',
  ]);
});

test('radar and circular charts enforce meaningful data', () => {
  assert.deepEqual(validateChartRows([['A', '4'], ['B', '7']], 'radar'), [
    'Un graphique radar nécessite au moins trois dimensions.',
  ]);
  assert.deepEqual(validateChartRows([['A', '0'], ['B', '0']], 'donut'), [
    'La somme des valeurs doit être supérieure à zéro.',
  ]);
  assert.deepEqual(validateChartRows([['A', '4'], ['B', '7'], ['C', '2']], 'radar'), []);
});
