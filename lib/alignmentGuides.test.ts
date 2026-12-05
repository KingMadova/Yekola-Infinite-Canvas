import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAlignmentGuides } from './alignmentGuides';

test('aligns a moving edge to a candidate and returns a vertical guide', () => {
  const result = computeAlignmentGuides(
    { x: 104, y: 20, width: 80, height: 40 },
    [{ id: 'target', bounds: { x: 100, y: 100, width: 120, height: 60 } }],
    6
  );

  assert.equal(result.offsetX, -4);
  assert.equal(result.guides[0]?.axis, 'vertical');
  assert.equal(result.guides[0]?.position, 100);
  assert.equal(result.guides[0]?.start, 20);
  assert.equal(result.guides[0]?.end, 160);
});

test('aligns vertical centers independently from horizontal alignment', () => {
  const result = computeAlignmentGuides(
    { x: 20, y: 58, width: 60, height: 40 },
    [{ id: 'target', bounds: { x: 200, y: 50, width: 80, height: 60 } }],
    6
  );

  assert.equal(result.offsetY, 2);
  assert.deepEqual(result.guides.map((guide) => guide.axis), ['horizontal']);
  assert.equal(result.guides[0]?.position, 80);
});

test('returns both guides when x and y alignments are within tolerance', () => {
  const result = computeAlignmentGuides(
    { x: 102, y: 103, width: 40, height: 40 },
    [{ id: 'target', bounds: { x: 100, y: 100, width: 40, height: 40 } }],
    6
  );

  assert.equal(result.offsetX, -2);
  assert.equal(result.offsetY, -3);
  assert.equal(result.guides.length, 2);
});

test('accepts an alignment exactly at the tolerance boundary', () => {
  const result = computeAlignmentGuides(
    { x: 106, y: 200, width: 40, height: 40 },
    [{ id: 'target', bounds: { x: 100, y: 400, width: 40, height: 40 } }],
    6
  );

  assert.equal(result.offsetX, -6);
  assert.equal(result.guides[0]?.position, 100);
});

test('does not snap when every alignment is outside tolerance', () => {
  const result = computeAlignmentGuides(
    { x: 20, y: 20, width: 40, height: 40 },
    [{ id: 'far', bounds: { x: 100, y: 100, width: 40, height: 40 } }],
    6
  );

  assert.deepEqual(result, { offsetX: 0, offsetY: 0, guides: [] });
});

test('uses the smallest absolute correction when multiple candidates match', () => {
  const result = computeAlignmentGuides(
    { x: 104, y: 200, width: 40, height: 40 },
    [
      { id: 'farther', bounds: { x: 100, y: 400, width: 40, height: 40 } },
      { id: 'closer', bounds: { x: 103, y: 500, width: 40, height: 40 } },
    ],
    6
  );

  assert.equal(result.offsetX, -1);
  assert.equal(result.guides[0]?.position, 103);
});
