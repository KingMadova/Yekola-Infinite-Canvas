export type ThemeMode = 'light' | 'dark';

/** Stable source identifier for canvas icons. Missing values in older documents mean Lucide. */
export type IconProviderId = 'lucide' | 'tabler' | 'phosphor';

export const SHAPE_TYPES = [
  'rectangle',
  'ellipse',
  'diamond',
  'triangle',
  'cylinder',
  'queue',
  'sticky',
  'cloud',
  'star',
  'speechBubble',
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
] as const;

export type ShapeType = (typeof SHAPE_TYPES)[number];

export type ElementType =
  | ShapeType
  | 'connector'
  | 'text'
  | 'freehand'
  | 'image'
  | 'icon'
  | 'table'
  | 'chart'
  | 'embed'
  | 'comment';

export type ToolType =
  | 'select'
  | 'hand'
  | 'lasso'
  | 'eraser'
  | 'comment'
  | 'rectangle'
  | 'ellipse'
  | ShapeType
  | 'connector'
  | 'text'
  | 'draw'
  | 'image'
  | 'icons'
  | 'laser'
  | 'table'
  | 'chart'
  | 'exportArea';

export type FillStyle = 'pastel' | 'solid' | 'outline' | 'hachure';
export type StrokeStyle = 'solid' | 'dotted' | 'dashed';
export type ConnectorStyle = 'straight' | 'elbow' | 'curved' | 'multi';
export type ConnectorAnchorId = 'north' | 'east' | 'south' | 'west';
export type DrawSubTool = 'pencil' | 'highlighter';
export type ChartKind = 'bar' | 'line' | 'area' | 'scatter' | 'pie' | 'donut' | 'radar' | 'quadrant';

export type FontFamilyName =
  | 'Balsamiq Sans'
  | 'Shantell Sans'
  | 'Kalam'
  | 'Caveat'
  | 'Nanum Pen Script'
  | 'Inter'
  | 'JetBrains Mono';

export interface PaletteColor {
  id: string;
  label: string;
  hex: string;
  pastelLight: string;
  pastelDark: string;
}

export const PALETTE_COLORS: PaletteColor[] = [
  { id: 'red', label: 'Rouge', hex: '#FF6B6B', pastelLight: '#FFE3E3', pastelDark: '#5C2626' },
  { id: 'orange', label: 'Orange', hex: '#FF922B', pastelLight: '#FFE8CC', pastelDark: '#5E3818' },
  { id: 'yellow', label: 'Jaune', hex: '#FFD43B', pastelLight: '#FFF3BF', pastelDark: '#594A17' },
  { id: 'green', label: 'Vert', hex: '#51CF66', pastelLight: '#D3F9D8', pastelDark: '#1F4D2A' },
  { id: 'teal', label: 'Turquoise', hex: '#20C997', pastelLight: '#C3FAE8', pastelDark: '#174A3B' },
  { id: 'blue', label: 'Bleu', hex: '#4DABF7', pastelLight: '#D0EBFF', pastelDark: '#1E405E' },
  { id: 'purple', label: 'Violet', hex: '#CC5DE8', pastelLight: '#F3D9FA', pastelDark: '#4B2257' },
  { id: 'pink', label: 'Rose', hex: '#F06595', pastelLight: '#FFDEEB', pastelDark: '#572236' },
  { id: 'gray', label: 'Gris', hex: '#868E96', pastelLight: '#E9ECEF', pastelDark: '#34373D' },
];

export const STROKE_WIDTHS = [1.75, 2.5, 4] as const;

export const FONT_OPTIONS: { value: FontFamilyName; label: string }[] = [
  { value: 'Balsamiq Sans', label: 'Balsamiq Sans' },
  { value: 'Shantell Sans', label: 'Shantell Sans' },
  { value: 'Kalam', label: 'Kalam' },
  { value: 'Caveat', label: 'Caveat' },
  { value: 'Nanum Pen Script', label: 'Nanum Pen Script' },
  { value: 'Inter', label: 'Inter' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono' },
];

export const FONT_SIZES = [14, 18, 22, 28, 36] as const;

export const THEME_TOKENS = {
  light: {
    canvasBg: '#FFFFFF',
    dotColor: '#1F293721',
    ink: '#1F2937',
    inkSecondary: '#1E1E1E',
    selection: '#4DA1FF',
    groupSelection: '#8B5CF6',
  },
  dark: {
    canvasBg: '#1C1C1F',
    dotColor: '#E4E4E71C',
    ink: '#D4D4D8',
    inkSecondary: '#E6E6E6',
    selection: '#4DABF7',
    groupSelection: '#A78BFA',
  },
} as const;

export interface Point {
  x: number;
  y: number;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  seed: number;
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  fontFamily: FontFamilyName;
  fontSize: number;
  text: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  textPadding?: number;
  lineHeight?: number;
  letterSpacing?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  linkUrl?: string;
  /** HTTP(S) source URL for a sandboxed external web embed. */
  embedUrl?: string;
  /** Local annotation status; comments are stored with the board. */
  commentResolved?: boolean;
  chartKind?: ChartKind;
  /** Visual treatment for native table elements; omitted legacy values use the grid style. */
  tableStyle?: 'grid' | 'striped' | 'minimal' | 'bold';
  /** Native table cell alignment. */
  tableCellAlign?: 'left' | 'center' | 'right';
  /** Native table row density. */
  tableDensity?: 'compact' | 'comfortable';
  /** Native table grid visibility. */
  tableBorder?: 'all' | 'horizontal' | 'vertical' | 'none';
  /** Optional six-digit hex color for the header row. */
  tableHeaderColor?: string;
  /** Color palette for chart series; omitted legacy values use the vivid palette. */
  chartPalette?: 'vivid' | 'ocean' | 'earth' | 'mono';
  /** Optional labels and colors for multi-series bar, line and area charts. */
  chartSeriesNames?: string[];
  chartSeriesColors?: string[];
  chartXAxisLabel?: string;
  chartYAxisLabel?: string;
  chartShowLegend?: boolean;
  opacity?: number;
  // Connector-specific fields
  startPoint?: Point;
  endPoint?: Point;
  startBindingId?: string | null;
  endBindingId?: string | null;
  /** Stable cardinal ports; omitted on legacy files and resolved from endpoint direction. */
  startAnchorId?: ConnectorAnchorId | null;
  endAnchorId?: ConnectorAnchorId | null;
  connectorStyle?: ConnectorStyle;
  /** Optional intermediate world-space waypoints for multi-segment connectors. */
  connectorPoints?: Point[];
  connectorArrowStart?: boolean;
  connectorArrowEnd?: boolean;
  // Freehand-specific fields
  points?: Point[];
  isHighlighter?: boolean;
  // Image-specific fields (assetId references IndexedDB Blob; imageDataUrl for runtime/export)
  assetId?: string;
  imageDataUrl?: string;
  imageName?: string;
  // Icon-specific fields
  iconName?: string;
  /** Unicode emoji glyph, rendered with the system emoji font and stored in the board. */
  iconEmoji?: string;
  /** Icon source; omitted on legacy documents and interpreted as 'lucide'. */
  iconProvider?: IconProviderId;
  /** Sanitized, self-contained SVG source for user-imported icons. */
  iconSvgMarkup?: string;
  /** Optional monochrome tint for a user-imported SVG; omitted preserves original colours. */
  iconTintColor?: string;
  // Identifies elements generated together by one Diagram-as-Code panel.
  diagramGroupId?: string;
  /** Optional user-created group; selecting one member selects the whole group. */
  groupId?: string;
}

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

export interface BoardRecord {
  id: string;
  version: number;
  title: string;
  viewport: ViewportState;
  elements: CanvasElement[];
  createdAt: number;
  updatedAt: number;
}

export interface CanvasDocument {
  id?: string;
  version: number;
  title: string;
  theme: ThemeMode;
  showGrid: boolean;
  viewport: ViewportState;
  elements: CanvasElement[];
  createdAt?: number;
  updatedAt?: number;
}

export interface UIPreferences {
  theme: ThemeMode;
  showGrid: boolean;
  activeTool: ToolType;
  drawSubTool: DrawSubTool;
  activeBoardId: string | null;
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface StyleDefaults {
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  fontFamily: FontFamilyName;
  fontSize: number;
  connectorStyle: ConnectorStyle;
}

export const DEFAULT_STYLE: StyleDefaults = {
  strokeColor: 'ink',
  fillColor: '#4DABF7',
  fillStyle: 'pastel',
  strokeWidth: 2.5,
  strokeStyle: 'solid',
  fontFamily: 'Balsamiq Sans',
  fontSize: 18,
  connectorStyle: 'elbow',
};
