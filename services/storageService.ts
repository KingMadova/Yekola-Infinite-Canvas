import { db, StoredAsset } from '@/database/db';
import { sanitizeSvgMarkup } from '@/lib/svgIcons';
import {
  BoardRecord,
  CanvasDocument,
  CanvasElement,
  ConnectorStyle,
  DEFAULT_STYLE,
  ElementType,
  FONT_OPTIONS,
  FillStyle,
  Point,
  StrokeStyle,
  ThemeMode,
  UIPreferences,
} from '@/types/canvas';

export const UI_PREFS_KEY = 'koboyo_ui_prefs_v1';
export const LEGACY_STORAGE_KEY = 'koboyo_canvas_document_v1';

export function getStorageErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (name === 'QuotaExceededError' || message.includes('quota') || message.includes('storage full')) {
    return "L'espace de stockage local est plein. Libère de l'espace dans ton navigateur puis réessaie.";
  }
  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return "Le navigateur a bloqué l'accès au stockage local. Vérifie les paramètres de confidentialité.";
  }
  if (name === 'InvalidStateError' || name === 'UnknownError') {
    return "La base locale est momentanément indisponible. Recharge Yekola et réessaie.";
  }
  return "La sauvegarde locale a échoué. Tes dernières modifications ne sont peut-être pas enregistrées.";
}

export function createStarterElements(): CanvasElement[] {
  const n1: CanvasElement = {
    id: 'starter_client',
    type: 'rectangle',
    x: 160,
    y: 230,
    width: 185,
    height: 92,
    angle: 0,
    seed: 1042,
    strokeColor: 'ink',
    fillColor: '#4DABF7',
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 18,
    text: 'Application Web',
  };

  const n2: CanvasElement = {
    id: 'starter_gateway',
    type: 'diamond',
    x: 465,
    y: 212,
    width: 165,
    height: 128,
    angle: 0,
    seed: 2084,
    strokeColor: 'ink',
    fillColor: '#CC5DE8',
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 17,
    text: 'API Gateway',
  };

  const n3: CanvasElement = {
    id: 'starter_db',
    type: 'cylinder',
    x: 760,
    y: 145,
    width: 156,
    height: 112,
    angle: 0,
    seed: 3126,
    strokeColor: 'ink',
    fillColor: '#51CF66',
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 17,
    text: 'Base de données',
  };

  const n4: CanvasElement = {
    id: 'starter_queue',
    type: 'queue',
    x: 752,
    y: 325,
    width: 172,
    height: 82,
    angle: 0,
    seed: 4192,
    strokeColor: 'ink',
    fillColor: '#FF922B',
    fillStyle: 'pastel',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 17,
    text: 'File Événements',
  };

  const sticky: CanvasElement = {
    id: 'starter_note',
    type: 'sticky',
    x: 168,
    y: 385,
    width: 215,
    height: 118,
    angle: -0.025,
    seed: 5511,
    strokeColor: 'ink',
    fillColor: '#FFD43B',
    fillStyle: 'pastel',
    strokeWidth: 2,
    strokeStyle: 'solid',
    fontFamily: 'Caveat',
    fontSize: 22,
    text: 'Astuce : appuyez sur Tab\npour chaîner une forme !',
  };

  const c1: CanvasElement = {
    id: 'starter_c1',
    type: 'connector',
    x: 345,
    y: 276,
    width: 120,
    height: 0,
    angle: 0,
    seed: 6011,
    strokeColor: 'ink',
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 14,
    text: 'HTTPS',
    startPoint: { x: 345, y: 276 },
    endPoint: { x: 465, y: 276 },
    startBindingId: n1.id,
    endBindingId: n2.id,
    connectorStyle: 'elbow',
    connectorArrowEnd: true,
  };

  const c2: CanvasElement = {
    id: 'starter_c2',
    type: 'connector',
    x: 630,
    y: 255,
    width: 130,
    height: -55,
    angle: 0,
    seed: 6022,
    strokeColor: 'ink',
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'solid',
    fontFamily: 'Balsamiq Sans',
    fontSize: 14,
    text: 'SQL',
    startPoint: { x: 630, y: 255 },
    endPoint: { x: 760, y: 200 },
    startBindingId: n2.id,
    endBindingId: n3.id,
    connectorStyle: 'elbow',
    connectorArrowEnd: true,
  };

  const c3: CanvasElement = {
    id: 'starter_c3',
    type: 'connector',
    x: 630,
    y: 295,
    width: 122,
    height: 70,
    angle: 0,
    seed: 6033,
    strokeColor: 'ink',
    fillColor: 'none',
    fillStyle: 'outline',
    strokeWidth: 2.5,
    strokeStyle: 'dashed',
    fontFamily: 'Balsamiq Sans',
    fontSize: 14,
    text: 'Async',
    startPoint: { x: 630, y: 295 },
    endPoint: { x: 752, y: 366 },
    startBindingId: n2.id,
    endBindingId: n4.id,
    connectorStyle: 'elbow',
    connectorArrowEnd: true,
  };

  return [n1, n2, n3, n4, sticky, c1, c2, c3];
}

export function createNewBoardRecord(
  title = 'Tableau sans titre',
  withStarter = false
): BoardRecord {
  const now = Date.now();
  return {
    id: `board_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    version: 1,
    title: withStarter ? 'Architecture Temps Réel' : title,
    viewport: { panX: 80, panY: 30, zoom: 1 },
    elements: withStarter ? createStarterElements() : [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadUIPreferences(): UIPreferences {
  const defaults: UIPreferences = {
    theme: 'light',
    showGrid: true,
    activeTool: 'select',
    drawSubTool: 'pencil',
    activeBoardId: null,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UIPreferences>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      showGrid: parsed.showGrid !== false,
      activeTool: parsed.activeTool ?? 'select',
      drawSubTool: parsed.drawSubTool === 'highlighter' ? 'highlighter' : 'pencil',
      activeBoardId: typeof parsed.activeBoardId === 'string' ? parsed.activeBoardId : null,
    };
  } catch {
    return defaults;
  }
}

export function saveUIPreferences(prefs: UIPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues for light UI preferences
  }
}

export function stripRuntimeAssetUrls(elements: CanvasElement[]): CanvasElement[] {
  return elements.map((el) => {
    if (el.type === 'image' && el.assetId) {
      // Keep assetId in IndexedDB; do not persist ephemeral blob: object URLs
      const { imageDataUrl: _ignored, ...rest } = el;
      void _ignored;
      return rest as CanvasElement;
    }
    return el;
  });
}

export async function listBoards(): Promise<BoardRecord[]> {
  return db.boards.orderBy('updatedAt').reverse().toArray();
}

export async function getBoard(boardId: string): Promise<BoardRecord | undefined> {
  return db.boards.get(boardId);
}

export async function saveBoard(board: BoardRecord): Promise<void> {
  const sanitized: BoardRecord = {
    ...board,
    elements: stripRuntimeAssetUrls(board.elements),
    updatedAt: Date.now(),
  };
  await db.boards.put(sanitized);
}

export async function deleteBoard(boardId: string): Promise<void> {
  await db.transaction('rw', db.boards, db.assets, async () => {
    await db.boards.delete(boardId);
    await db.assets.where('boardId').equals(boardId).delete();
  });
}

function makeAssetId(): string {
  return `asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeBoardId(): string {
  return `board_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cloneElementData(
  el: CanvasElement,
  assetIdMap?: Map<string, string>
): CanvasElement {
  const mappedAssetId =
    el.type === 'image' && el.assetId && assetIdMap
      ? assetIdMap.get(el.assetId)
      : el.assetId;

  const cloned: CanvasElement = {
    ...el,
    ...(el.startPoint ? { startPoint: { ...el.startPoint } } : {}),
    ...(el.endPoint ? { endPoint: { ...el.endPoint } } : {}),
    ...(el.points ? { points: el.points.map((p) => ({ ...p })) } : {}),
    ...(mappedAssetId ? { assetId: mappedAssetId } : {}),
  };

  if (cloned.type === 'image' && cloned.assetId) {
    delete cloned.imageDataUrl;
  }
  return cloned;
}

export async function duplicateBoard(boardId: string): Promise<BoardRecord | null> {
  return db.transaction('rw', db.boards, db.assets, async () => {
    const source = await db.boards.get(boardId);
    if (!source) return null;

    const sourceAssets = await db.assets.where('boardId').equals(boardId).toArray();
    const now = Date.now();
    const newBoardId = makeBoardId();
    const assetIdMap = new Map<string, string>();
    const clonedAssets: StoredAsset[] = [];

    for (const asset of sourceAssets) {
      const newAssetId = makeAssetId();
      assetIdMap.set(asset.id, newAssetId);
      const clonedBlob = asset.blob.slice(0, asset.blob.size, asset.mimeType || asset.blob.type);
      clonedAssets.push({
        id: newAssetId,
        boardId: newBoardId,
        mimeType: asset.mimeType || asset.blob.type || 'image/png',
        blob: clonedBlob,
        createdAt: now,
      });
    }

    const clonedElements = source.elements.map((el) => cloneElementData(el, assetIdMap));
    const dup: BoardRecord = {
      id: newBoardId,
      version: source.version,
      title: `${source.title} (copie)`,
      viewport: { ...source.viewport },
      elements: clonedElements,
      createdAt: now,
      updatedAt: now,
    };

    if (clonedAssets.length > 0) {
      await db.assets.bulkPut(clonedAssets);
    }
    await db.boards.put(dup);
    return dup;
  });
}

export async function cleanupOrphanedAssets(
  protectedAssetIds?: Set<string>
): Promise<number> {
  return db.transaction('rw', db.boards, db.assets, async () => {
    const [boards, assets] = await Promise.all([
      db.boards.toArray(),
      db.assets.toArray(),
    ]);
    if (assets.length === 0) return 0;

    const existingBoardIds = new Set(boards.map((b) => b.id));
    const referencedAssetIds = new Set<string>(protectedAssetIds ?? []);

    for (const board of boards) {
      for (const el of board.elements) {
        if (el.type === 'image' && el.assetId) {
          referencedAssetIds.add(el.assetId);
        }
      }
    }

    const orphanIds: string[] = [];
    for (const asset of assets) {
      if (!existingBoardIds.has(asset.boardId) || !referencedAssetIds.has(asset.id)) {
        orphanIds.push(asset.id);
      }
    }

    if (orphanIds.length > 0) {
      await db.assets.bulkDelete(orphanIds);
    }
    return orphanIds.length;
  });
}

export async function saveImageBlobAsset(
  boardId: string,
  blob: Blob
): Promise<{ assetId: string; objectUrl: string }> {
  const assetId = `asset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredAsset = {
    id: assetId,
    boardId,
    mimeType: blob.type || 'image/png',
    blob,
    createdAt: Date.now(),
  };
  await db.assets.put(record);
  const objectUrl = URL.createObjectURL(blob);
  return { assetId, objectUrl };
}

export async function hydrateBoardAssets(
  board: BoardRecord
): Promise<{ elements: CanvasElement[]; createdUrls: string[] }> {
  const assets = await db.assets.where('boardId').equals(board.id).toArray();
  const assetMap = new Map(assets.map((a) => [a.id, a.blob]));
  const createdUrls: string[] = [];

  const elements = board.elements.map((el) => {
    if (el.type === 'image' && el.assetId) {
      const blob = assetMap.get(el.assetId);
      if (blob) {
        const url = URL.createObjectURL(blob);
        createdUrls.push(url);
        return { ...el, imageDataUrl: url };
      }
    }
    return el;
  });

  return { elements, createdUrls };
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function prepareElementsForJsonExport(
  boardId: string,
  elements: CanvasElement[]
): Promise<CanvasElement[]> {
  const assets = await db.assets.where('boardId').equals(boardId).toArray();
  const assetMap = new Map(assets.map((a) => [a.id, a.blob]));

  return Promise.all(
    elements.map(async (el) => {
      if (el.type === 'image' && el.assetId) {
        const blob = assetMap.get(el.assetId);
        if (blob) {
          const imageDataUrl = await blobToDataUrl(blob);
          return { ...el, imageDataUrl };
        }
      }
      return el;
    })
  );
}

let bootstrapInFlight: Promise<{
  boards: BoardRecord[];
  activeBoard: BoardRecord;
  migratedTheme?: ThemeMode;
  migratedGrid?: boolean;
}> | null = null;

export async function bootstrapBoardsFromStorage(
  preferredBoardId: string | null
): Promise<{ boards: BoardRecord[]; activeBoard: BoardRecord; migratedTheme?: ThemeMode; migratedGrid?: boolean }> {
  if (bootstrapInFlight) {
    return bootstrapInFlight;
  }
  bootstrapInFlight = runBootstrapBoardsFromStorage(preferredBoardId).finally(() => {
    bootstrapInFlight = null;
  });
  return bootstrapInFlight;
}

async function runBootstrapBoardsFromStorage(
  preferredBoardId: string | null
): Promise<{ boards: BoardRecord[]; activeBoard: BoardRecord; migratedTheme?: ThemeMode; migratedGrid?: boolean }> {
  let existing = await listBoards();

  if (existing.length === 0 && typeof window !== 'undefined') {
    // Check legacy localStorage board from v1 and migrate cleanly into IndexedDB
    try {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<CanvasDocument>;
        if (legacy && Array.isArray(legacy.elements)) {
          const now = Date.now();
          const migrated: BoardRecord = {
            id: `board_migrated_${now.toString(36)}`,
            version: 1,
            title:
              typeof legacy.title === 'string' && legacy.title.trim()
                ? legacy.title
                : 'Architecture Temps Réel',
            viewport: legacy.viewport ?? { panX: 80, panY: 30, zoom: 1 },
            elements: legacy.elements.map((el) => ({
              ...DEFAULT_STYLE,
              ...el,
              angle: typeof el.angle === 'number' ? el.angle : 0,
              seed: typeof el.seed === 'number' ? el.seed : 1000,
              text: typeof el.text === 'string' ? el.text : '',
            })),
            createdAt: now,
            updatedAt: now,
          };
          await saveBoard(migrated);
          window.localStorage.removeItem(LEGACY_STORAGE_KEY);
          existing = [migrated];
          return {
            boards: existing,
            activeBoard: migrated,
            migratedTheme: legacy.theme === 'dark' ? 'dark' : 'light',
            migratedGrid: legacy.showGrid !== false,
          };
        }
      }
    } catch {
      // Ignore corrupt legacy localStorage entry
    }
  }

  if (existing.length === 0) {
    const starter = createNewBoardRecord('Architecture Temps Réel', true);
    await saveBoard(starter);
    return { boards: [starter], activeBoard: starter };
  }

  // Safe startup garbage collection: no Undo/Redo history exists in memory yet
  try {
    await cleanupOrphanedAssets();
  } catch {
    // Never fail board startup because of background orphan cleanup
  }

  const active =
    (preferredBoardId && existing.find((b) => b.id === preferredBoardId)) || existing[0];
  return { boards: existing, activeBoard: active };
}

const VALID_ELEMENT_TYPES = new Set<ElementType>([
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
  'connector',
  'text',
  'freehand',
  'image',
  'icon',
  'table',
  'chart',
  'embed',
  'comment',
]);

const VALID_FILL_STYLES = new Set<FillStyle>(['pastel', 'solid', 'outline', 'hachure']);
const VALID_STROKE_STYLES = new Set<StrokeStyle>(['solid', 'dotted', 'dashed']);
const VALID_CONNECTOR_STYLES = new Set<ConnectorStyle>(['straight', 'elbow', 'curved', 'multi']);
const VALID_FONT_FAMILIES = new Set(FONT_OPTIONS.map((f) => f.value));
const MAX_IMPORTED_ELEMENTS = 50000;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function clampNumber(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function isValidPoint(v: unknown): v is Point {
  return isPlainObject(v) && isFiniteNumber(v.x) && isFiniteNumber(v.y);
}

function isSafeExternalUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageDataUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  if (/^data:image\/svg\+xml(;charset=utf-8)?(;base64)?,/i.test(trimmed)) {
    let decoded = trimmed;
    const commaIdx = trimmed.indexOf(',');
    const header = trimmed.slice(0, commaIdx);
    const body = trimmed.slice(commaIdx + 1);
    try {
      decoded = /;base64/i.test(header)
        ? atob(body.replace(/\s+/g, ''))
        : decodeURIComponent(body);
    } catch {
      return false;
    }
    if (
      /<script\b|javascript:|<foreignObject\b|<iframe\b|\bon[a-z]+\s*=/i.test(decoded)
    ) {
      return false;
    }
    return /<svg\b/i.test(decoded);
  }
  return false;
}

export interface ValidatedImportPayload {
  title: string;
  viewport: { panX: number; panY: number; zoom: number };
  elements: CanvasElement[];
  theme?: ThemeMode;
  showGrid?: boolean;
}

export function validateCanvasDocumentPayload(rawJson: string): ValidatedImportPayload | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed) || !Array.isArray(parsed.elements)) {
      return null;
    }
    if (parsed.elements.length > MAX_IMPORTED_ELEMENTS) {
      return null;
    }

    const rawViewport = isPlainObject(parsed.viewport) ? parsed.viewport : {};
    const viewport = {
      panX: isFiniteNumber(rawViewport.panX) ? clampNumber(rawViewport.panX, -1e6, 1e6) : 0,
      panY: isFiniteNumber(rawViewport.panY) ? clampNumber(rawViewport.panY, -1e6, 1e6) : 0,
      zoom: isFiniteNumber(rawViewport.zoom) ? clampNumber(rawViewport.zoom, 0.15, 4) : 1,
    };

    const usedIds = new Set<string>();
    const idRemap = new Map<string, string>();
    const sanitized: CanvasElement[] = [];

    for (let idx = 0; idx < parsed.elements.length; idx++) {
      const item = parsed.elements[idx];
      if (!isPlainObject(item)) return null;

      const elType = item.type;
      if (typeof elType !== 'string' || !VALID_ELEMENT_TYPES.has(elType as ElementType)) {
        return null;
      }
      if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y)) {
        return null;
      }

      const rawId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
      let finalId = rawId || `imp_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      if (usedIds.has(finalId)) {
        finalId = `${finalId}_${idx}`;
      }
      usedIds.add(finalId);
      if (rawId) {
        idRemap.set(rawId, finalId);
      }

      const width = isFiniteNumber(item.width)
        ? clampNumber(Math.abs(item.width), elType === 'connector' || elType === 'freehand' ? 0 : 4, 100000)
        : 160;
      const height = isFiniteNumber(item.height)
        ? clampNumber(Math.abs(item.height), elType === 'connector' || elType === 'freehand' ? 0 : 4, 100000)
        : 80;

      const fontFamily =
        typeof item.fontFamily === 'string' &&
        VALID_FONT_FAMILIES.has(item.fontFamily as CanvasElement['fontFamily'])
          ? (item.fontFamily as CanvasElement['fontFamily'])
          : DEFAULT_STYLE.fontFamily;

      const fillStyle =
        typeof item.fillStyle === 'string' && VALID_FILL_STYLES.has(item.fillStyle as FillStyle)
          ? (item.fillStyle as FillStyle)
          : DEFAULT_STYLE.fillStyle;

      const strokeStyle =
        typeof item.strokeStyle === 'string' && VALID_STROKE_STYLES.has(item.strokeStyle as StrokeStyle)
          ? (item.strokeStyle as StrokeStyle)
          : DEFAULT_STYLE.strokeStyle;

      const base: CanvasElement = {
        id: finalId,
        type: elType as ElementType,
        x: clampNumber(item.x, -1e6, 1e6),
        y: clampNumber(item.y, -1e6, 1e6),
        width,
        height,
        angle: isFiniteNumber(item.angle) ? item.angle : 0,
        seed: isFiniteNumber(item.seed)
          ? Math.max(1, Math.floor(Math.abs(item.seed)))
          : Math.floor(Math.random() * 100000) + 1,
        strokeColor:
          typeof item.strokeColor === 'string' && item.strokeColor.trim()
            ? item.strokeColor.trim().slice(0, 64)
            : DEFAULT_STYLE.strokeColor,
        fillColor:
          typeof item.fillColor === 'string' && item.fillColor.trim()
            ? item.fillColor.trim().slice(0, 64)
            : DEFAULT_STYLE.fillColor,
        fillStyle,
        strokeWidth: isFiniteNumber(item.strokeWidth)
          ? clampNumber(item.strokeWidth, 0.5, 24)
          : DEFAULT_STYLE.strokeWidth,
        strokeStyle,
        fontFamily,
        fontSize: isFiniteNumber(item.fontSize)
          ? clampNumber(item.fontSize, 8, 144)
          : DEFAULT_STYLE.fontSize,
        text: typeof item.text === 'string' ? item.text.slice(0, 20000) : '',
      };

      if (isFiniteNumber(item.opacity)) {
        base.opacity = clampNumber(item.opacity, 0, 1);
      }
      if (item.textAlign === 'left' || item.textAlign === 'center' || item.textAlign === 'right') {
        base.textAlign = item.textAlign;
      }
      if (item.verticalAlign === 'top' || item.verticalAlign === 'middle' || item.verticalAlign === 'bottom') {
        base.verticalAlign = item.verticalAlign;
      }
      if (isFiniteNumber(item.textPadding)) base.textPadding = clampNumber(item.textPadding, 0, 256);
      if (isFiniteNumber(item.lineHeight)) base.lineHeight = clampNumber(item.lineHeight, 0.5, 4);
      if (isFiniteNumber(item.letterSpacing)) base.letterSpacing = clampNumber(item.letterSpacing, -8, 16);
      if (typeof item.bold === 'boolean') base.bold = item.bold;
      if (typeof item.italic === 'boolean') base.italic = item.italic;
      if (typeof item.underline === 'boolean') base.underline = item.underline;
      if (typeof item.strikethrough === 'boolean') base.strikethrough = item.strikethrough;
      if (typeof item.linkUrl === 'string' && isSafeExternalUrl(item.linkUrl)) {
        base.linkUrl = item.linkUrl.slice(0, 2048);
      }
      if (typeof item.embedUrl === 'string' && isSafeExternalUrl(item.embedUrl)) {
        base.embedUrl = item.embedUrl.slice(0, 2048);
      }
      if (item.chartKind === 'bar' || item.chartKind === 'line' || item.chartKind === 'area' || item.chartKind === 'scatter' || item.chartKind === 'pie' || item.chartKind === 'donut' || item.chartKind === 'radar' || item.chartKind === 'quadrant') {
        base.chartKind = item.chartKind;
      }
      if (item.tableStyle === 'grid' || item.tableStyle === 'striped' || item.tableStyle === 'minimal' || item.tableStyle === 'bold') {
        base.tableStyle = item.tableStyle;
      }
      if (item.tableCellAlign === 'left' || item.tableCellAlign === 'center' || item.tableCellAlign === 'right') base.tableCellAlign = item.tableCellAlign;
      if (item.tableDensity === 'compact' || item.tableDensity === 'comfortable') base.tableDensity = item.tableDensity;
      if (item.tableBorder === 'all' || item.tableBorder === 'horizontal' || item.tableBorder === 'vertical' || item.tableBorder === 'none') base.tableBorder = item.tableBorder;
      if (typeof item.tableHeaderColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.tableHeaderColor)) base.tableHeaderColor = item.tableHeaderColor;
      if (item.chartPalette === 'vivid' || item.chartPalette === 'ocean' || item.chartPalette === 'earth' || item.chartPalette === 'mono') {
        base.chartPalette = item.chartPalette;
      }
      if (Array.isArray(item.chartSeriesNames)) {
        base.chartSeriesNames = item.chartSeriesNames.slice(0, 8).map((name) => typeof name === 'string' ? name.slice(0, 60) : '').filter(Boolean);
      }
      if (Array.isArray(item.chartSeriesColors)) {
        base.chartSeriesColors = item.chartSeriesColors.slice(0, 8).map((color) => typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '');
      }
      if (typeof item.chartXAxisLabel === 'string') base.chartXAxisLabel = item.chartXAxisLabel.slice(0, 60);
      if (typeof item.chartYAxisLabel === 'string') base.chartYAxisLabel = item.chartYAxisLabel.slice(0, 60);
      if (typeof item.chartShowLegend === 'boolean') base.chartShowLegend = item.chartShowLegend;
      if (typeof item.diagramGroupId === 'string' && item.diagramGroupId.trim()) {
        base.diagramGroupId = item.diagramGroupId.trim().slice(0, 128);
      }
      if (typeof item.groupId === 'string' && item.groupId.trim()) {
        base.groupId = item.groupId.trim().slice(0, 128);
      }

      if (elType === 'connector') {
        if (item.startPoint !== undefined && !isValidPoint(item.startPoint)) return null;
        if (item.endPoint !== undefined && !isValidPoint(item.endPoint)) return null;
        base.startPoint = isValidPoint(item.startPoint)
          ? { x: item.startPoint.x, y: item.startPoint.y }
          : { x: base.x, y: base.y };
        base.endPoint = isValidPoint(item.endPoint)
          ? { x: item.endPoint.x, y: item.endPoint.y }
          : { x: base.x + width, y: base.y + height };
        base.startBindingId =
          typeof item.startBindingId === 'string' ? item.startBindingId : null;
        base.endBindingId =
          typeof item.endBindingId === 'string' ? item.endBindingId : null;
        base.connectorStyle =
          typeof item.connectorStyle === 'string' &&
          VALID_CONNECTOR_STYLES.has(item.connectorStyle as ConnectorStyle)
            ? (item.connectorStyle as ConnectorStyle)
            : 'elbow';
        if (typeof item.connectorArrowStart === 'boolean') {
          base.connectorArrowStart = item.connectorArrowStart;
        }
        if (typeof item.connectorArrowEnd === 'boolean') {
          base.connectorArrowEnd = item.connectorArrowEnd;
        }
        if (Array.isArray(item.connectorPoints)) {
          const routePoints = item.connectorPoints.slice(0, 64);
          if (!routePoints.every(isValidPoint)) return null;
          base.connectorPoints = routePoints.map((point) => ({
            x: clampNumber(point.x, -1e6, 1e6),
            y: clampNumber(point.y, -1e6, 1e6),
          }));
        }
      } else if (elType === 'freehand') {
        if (!Array.isArray(item.points) || !item.points.every(isValidPoint)) {
          return null;
        }
        base.points = item.points.map((p) => ({ x: p.x, y: p.y }));
        if (typeof item.isHighlighter === 'boolean') {
          base.isHighlighter = item.isHighlighter;
        }
      } else if (elType === 'image') {
        if (typeof item.imageDataUrl === 'string' && isSafeImageDataUrl(item.imageDataUrl)) {
          base.imageDataUrl = item.imageDataUrl;
        }
        if (typeof item.imageName === 'string') {
          base.imageName = item.imageName.slice(0, 180);
        }
        // Do not preserve untrusted external assetId references across imports
      } else if (elType === 'icon') {
        if (typeof item.iconName === 'string' && item.iconName.trim()) {
          base.iconName = item.iconName.trim().slice(0, 64);
        }
        if (item.iconProvider === 'lucide' || item.iconProvider === 'koboyo') {
          // Legacy Koboyo icons are now rendered through the Lucide compatibility fallback.
          base.iconProvider = 'lucide';
        }
        if (typeof item.iconSvgMarkup === 'string') {
          const safeSvg = sanitizeSvgMarkup(item.iconSvgMarkup);
          if (safeSvg) base.iconSvgMarkup = safeSvg;
        }
        if (typeof item.iconEmoji === 'string' && item.iconEmoji.trim()) {
          base.iconEmoji = item.iconEmoji.trim().slice(0, 64);
        }
        if (typeof item.iconTintColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.iconTintColor)) {
          base.iconTintColor = item.iconTintColor;
        }
      } else if (elType === 'embed') {
        if (typeof item.embedUrl !== 'string' || !isSafeExternalUrl(item.embedUrl)) {
          return null;
        }
        base.embedUrl = item.embedUrl.slice(0, 2048);
      } else if (elType === 'comment') {
        base.commentResolved = item.commentResolved === true;
      }

      sanitized.push(base);
    }

    // Remap and clean dangling connector bindings
    for (const el of sanitized) {
      if (el.type === 'connector') {
        if (el.startBindingId) {
          const mapped = idRemap.get(el.startBindingId) ?? el.startBindingId;
          el.startBindingId = usedIds.has(mapped) && mapped !== el.id ? mapped : null;
        }
        if (el.endBindingId) {
          const mapped = idRemap.get(el.endBindingId) ?? el.endBindingId;
          el.endBindingId = usedIds.has(mapped) && mapped !== el.id ? mapped : null;
        }
      }
    }

    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 160)
        : 'Tableau importé';

    return {
      title,
      viewport,
      elements: sanitized,
      theme: parsed.theme === 'dark' ? 'dark' : parsed.theme === 'light' ? 'light' : undefined,
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : undefined,
    };
  } catch {
    return null;
  }
}

export async function validateAndMaterializeImportedJson(
  rawJson: string
): Promise<{ board: BoardRecord; theme?: ThemeMode; showGrid?: boolean } | null> {
  const validated = validateCanvasDocumentPayload(rawJson);
  if (!validated) return null;

  const board = createNewBoardRecord(validated.title, false);
  board.viewport = validated.viewport;

  const createdAssetIds: string[] = [];
  const materializedElements: CanvasElement[] = [];

  try {
    for (const el of validated.elements) {
      if (el.type === 'image' && el.imageDataUrl) {
        const blob = await dataUrlToBlob(el.imageDataUrl);
        const { assetId } = await saveImageBlobAsset(board.id, blob);
        createdAssetIds.push(assetId);
        materializedElements.push({
          ...el,
          assetId,
          imageDataUrl: undefined,
        });
        continue;
      }
      materializedElements.push(el);
    }

    board.elements = materializedElements;
    await saveBoard(board);
    return {
      board,
      theme: validated.theme,
      showGrid: validated.showGrid,
    };
  } catch {
    if (createdAssetIds.length > 0) {
      await db.assets.bulkDelete(createdAssetIds).catch(() => {});
    }
    return null;
  }
}
