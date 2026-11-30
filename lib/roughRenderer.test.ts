import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearRoughCache,
  generateElementPaths,
  getRoughCacheStats,
  resetRoughCacheStats,
  setRoughCacheLimit,
} from './roughRenderer';
import { CanvasElement, DEFAULT_STYLE } from './types';

function makeShape(
  id: string,
  overrides: Partial<CanvasElement> = {}
): CanvasElement {
  return {
    id,
    type: 'rectangle',
    x: 100,
    y: 120,
    width: 180,
    height: 90,
    angle: 0,
    seed: 101,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: DEFAULT_STYLE.fillColor,
    fillStyle: DEFAULT_STYLE.fillStyle,
    strokeWidth: DEFAULT_STYLE.strokeWidth,
    strokeStyle: DEFAULT_STYLE.strokeStyle,
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: DEFAULT_STYLE.fontSize,
    text: 'Bloc',
    ...overrides,
  };
}

test('roughRenderer caches identical shape geometry and invalidates on visual change', () => {
  clearRoughCache();
  setRoughCacheLimit(2000);
  resetRoughCacheStats();

  const shape = makeShape('r1');
  const map = new Map<string, CanvasElement>([[shape.id, shape]]);

  const first = generateElementPaths(shape, 'light', map);
  assert.ok(first.paths.length > 0);
  assert.equal(getRoughCacheStats().misses, 1);
  assert.equal(getRoughCacheStats().hits, 0);

  // Moving position (x, y) alone preserves cached local RoughJS path
  const moved: CanvasElement = { ...shape, x: 420, y: 310 };
  const second = generateElementPaths(moved, 'light', map);
  assert.equal(second, first);
  assert.equal(getRoughCacheStats().hits, 1);
  assert.equal(getRoughCacheStats().misses, 1);

  // Changing theme or size triggers a new cache entry
  const darkRes = generateElementPaths(moved, 'dark', map);
  assert.notEqual(darkRes, first);
  assert.equal(getRoughCacheStats().misses, 2);

  const resizedRes = generateElementPaths({ ...moved, width: 240 }, 'light', map);
  assert.notEqual(resizedRes, first);
  assert.equal(getRoughCacheStats().misses, 3);
});

test('roughRenderer caches connectors and freehand strokes with proper invalidation', () => {
  clearRoughCache();
  setRoughCacheLimit(2000);
  resetRoughCacheStats();

  const a = makeShape('a', { x: 0, y: 0, width: 100, height: 60 });
  const b = makeShape('b', { x: 250, y: 0, width: 100, height: 60 });
  const conn: CanvasElement = {
    id: 'c1',
    type: 'connector',
    x: 100,
    y: 30,
    width: 150,
    height: 0,
    angle: 0,
    seed: 77,
    strokeColor: 'ink',
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 14,
    text: '',
    startPoint: { x: 100, y: 30 },
    endPoint: { x: 250, y: 30 },
    startBindingId: 'a',
    endBindingId: 'b',
    connectorStyle: 'elbow',
  };
  const map1 = new Map<string, CanvasElement>([
    ['a', a],
    ['b', b],
    ['c1', conn],
  ]);

  const res1 = generateElementPaths(conn, 'light', map1);
  const res2 = generateElementPaths(conn, 'light', map1);
  assert.equal(res1, res2);
  assert.equal(getRoughCacheStats().hits, 1);

  // Moving bound target invalidates connector path via resolved endpoints
  const bMoved = { ...b, y: 120 };
  const map2 = new Map<string, CanvasElement>([
    ['a', a],
    ['b', bMoved],
    ['c1', conn],
  ]);
  const res3 = generateElementPaths(conn, 'light', map2);
  assert.notEqual(res3, res1);
  assert.equal(getRoughCacheStats().misses, 2);

  // Freehand point caching
  const free: CanvasElement = makeShape('f1', {
    type: 'freehand',
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 12 },
      { x: 45, y: 24 },
    ],
  });
  const free1 = generateElementPaths(free, 'light', map2);
  const free2 = generateElementPaths(free, 'light', map2);
  assert.equal(free1, free2);
  assert.equal(getRoughCacheStats().hits, 2);
});

test('roughRenderer enforces bounded LRU eviction', () => {
  clearRoughCache();
  setRoughCacheLimit(3);
  resetRoughCacheStats();

  const map = new Map<string, CanvasElement>();
  const s1 = makeShape('s1', { seed: 1 });
  const s2 = makeShape('s2', { seed: 2 });
  const s3 = makeShape('s3', { seed: 3 });
  const s4 = makeShape('s4', { seed: 4 });

  generateElementPaths(s1, 'light', map);
  generateElementPaths(s2, 'light', map);
  generateElementPaths(s3, 'light', map);
  assert.equal(getRoughCacheStats().size, 3);

  // Access s1 to promote it as most-recently-used; s2 becomes LRU
  generateElementPaths(s1, 'light', map);
  assert.equal(getRoughCacheStats().hits, 1);

  // Insert s4 -> evicts s2, keeps s1, s3, s4
  generateElementPaths(s4, 'light', map);
  assert.equal(getRoughCacheStats().size, 3);

  // s1 is still cached (hit), s2 was evicted (miss)
  generateElementPaths(s1, 'light', map);
  assert.equal(getRoughCacheStats().hits, 2);

  const missesBefore = getRoughCacheStats().misses;
  generateElementPaths(s2, 'light', map);
  assert.equal(getRoughCacheStats().misses, missesBefore + 1);

  setRoughCacheLimit(2000);
  clearRoughCache();
});
