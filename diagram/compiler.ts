import {
  CanvasElement,
  DEFAULT_STYLE,
  PALETTE_COLORS,
} from '@/types/canvas';
import { DiagramAST, DiagramEdgeAST, DiagramNodeAST, parseDiagramSource } from './parser';

function makeSeed(i: number): number {
  return 1000 + i * 137;
}

function buildConnector(
  id: string,
  fromEl: CanvasElement,
  toEl: CanvasElement,
  edge: DiagramEdgeAST,
  seed: number,
  connectorStyle: 'straight' | 'elbow' = 'elbow'
): CanvasElement {
  const startPoint = {
    x: fromEl.x + fromEl.width,
    y: fromEl.y + fromEl.height / 2,
  };
  const endPoint = {
    x: toEl.x,
    y: toEl.y + toEl.height / 2,
  };
  return {
    id,
    type: 'connector',
    x: startPoint.x,
    y: startPoint.y,
    width: endPoint.x - startPoint.x,
    height: endPoint.y - startPoint.y,
    angle: 0,
    seed,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: edge.op === '-->' ? 'dashed' : 'solid',
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 14,
    text: edge.label,
    startPoint,
    endPoint,
    startBindingId: fromEl.id,
    endBindingId: toEl.id,
    connectorStyle,
    connectorArrowStart: edge.op === '<->',
    connectorArrowEnd: edge.op === '->' || edge.op === '-->' || edge.op === '<->',
  };
}

function compileSequence(ast: DiagramAST): CanvasElement[] {
  const result: CanvasElement[] = [];
  const colGap = 240;
  const headerY = 100;
  const lifelineTop = headerY + 76;
  const msgStep = 78;
  const lifelineBottom = lifelineTop + Math.max(2, ast.edges.length) * msgStep + 40;
  const nodeMap = new Map<string, CanvasElement>();

  ast.nodes.forEach((n, idx) => {
    const x = 120 + idx * colGap;
    const box: CanvasElement = {
      id: `seq_actor_${n.id}`,
      type: n.shape === 'icon' ? 'icon' : n.shape,
      x,
      y: headerY,
      width: 156,
      height: 68,
      angle: 0,
      seed: makeSeed(idx),
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: n.fillColor,
      fillStyle: n.fillStyle,
      strokeWidth: n.strokeWidth,
      strokeStyle: 'solid',
      fontFamily: n.fontFamily,
      fontSize: n.fontSize,
      text: n.label,
      iconName: n.iconName,
    };
    nodeMap.set(n.id, box);
    result.push(box);

    const cx = x + 78;
    result.push({
      id: `seq_life_${n.id}`,
      type: 'connector',
      x: cx,
      y: lifelineTop,
      width: 0,
      height: lifelineBottom - lifelineTop,
      angle: 0,
      seed: makeSeed(500 + idx),
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: 'none',
      fillStyle: 'outline',
      strokeWidth: 1.75,
      strokeStyle: 'dashed',
      fontFamily: DEFAULT_STYLE.fontFamily,
      fontSize: 14,
      text: '',
      startPoint: { x: cx, y: lifelineTop },
      endPoint: { x: cx, y: lifelineBottom },
      startBindingId: null,
      endBindingId: null,
      connectorStyle: 'straight',
      connectorArrowStart: false,
      connectorArrowEnd: false,
    });
  });

  ast.edges.forEach((edge, idx) => {
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) return;
    const y = lifelineTop + 42 + idx * msgStep;
    const ax = a.x + a.width / 2;
    const bx = b.x + b.width / 2;
    result.push({
      id: `seq_msg_${idx}`,
      type: 'connector',
      x: ax,
      y,
      width: bx - ax,
      height: 0,
      angle: 0,
      seed: makeSeed(900 + idx),
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: 'none',
      fillStyle: 'outline',
      strokeWidth: 2.5,
      strokeStyle: edge.op === '-->' ? 'dashed' : 'solid',
      fontFamily: DEFAULT_STYLE.fontFamily,
      fontSize: 14,
      text: edge.label,
      startPoint: { x: ax, y },
      endPoint: { x: bx, y },
      startBindingId: null,
      endBindingId: null,
      connectorStyle: 'straight',
      connectorArrowStart: edge.op === '<->',
      connectorArrowEnd: edge.op !== '-',
    });
  });

  return result;
}

function compileTreeLayout(ast: DiagramAST, orientation: 'top-down' | 'radial'): CanvasElement[] {
  const result: CanvasElement[] = [];
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  ast.edges.forEach((e) => {
    const list = children.get(e.from) ?? [];
    list.push(e.to);
    children.set(e.from, list);
    hasParent.add(e.to);
  });

  const roots = ast.nodes.filter((n) => !hasParent.has(n.id));
  const root = roots[0] ?? ast.nodes[0];
  if (!root) return [];

  const levelMap = new Map<string, number>();
  const queue: string[] = [root.id];
  levelMap.set(root.id, 0);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const lvl = levelMap.get(cur) ?? 0;
    for (const ch of children.get(cur) ?? []) {
      if (!levelMap.has(ch)) {
        levelMap.set(ch, lvl + 1);
        queue.push(ch);
      }
    }
  }
  ast.nodes.forEach((n) => {
    if (!levelMap.has(n.id)) levelMap.set(n.id, 0);
  });

  const byLevel = new Map<number, DiagramNodeAST[]>();
  for (const n of ast.nodes) {
    const l = levelMap.get(n.id) ?? 0;
    const arr = byLevel.get(l) ?? [];
    arr.push(n);
    byLevel.set(l, arr);
  }

  const nodeElMap = new Map<string, CanvasElement>();
  let idx = 0;

  if (orientation === 'radial') {
    const cx = 560;
    const cy = 360;
    for (const [lvl, list] of byLevel.entries()) {
      list.forEach((n, i) => {
        const angle = (i / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
        const radius = lvl === 0 ? 0 : 210 * lvl;
        const w = lvl === 0 ? 190 : 160;
        const h = lvl === 0 ? 92 : 76;
        const el: CanvasElement = {
          id: `mm_${n.id}`,
          type: lvl === 0 ? 'ellipse' : n.shape === 'icon' ? 'icon' : n.shape,
          x: cx + Math.cos(angle) * radius - w / 2,
          y: cy + Math.sin(angle) * radius - h / 2,
          width: w,
          height: h,
          angle: 0,
          seed: makeSeed(idx++),
          strokeColor: DEFAULT_STYLE.strokeColor,
          fillColor: n.fillColor,
          fillStyle: n.fillStyle,
          strokeWidth: n.strokeWidth,
          strokeStyle: 'solid',
          fontFamily: n.fontFamily,
          fontSize: n.fontSize,
          text: n.label,
          iconName: n.iconName,
        };
        nodeElMap.set(n.id, el);
        result.push(el);
      });
    }
  } else {
    for (const [lvl, list] of Array.from(byLevel.entries()).sort((a, b) => a[0] - b[0])) {
      const totalW = list.length * 220;
      const startX = 560 - totalW / 2 + 20;
      list.forEach((n, i) => {
        const el: CanvasElement = {
          id: `org_${n.id}`,
          type: n.shape === 'icon' ? 'icon' : n.shape,
          x: startX + i * 220,
          y: 110 + lvl * 155,
          width: 180,
          height: 84,
          angle: 0,
          seed: makeSeed(idx++),
          strokeColor: DEFAULT_STYLE.strokeColor,
          fillColor: n.fillColor,
          fillStyle: n.fillStyle,
          strokeWidth: n.strokeWidth,
          strokeStyle: 'solid',
          fontFamily: n.fontFamily,
          fontSize: n.fontSize,
          text: n.label,
          iconName: n.iconName,
        };
        nodeElMap.set(n.id, el);
        result.push(el);
      });
    }
  }

  ast.edges.forEach((edge, i) => {
    const fromEl = nodeElMap.get(edge.from);
    const toEl = nodeElMap.get(edge.to);
    if (!fromEl || !toEl) return;
    result.push(
      buildConnector(
        `tree_edge_${i}`,
        fromEl,
        toEl,
        edge,
        makeSeed(800 + i),
        orientation === 'radial' ? 'straight' : 'elbow'
      )
    );
  });

  return result;
}

function compileChart(ast: DiagramAST): CanvasElement[] {
  const result: CanvasElement[] = [];
  const items = ast.nodes.filter((n) => typeof n.numericValue === 'number');
  if (items.length === 0) return [];

  const chartKind = ast.kind === 'chart-line' ? 'line' : ast.kind === 'chart-pie' ? 'pie' : 'bar';
  return [{
    id: 'diagram-chart',
    type: 'chart',
    x: 180,
    y: 120,
    width: 560,
    height: 360,
    angle: 0,
    seed: 910,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: PALETTE_COLORS[5].hex,
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 14,
    text: items.map((item) => `${item.label}\\t${item.numericValue ?? 0}`).join('\\n'),
    chartKind,
  }];

  const maxVal = Math.max(1, ...items.map((n) => Math.abs(n.numericValue ?? 1)));
  const originX = 180;
  const baseY = 440;
  const maxBarH = 240;

  // Axes
  result.push({
    id: 'chart_y_axis',
    type: 'connector',
    x: originX,
    y: baseY,
    width: 0,
    height: -maxBarH - 40,
    angle: 0,
    seed: 910,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 14,
    text: '',
    startPoint: { x: originX, y: baseY },
    endPoint: { x: originX, y: baseY - maxBarH - 40 },
    connectorStyle: 'straight',
    connectorArrowEnd: true,
  });

  const axisEndX = originX + items.length * 120 + 40;
  result.push({
    id: 'chart_x_axis',
    type: 'connector',
    x: originX,
    y: baseY,
    width: axisEndX - originX,
    height: 0,
    angle: 0,
    seed: 911,
    strokeColor: DEFAULT_STYLE.strokeColor,
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: DEFAULT_STYLE.fontFamily,
    fontSize: 14,
    text: '',
    startPoint: { x: originX, y: baseY },
    endPoint: { x: axisEndX, y: baseY },
    connectorStyle: 'straight',
    connectorArrowEnd: true,
  });

  if (ast.kind === 'chart-line') {
    const pts: CanvasElement[] = [];
    items.forEach((n, idx) => {
      const val = n.numericValue ?? 0;
      const py = baseY - (val / maxVal) * maxBarH;
      const px = originX + 70 + idx * 120;
      const dot: CanvasElement = {
        id: `chart_pt_${idx}`,
        type: 'ellipse',
        x: px - 18,
        y: py - 18,
        width: 36,
        height: 36,
        angle: 0,
        seed: makeSeed(idx),
        strokeColor: DEFAULT_STYLE.strokeColor,
        fillColor: n.fillColor,
        fillStyle: 'solid',
        strokeWidth: 2.5,
        strokeStyle: 'solid',
        fontFamily: n.fontFamily,
        fontSize: 13,
        text: String(val),
      };
      pts.push(dot);
      result.push(dot);
      result.push({
        id: `chart_lbl_${idx}`,
        type: 'text',
        x: px - 45,
        y: baseY + 10,
        width: 90,
        height: 32,
        angle: 0,
        seed: makeSeed(200 + idx),
        strokeColor: DEFAULT_STYLE.strokeColor,
        fillColor: 'none',
        fillStyle: 'outline',
        strokeWidth: 2,
        strokeStyle: 'solid',
        fontFamily: n.fontFamily,
        fontSize: 14,
        text: n.label,
      });
    });

    for (let i = 0; i < pts.length - 1; i++) {
      result.push(
        buildConnector(
          `chart_seg_${i}`,
          pts[i],
          pts[i + 1],
          { from: pts[i].id, to: pts[i + 1].id, op: '-', label: '' },
          makeSeed(400 + i),
          'straight'
        )
      );
    }
    return result;
  }

  if (ast.kind === 'chart-pie') {
    const cx = 420;
    const cy = 280;
    const r = 135;
    result.push({
      id: 'chart_pie_circle',
      type: 'ellipse',
      x: cx - r,
      y: cy - r,
      width: r * 2,
      height: r * 2,
      angle: 0,
      seed: 950,
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: PALETTE_COLORS[5].hex,
      fillStyle: 'pastel',
      strokeWidth: 2.5,
      strokeStyle: 'solid',
      fontFamily: DEFAULT_STYLE.fontFamily,
      fontSize: 18,
      text: items.map((i) => `${i.label}: ${i.numericValue}`).join('\n'),
    });
    return result;
  }

  // Default: chart-bar
  items.forEach((n, idx) => {
    const val = n.numericValue ?? 0;
    const h = Math.max(24, (val / maxVal) * maxBarH);
    const bx = originX + 36 + idx * 120;
    result.push({
      id: `chart_bar_${idx}`,
      type: 'rectangle',
      x: bx,
      y: baseY - h,
      width: 72,
      height: h,
      angle: 0,
      seed: makeSeed(idx),
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: n.fillColor,
      fillStyle: n.fillStyle,
      strokeWidth: 2.5,
      strokeStyle: 'solid',
      fontFamily: n.fontFamily,
      fontSize: 15,
      text: String(val),
    });
    result.push({
      id: `chart_bar_lbl_${idx}`,
      type: 'text',
      x: bx - 10,
      y: baseY + 10,
      width: 92,
      height: 32,
      angle: 0,
      seed: makeSeed(300 + idx),
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: 'none',
      fillStyle: 'outline',
      strokeWidth: 2,
      strokeStyle: 'solid',
      fontFamily: n.fontFamily,
      fontSize: 14,
      text: n.label,
    });
  });

  return result;
}

export function compileDiagramToElements(source: string): CanvasElement[] {
  const ast = parseDiagramSource(source);

  if (ast.kind === 'sequence') {
    return compileSequence(ast);
  }
  if (ast.kind === 'mindmap') {
    return compileTreeLayout(ast, 'radial');
  }
  if (ast.kind === 'orgchart') {
    return compileTreeLayout(ast, 'top-down');
  }
  if (ast.kind.startsWith('chart-')) {
    return compileChart(ast);
  }

  // Flowchart / BPMN / ERD / Class / Wireframe / Statemachine layered DAG layout
  const depthMap = new Map<string, number>();
  ast.nodes.forEach((n) => depthMap.set(n.id, 0));
  for (let pass = 0; pass < ast.nodes.length; pass++) {
    for (const edge of ast.edges) {
      const fromD = depthMap.get(edge.from) ?? 0;
      const toD = depthMap.get(edge.to) ?? 0;
      if (toD <= fromD) {
        depthMap.set(edge.to, fromD + 1);
      }
    }
  }

  const columns = new Map<number, DiagramNodeAST[]>();
  for (const node of ast.nodes) {
    const d = depthMap.get(node.id) ?? 0;
    const arr = columns.get(d) ?? [];
    arr.push(node);
    columns.set(d, arr);
  }

  const createdMap = new Map<string, CanvasElement>();
  const result: CanvasElement[] = [];

  if (ast.kind === 'wireframe') {
    result.push({
      id: 'wireframe_frame',
      type: 'rectangle',
      x: 90,
      y: 80,
      width: Math.max(540, columns.size * 260 + 120),
      height: 460,
      angle: 0,
      seed: 777,
      strokeColor: DEFAULT_STYLE.strokeColor,
      fillColor: PALETTE_COLORS[8].hex,
      fillStyle: 'outline',
      strokeWidth: 2.5,
      strokeStyle: 'solid',
      fontFamily: DEFAULT_STYLE.fontFamily,
      fontSize: 16,
      text: '',
    });
  }

  const colGap = 270;
  const rowGap = 155;
  const baseX = 140;
  const baseY = 140;
  let idx = 0;

  for (const col of Array.from(columns.keys()).sort((a, b) => a - b)) {
    const list = columns.get(col) ?? [];
    list.forEach((n, row) => {
      const hasFields = n.fields && n.fields.length > 0;
      const text = hasFields ? `${n.label}\n─────────\n${n.fields!.join('\n')}` : n.label;
      const width =
        n.shape === 'icon'
          ? 96
          : n.shape === 'diamond'
          ? 160
          : hasFields
          ? 210
          : 185;
      const height =
        n.shape === 'icon'
          ? 96
          : n.shape === 'diamond'
          ? 124
          : hasFields
          ? Math.max(110, 62 + n.fields!.length * 22)
          : 88;

      const el: CanvasElement = {
        id: `dac_node_${n.id}_${idx + 1}`,
        type: n.shape,
        x: baseX + col * colGap,
        y: baseY + row * rowGap,
        width,
        height,
        angle: 0,
        seed: makeSeed(idx),
        strokeColor: DEFAULT_STYLE.strokeColor,
        fillColor: n.fillColor,
        fillStyle: n.fillStyle,
        strokeWidth: n.strokeWidth,
        strokeStyle: 'solid',
        fontFamily: n.fontFamily,
        fontSize: n.fontSize,
        text,
        iconName: n.iconName,
      };
      createdMap.set(n.id, el);
      result.push(el);
      idx++;
    });
  }

  ast.edges.forEach((edge, i) => {
    const fromEl = createdMap.get(edge.from);
    const toEl = createdMap.get(edge.to);
    if (!fromEl || !toEl) return;
    result.push(buildConnector(`dac_edge_${i + 1}`, fromEl, toEl, edge, makeSeed(500 + i)));
  });

  return result;
}

export function serializeElementsToKoboyoCode(elements: CanvasElement[]): string {
  const lines: string[] = ['flowchart', ''];
  const nonConnectors = elements.filter(
    (el) => el.type !== 'connector' && el.type !== 'freehand' && el.type !== 'image'
  );
  const idToAlias = new Map<string, string>();

  nonConnectors.forEach((el, idx) => {
    const alias = `N${idx + 1}`;
    idToAlias.set(el.id, alias);
    const color =
      PALETTE_COLORS.find((c) => c.hex.toLowerCase() === el.fillColor.toLowerCase())?.id ??
      'blue';
    const attrs: string[] = [];
    if (el.type === 'icon' && el.iconName) {
      attrs.push(`icon: ${el.iconName.toLowerCase()}`);
    } else {
      const shapeTag =
        el.type === 'cylinder'
          ? 'cylinder'
          : el.type === 'sticky'
          ? 'note'
          : el.type === 'speechBubble'
          ? 'bubble'
          : el.type;
      attrs.push(shapeTag);
    }
    attrs.push(color);
    if (el.fillStyle !== 'pastel') attrs.push(el.fillStyle);
    if (el.strokeWidth >= 4) attrs.push('bold');
    const cleanLabel = (el.text || el.iconName || alias).replace(/\n/g, ' ');
    lines.push(`${alias} = ${cleanLabel} [${attrs.join(', ')}]`);
  });

  const connectors = elements.filter((el) => el.type === 'connector');
  if (connectors.length > 0) {
    lines.push('');
    for (const c of connectors) {
      const from = c.startBindingId ? idToAlias.get(c.startBindingId) : undefined;
      const to = c.endBindingId ? idToAlias.get(c.endBindingId) : undefined;
      if (!from || !to) continue;
      const op =
        c.connectorArrowStart && c.connectorArrowEnd !== false
          ? '<->'
          : c.connectorArrowEnd === false && !c.connectorArrowStart
          ? '-'
          : c.strokeStyle === 'dashed'
          ? '-->'
          : '->';
      const label = c.text ? `: ${c.text}` : '';
      lines.push(`${from} ${op} ${to}${label}`);
    }
  }

  return lines.join('\n');
}

export function parseDiagramCodeToElements(code: string): CanvasElement[] {
  return compileDiagramToElements(code);
}
