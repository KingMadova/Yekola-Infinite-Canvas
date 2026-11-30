import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDiagramSource } from './parser';
import {
  compileDiagramToElements,
  serializeElementsToKoboyoCode,
} from './compiler';

test('parses Koboyo flowchart attributes, icons, bold strokes, and relation operators', () => {
  const src = [
    'flowchart',
    'user = Utilisateur [icon: user, blue, textSize: large]',
    'api = API Gateway [diamond, purple, bold, typeface: mono]',
    'db = PostgreSQL [cylinder, green, solid]',
    'user -> api: HTTPS',
    'api <-> db: Sync',
    'api --> db: Backup',
    'user - api',
  ].join('\n');

  const ast = parseDiagramSource(src);
  assert.equal(ast.kind, 'flowchart');
  assert.equal(ast.nodes.length, 3);
  assert.equal(ast.nodes[0].shape, 'icon');
  assert.equal(ast.nodes[0].iconName, 'User');
  assert.equal(ast.nodes[0].fontSize, 24);
  assert.equal(ast.nodes[1].strokeWidth, 4);
  assert.equal(ast.nodes[1].fontFamily, 'JetBrains Mono');
  assert.equal(ast.nodes[2].shape, 'cylinder');
  assert.equal(ast.nodes[2].fillStyle, 'solid');
  assert.equal(ast.edges.length, 4);

  const elements = compileDiagramToElements(src);
  const connectors = elements.filter((e) => e.type === 'connector');
  assert.equal(connectors.length, 4);
  // <-> has both arrow heads
  assert.equal(connectors[1].connectorArrowStart, true);
  assert.equal(connectors[1].connectorArrowEnd, true);
  // --> is dashed
  assert.equal(connectors[2].strokeStyle, 'dashed');
  // - has no arrowheads
  assert.equal(connectors[3].connectorArrowStart, false);
  assert.equal(connectors[3].connectorArrowEnd, false);
});

test('compiles sequence diagrams with lifelines and horizontal messages', () => {
  const src = [
    'sequence',
    'c = Client [rectangle, blue]',
    's = Serveur [rectangle, green]',
    'c -> s: Request',
    's --> c: Response',
  ].join('\n');

  const elements = compileDiagramToElements(src);
  const actors = elements.filter((e) => e.id.startsWith('seq_actor_'));
  const lifelines = elements.filter((e) => e.id.startsWith('seq_life_'));
  const msgs = elements.filter((e) => e.id.startsWith('seq_msg_'));
  assert.equal(actors.length, 2);
  assert.equal(lifelines.length, 2);
  assert.equal(msgs.length, 2);
  assert.equal(msgs[1].strokeStyle, 'dashed');
});

test('compiles ERD / Class entity blocks with fields into sized boxes', () => {
  const src = [
    'erd',
    'User = Utilisateur [rectangle, blue] {',
    '  id: uuid PK',
    '  email: string',
    '  role: enum',
    '}',
    'Post = Article [rectangle, green] {',
    '  id: uuid PK',
    '  author_id: uuid FK',
    '}',
    'User -> Post: 1..N',
  ].join('\n');

  const elements = compileDiagramToElements(src);
  const nodes = elements.filter((e) => e.type === 'rectangle');
  assert.equal(nodes.length, 2);
  assert.match(nodes[0].text, /email: string/);
  assert.ok(nodes[0].height > 100);
});

test('compiles mindmap, orgchart, and bar/line/pie charts', () => {
  const mindmapEls = compileDiagramToElements(
    'mindmap\nroot = Idée [ellipse, blue]\na = Piste 1 [rectangle, green]\nroot - a'
  );
  assert.equal(mindmapEls.filter((e) => e.type !== 'connector').length, 2);

  const barEls = compileDiagramToElements(
    'chart bar\nJan: 20 [blue]\nFév: 80 [green]'
  );
  assert.ok(barEls.some((e) => e.type === 'rectangle' && e.text === '80'));

  const lineEls = compileDiagramToElements(
    'chart line\nQ1: 10 [blue]\nQ2: 50 [green]'
  );
  assert.ok(lineEls.some((e) => e.type === 'ellipse' && e.text === '50'));

  const pieEls = compileDiagramToElements(
    'chart pie\nWeb: 60 [blue]\nMobile: 40 [purple]'
  );
  assert.ok(pieEls.some((e) => e.type === 'ellipse' && e.text.includes('Web: 60')));
});

test('serializes compiled canvas elements back to Koboyo DSL', () => {
  const els = compileDiagramToElements(
    'flowchart\nA = Frontend [rectangle, blue]\nB = Cache [cylinder, teal]\nA <-> B: Sync'
  );
  const code = serializeElementsToKoboyoCode(els);
  assert.match(code, /^flowchart/);
  assert.match(code, /N1 = Frontend \[rectangle, blue\]/);
  assert.match(code, /N2 = Cache \[cylinder, teal\]/);
  assert.match(code, /N1 <-> N2: Sync/);
});
