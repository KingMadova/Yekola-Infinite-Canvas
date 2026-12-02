#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const count = Number(process.argv[2] ?? 1000);
if (!Number.isSafeInteger(count) || count < 1 || count > 50_000) {
  console.error('Usage: node scripts/generate-canvas-benchmark.mjs <1..50000> [output.json]');
  process.exit(1);
}

const outputPath = resolve(process.argv[3] ?? `.local-benchmarks/canvas-${count}.json`);
const shapeCount = Math.ceil(count * 0.9);
const connectorCount = count - shapeCount;

function makeShape(index) {
  const column = index % 100;
  const row = Math.floor(index / 100);
  const type = index % 5 === 0 ? 'ellipse' : 'rectangle';
  return {
    id: `bench-node-${index}`,
    type,
    x: column * 220,
    y: row * 150,
    width: 140,
    height: 82,
    angle: index % 17 === 0 ? 0.12 : 0,
    seed: index + 1000,
    strokeColor: '#334155',
    fillColor: index % 3 === 0 ? '#D0EBFF' : '#D3F9D8',
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Inter',
    fontSize: 14,
    text: `Élément ${index + 1}`,
  };
}

const shapes = Array.from({ length: shapeCount }, (_, index) => makeShape(index));
const connectors = Array.from({ length: connectorCount }, (_, index) => {
  let startIndex = Math.min(index * 9, shapeCount - 2);
  if (startIndex % 100 === 99) startIndex -= 1;
  const start = shapes[startIndex];
  const end = shapes[startIndex + 1];
  const startPoint = { x: start.x + start.width, y: start.y + start.height / 2 };
  const endPoint = { x: end.x, y: end.y + end.height / 2 };
  return {
    id: `bench-connector-${index}`,
    type: 'connector',
    x: startPoint.x,
    y: startPoint.y,
    width: endPoint.x - startPoint.x,
    height: endPoint.y - startPoint.y,
    angle: 0,
    seed: 50_000 + index,
    strokeColor: '#64748B',
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2,
    strokeStyle: index % 2 === 0 ? 'solid' : 'dashed',
    fontFamily: 'Inter',
    fontSize: 12,
    text: '',
    startPoint,
    endPoint,
    startBindingId: start.id,
    endBindingId: end.id,
    connectorStyle: 'straight',
    connectorArrowEnd: true,
  };
});

const document = {
  version: 1,
  title: `Yekola performance benchmark — ${count} éléments`,
  theme: 'light',
  showGrid: false,
  viewport: { panX: 80, panY: 30, zoom: 1 },
  elements: [...shapes, ...connectors],
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(document));
console.log(`Generated ${document.elements.length} elements: ${outputPath}`);
