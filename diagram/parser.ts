import {
  DEFAULT_STYLE,
  FillStyle,
  FontFamilyName,
  PALETTE_COLORS,
  ShapeType,
} from '@/types/canvas';

export type DiagramKind =
  | 'flowchart'
  | 'sequence'
  | 'erd'
  | 'class'
  | 'bpmn'
  | 'mindmap'
  | 'wireframe'
  | 'orgchart'
  | 'statemachine'
  | 'chart-bar'
  | 'chart-line'
  | 'chart-pie';

export type RelationOp = '->' | '-->' | '-' | '<->';

export interface DiagramNodeAST {
  id: string;
  label: string;
  shape: ShapeType | 'text' | 'icon';
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  fontSize: number;
  fontFamily: FontFamilyName;
  iconName?: string;
  fields?: string[];
  numericValue?: number;
}

export interface DiagramEdgeAST {
  from: string;
  to: string;
  op: RelationOp;
  label: string;
}

export interface DiagramDiagnostic {
  line: number;
  severity: 'warning' | 'error';
  message: string;
}

export interface DiagramAST {
  kind: DiagramKind;
  nodes: DiagramNodeAST[];
  edges: DiagramEdgeAST[];
  chartTitle?: string;
  diagnostics?: DiagramDiagnostic[];
}

const COLOR_ALIAS_MAP: Record<string, string> = Object.fromEntries(
  PALETTE_COLORS.map((c) => [c.id.toLowerCase(), c.hex])
);

const SHAPE_ALIAS_MAP: Record<string, ShapeType | 'text'> = {
  rect: 'rectangle',
  rectangle: 'rectangle',
  box: 'rectangle',
  browser: 'browserFrame',
  card: 'card',
  button: 'wireButton',
  input: 'wireInput',
  entity: 'rectangle',
  class: 'rectangle',
  state: 'rectangle',
  circle: 'ellipse',
  ellipse: 'ellipse',
  oval: 'ellipse',
  start: 'ellipse',
  end: 'ellipse',
  diamond: 'diamond',
  decision: 'diamond',
  gateway: 'diamond',
  triangle: 'triangle',
  db: 'cylinder',
  cylinder: 'cylinder',
  database: 'cylinder',
  queue: 'queue',
  note: 'sticky',
  sticky: 'sticky',
  cloud: 'cloud',
  star: 'star',
  bubble: 'speechBubble',
  parallelogram: 'parallelogram',
  trapezoid: 'trapezoid',
  hexagon: 'hexagon',
  pentagon: 'pentagon',
  octagon: 'octagon',
  heart: 'heart',
  cross: 'cross',
  plus: 'plus',
  bolt: 'bolt',
  document: 'document',
  predefinedprocess: 'predefinedProcess',
  manualinput: 'manualInput',
  startevent: 'ellipse',
  endevent: 'doubleCircle',
  intermediateevent: 'ellipse',
  timerevent: 'ellipse',
  messageevent: 'ellipse',
  task: 'rectangle',
  usertask: 'rectangle',
  servicetask: 'rectangle',
  manualtask: 'rectangle',
  subprocess: 'predefinedProcess',
  dataobject: 'document',
  exclusivegateway: 'diamond',
  parallelgateway: 'diamond',
  eventbasedgateway: 'diamond',
  initialstate: 'ellipse',
  finalstate: 'doubleCircle',
  compositestate: 'predefinedProcess',
  choice: 'diamond',
  checkbox: 'checkbox',
  crossbox: 'crossbox',
  arrowup: 'arrowUp',
  arrowdown: 'arrowDown',
  arrowleft: 'arrowLeft',
  arrowright: 'arrowRight',
  chevron: 'chevron',
  cube: 'cube',
  actor: 'actor',
  doublecircle: 'doubleCircle',
  delay: 'delay',
  forkjoin: 'forkJoin',
  multidocument: 'multiDocument',
  multiprocess: 'multiProcess',
  package: 'package',
  component: 'component',
  brace: 'brace',
  phone: 'phoneFrame',
  phoneframe: 'phoneFrame',
  tablet: 'tabletFrame',
  tabletframe: 'tabletFrame',
  browserframe: 'browserFrame',
  desktop: 'desktopFrame',
  desktopframe: 'desktopFrame',
  swimlane: 'swimlane',
  verticalswimlane: 'verticalSwimlane',
  boundary: 'boundary',
  wirebutton: 'wireButton',
  wireinput: 'wireInput',
  wirecheckbox: 'wireCheckbox',
  radiobutton: 'wireRadio',
  radio: 'wireRadio',
  toggle: 'wireToggle',
  dropdown: 'wireDropdown',
  cardui: 'wireCard',
  badgeui: 'wireBadge',
  progress: 'wireProgress',
  alert: 'wireAlert',
  navbar: 'wireNavbar',
  tabs: 'wireTabs',
  avatar: 'wireAvatar',
  imageplaceholder: 'wireImage',
  textarea: 'wireTextArea',
  modal: 'wireModal',
  step: 'stepBadge',
  stepbadge: 'stepBadge',
  numberedstep: 'stepBadge',
  callout: 'speechBubble',
  text: 'text',
};

const ICON_KEYWORD_MAP: Record<string, string> = {
  user: 'User',
  users: 'Users',
  server: 'Server',
  database: 'Database',
  db: 'Database',
  cloud: 'Cloud',
  'aws/lambda': 'Zap',
  lambda: 'Zap',
  zap: 'Zap',
  lock: 'Lock',
  shield: 'Shield',
  globe: 'Globe',
  mobile: 'Smartphone',
  desktop: 'Monitor',
  code: 'Code2',
  mail: 'Mail',
  search: 'Search',
  rocket: 'Rocket',
  settings: 'Settings',
  key: 'Key',
};

function parseAttributes(rawAttrs: string | undefined): {
  shape?: ShapeType | 'text';
  fillColor?: string;
  fillStyle?: FillStyle;
  strokeWidth?: number;
  fontSize?: number;
  fontFamily?: FontFamilyName;
  iconName?: string;
} {
  if (!rawAttrs) return {};
  const result: ReturnType<typeof parseAttributes> = {};
  const tokens = rawAttrs
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower.includes(':')) {
      const [rawKey, rawVal] = lower.split(':').map((s) => s.trim());
      if (rawKey === 'icon') {
        const mappedIcon = ICON_KEYWORD_MAP[rawVal] ?? rawVal;
        result.iconName = mappedIcon;
        continue;
      }
      if (rawKey === 'textsize') {
        if (rawVal === 'small') result.fontSize = 14;
        else if (rawVal === 'medium') result.fontSize = 18;
        else if (rawVal === 'large') result.fontSize = 24;
        else if (rawVal === 'xl') result.fontSize = 30;
        continue;
      }
      if (rawKey === 'typeface') {
        if (rawVal === 'mono') result.fontFamily = 'JetBrains Mono';
        else if (rawVal === 'sans') result.fontFamily = 'Inter';
        else if (rawVal === 'hand') result.fontFamily = 'Balsamiq Sans';
        else if (rawVal === 'caveat') result.fontFamily = 'Caveat';
        continue;
      }
    }

    if (SHAPE_ALIAS_MAP[lower]) {
      result.shape = SHAPE_ALIAS_MAP[lower];
      continue;
    }
    if (COLOR_ALIAS_MAP[lower] || lower.startsWith('#')) {
      result.fillColor = COLOR_ALIAS_MAP[lower] ?? token;
      continue;
    }
    if (lower === 'pastel' || lower === 'solid' || lower === 'outline') {
      result.fillStyle = lower;
      continue;
    }
    if (lower === 'hachure' || lower === 'hachuré') {
      result.fillStyle = 'hachure';
      continue;
    }
    if (lower === 'bold') {
      result.strokeWidth = 4;
    }
  }

  return result;
}

function detectDiagramKind(headerLine: string): DiagramKind | null {
  const clean = headerLine.trim().toLowerCase();
  if (clean === 'flowchart') return 'flowchart';
  if (clean === 'sequence') return 'sequence';
  if (clean === 'erd') return 'erd';
  if (clean === 'class' || clean === 'uml') return 'class';
  if (clean === 'bpmn') return 'bpmn';
  if (clean === 'mindmap') return 'mindmap';
  if (clean === 'wireframe') return 'wireframe';
  if (clean === 'orgchart') return 'orgchart';
  if (clean === 'statemachine') return 'statemachine';
  if (clean.startsWith('chart bar') || clean === 'chart') return 'chart-bar';
  if (clean.startsWith('chart line')) return 'chart-line';
  if (clean.startsWith('chart pie')) return 'chart-pie';
  return null;
}

export function parseDiagramSource(source: string): DiagramAST {
  const lines = source.split(/\r?\n/);
  let kind: DiagramKind = 'flowchart';
  let headerChecked = false;

  const nodes: DiagramNodeAST[] = [];
  const edges: DiagramEdgeAST[] = [];
  const nodeMap = new Map<string, DiagramNodeAST>();
  const diagnostics: DiagramDiagnostic[] = [];
  let currentBlockNode: DiagramNodeAST | null = null;
  let currentBlockStartLine = 0;

  const ensureNode = (id: string): DiagramNodeAST => {
    const existing = nodeMap.get(id);
    if (existing) return existing;
    const created: DiagramNodeAST = {
      id,
      label: id,
      shape: kind === 'statemachine' ? 'ellipse' : 'rectangle',
      fillColor: DEFAULT_STYLE.fillColor,
      fillStyle: DEFAULT_STYLE.fillStyle,
      strokeWidth: DEFAULT_STYLE.strokeWidth,
      fontSize: DEFAULT_STYLE.fontSize,
      fontFamily: DEFAULT_STYLE.fontFamily,
    };
    nodes.push(created);
    nodeMap.set(id, created);
    return created;
  };

  for (const [lineIndex, rawLine] of lines.entries()) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) continue;

    if (!headerChecked) {
      headerChecked = true;
      const detected = detectDiagramKind(trimmed);
      if (detected) {
        kind = detected;
        continue;
      }
    }

    // End of block `{ ... }` for ERD/Class
    if (trimmed === '}') {
      if (!currentBlockNode) {
        diagnostics.push({
          line: lineIndex + 1,
          severity: 'error',
          message: 'Accolade fermante sans bloc ouvert.',
        });
      } else {
        currentBlockNode = null;
        currentBlockStartLine = 0;
      }
      continue;
    }

    if (currentBlockNode) {
      if (!/^(?:[+\\-#~]\\s*)?[A-Za-z_][\\w-]*(?:\\([^)]*\\))?\\s*:\\s*.+$/.test(trimmed)) {
        diagnostics.push({
          line: lineIndex + 1,
          severity: 'warning',
          message: 'Champ de bloc invalide. Utilise le format « nom: type » ou une signature de méthode.',
        });
      } else {
        currentBlockNode.fields = currentBlockNode.fields ?? [];
        currentBlockNode.fields.push(trimmed);
      }
      continue;
    }

    // Block opener: `User {`, `entity User {`, or `User = Utilisateur [rectangle, blue] {`
    const fullBlockMatch = trimmed.match(
      /^([A-Za-z0-9_-]+)\s*=\s*([^\[\{\n]+?)(?:\s*\[([^\]]+)\])?\s*\{$/
    );
    if (fullBlockMatch) {
      const [, id, rawLabel, rawAttrs] = fullBlockMatch;
      const attrs = parseAttributes(rawAttrs);
      const node = ensureNode(id);
      node.label = rawLabel.trim().replace(/^"|"$/g, '');
      node.shape = attrs.iconName && !attrs.shape ? 'icon' : attrs.shape ?? node.shape;
      if (attrs.fillColor) node.fillColor = attrs.fillColor;
      if (attrs.fillStyle) node.fillStyle = attrs.fillStyle;
      if (attrs.strokeWidth) node.strokeWidth = attrs.strokeWidth;
      if (attrs.fontSize) node.fontSize = attrs.fontSize;
      if (attrs.fontFamily) node.fontFamily = attrs.fontFamily;
      if (attrs.iconName) node.iconName = attrs.iconName;
      node.fields = node.fields ?? [];
      currentBlockNode = node;
      currentBlockStartLine = lineIndex + 1;
      continue;
    }

    const blockMatch = trimmed.match(/^(?:entity|class)?\s*([A-Za-z0-9_-]+)\s*\{$/);
    if (blockMatch) {
      const node = ensureNode(blockMatch[1]);
      node.fields = node.fields ?? [];
      currentBlockNode = node;
      currentBlockStartLine = lineIndex + 1;
      continue;
    }

    // Chart key-value: `"Ventes" : 42 [blue]` or `Janvier: 40 [green]` or `T1 = Janvier: 42 [blue]`
    if (kind.startsWith('chart-')) {
      const chartMatch = trimmed.match(
        /^(?:[A-Za-z0-9_-]+\s*=\s*)?(?:"([^"]+)"|([A-Za-z0-9_À-ÿ\s-]+))\s*[:=]\s*(-?\d+(?:\.\d+)?)(?:\s*\[([^\]]+)\])?$/
      );
      if (chartMatch) {
        const label = (chartMatch[1] || chartMatch[2] || '').trim();
        const val = Number(chartMatch[3]);
        const attrs = parseAttributes(chartMatch[4]);
        const id = `bar_${nodes.length + 1}`;
        const n: DiagramNodeAST = {
          id,
          label,
          shape: 'rectangle',
          fillColor: attrs.fillColor ?? PALETTE_COLORS[nodes.length % PALETTE_COLORS.length].hex,
          fillStyle: attrs.fillStyle ?? 'pastel',
          strokeWidth: attrs.strokeWidth ?? 2.5,
          fontSize: attrs.fontSize ?? 16,
          fontFamily: attrs.fontFamily ?? DEFAULT_STYLE.fontFamily,
          numericValue: val,
        };
        nodes.push(n);
        nodeMap.set(id, n);
        continue;
      }
    }

    // Relation syntax: `A -> B : Label` | `A --> B` | `A <-> B` | `A - B`
    const edgeMatch = trimmed.match(
      /^([A-Za-z0-9_-]+)\s*(<->|-->|->|-)\s*([A-Za-z0-9_-]+)(?:\s*:\s*"?([^"]*)"?)?$/
    );
    if (edgeMatch) {
      const [, from, rawOp, to, label = ''] = edgeMatch;
      ensureNode(from);
      ensureNode(to);
      edges.push({
        from,
        to,
        op: rawOp as RelationOp,
        label: label.trim(),
      });
      continue;
    }

    // Koboyo DSL node: `db = Base de données [cylinder, blue, bold]`
    const eqMatch = trimmed.match(
      /^([A-Za-z0-9_-]+)\s*=\s*([^\[\n]+?)(?:\s*\[([^\]]+)\])?$/
    );
    if (eqMatch) {
      const [, id, rawLabel, rawAttrs] = eqMatch;
      const attrs = parseAttributes(rawAttrs);
      const label = rawLabel.trim().replace(/^"|"$/g, '');
      const existing = nodeMap.get(id);
      const node: DiagramNodeAST = {
        id,
        label,
        shape: attrs.iconName && !attrs.shape ? 'icon' : attrs.shape ?? 'rectangle',
        fillColor: attrs.fillColor ?? DEFAULT_STYLE.fillColor,
        fillStyle: attrs.fillStyle ?? DEFAULT_STYLE.fillStyle,
        strokeWidth: attrs.strokeWidth ?? DEFAULT_STYLE.strokeWidth,
        fontSize: attrs.fontSize ?? DEFAULT_STYLE.fontSize,
        fontFamily: attrs.fontFamily ?? DEFAULT_STYLE.fontFamily,
        iconName: attrs.iconName,
      };
      if (existing) {
        Object.assign(existing, node);
      } else {
        nodes.push(node);
        nodeMap.set(id, node);
      }
      continue;
    }

    // Legacy v1 node syntax: `rect A "Label" [blue]`
    const legacyMatch = trimmed.match(
      /^([A-Za-z]+)\s+([A-Za-z0-9_-]+)(?:\s+"([^"]*)")?(?:\s+\[([^\]]+)\])?$/
    );
    if (legacyMatch) {
      const [, rawKind, id, label, rawAttrs] = legacyMatch;
      const shape = SHAPE_ALIAS_MAP[rawKind.toLowerCase()];
      if (!shape) {
        diagnostics.push({
          line: lineIndex + 1,
          severity: 'warning',
          message: `Forme inconnue « ${rawKind} » dans la syntaxe historique.`,
        });
        continue;
      }
      const attrs = parseAttributes(rawAttrs);
      const node: DiagramNodeAST = {
        id,
        label: label ?? id,
        shape: attrs.shape ?? shape,
        fillColor: attrs.fillColor ?? DEFAULT_STYLE.fillColor,
        fillStyle: attrs.fillStyle ?? DEFAULT_STYLE.fillStyle,
        strokeWidth: attrs.strokeWidth ?? DEFAULT_STYLE.strokeWidth,
        fontSize: attrs.fontSize ?? DEFAULT_STYLE.fontSize,
        fontFamily: attrs.fontFamily ?? DEFAULT_STYLE.fontFamily,
        iconName: attrs.iconName,
      };
      if (!nodeMap.has(id)) {
        nodes.push(node);
        nodeMap.set(id, node);
      } else {
        Object.assign(nodeMap.get(id)!, node);
      }
      continue;
    }

    diagnostics.push({
      line: lineIndex + 1,
      severity: 'warning',
      message: 'Syntaxe non reconnue. Vérifie la forme du nœud, du lien ou de la ligne de données.',
    });
  }

  if (currentBlockNode) {
    diagnostics.push({
      line: currentBlockStartLine,
      severity: 'error',
      message: `Bloc « ${currentBlockNode.id} » non terminé. Ajoute une accolade fermante « } ».`,
    });
  }

  return { kind, nodes, edges, diagnostics };
}
