import { db, StoredAsset } from '@/database/db';
import {
  BoardRecord,
  CanvasDocument,
  CanvasElement,
  DEFAULT_STYLE,
  ThemeMode,
  UIPreferences,
} from '@/types/canvas';

export const UI_PREFS_KEY = 'koboyo_ui_prefs_v1';
export const LEGACY_STORAGE_KEY = 'koboyo_canvas_document_v1';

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

  const active =
    (preferredBoardId && existing.find((b) => b.id === preferredBoardId)) || existing[0];
  return { boards: existing, activeBoard: active };
}

export async function validateAndMaterializeImportedJson(
  rawJson: string
): Promise<{ board: BoardRecord; theme?: ThemeMode; showGrid?: boolean } | null> {
  try {
    const parsed = JSON.parse(rawJson) as Partial<CanvasDocument>;
    if (!parsed || !Array.isArray(parsed.elements)) return null;

    const board = createNewBoardRecord(
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title
        : 'Tableau importé',
      false
    );
    board.viewport = {
      panX: typeof parsed.viewport?.panX === 'number' ? parsed.viewport.panX : 0,
      panY: typeof parsed.viewport?.panY === 'number' ? parsed.viewport.panY : 0,
      zoom: typeof parsed.viewport?.zoom === 'number' ? parsed.viewport.zoom : 1,
    };

    const materializedElements: CanvasElement[] = [];
    for (const el of parsed.elements) {
      if (el.type === 'image' && el.imageDataUrl && el.imageDataUrl.startsWith('data:')) {
        try {
          const blob = await dataUrlToBlob(el.imageDataUrl);
          const { assetId } = await saveImageBlobAsset(board.id, blob);
          materializedElements.push({
            ...DEFAULT_STYLE,
            ...el,
            assetId,
            imageDataUrl: undefined,
          });
          continue;
        } catch {
          // Fall through if conversion fails
        }
      }
      materializedElements.push({
        ...DEFAULT_STYLE,
        ...el,
        angle: typeof el.angle === 'number' ? el.angle : 0,
        seed: typeof el.seed === 'number' ? el.seed : Math.floor(Math.random() * 100000),
        text: typeof el.text === 'string' ? el.text : '',
      });
    }

    board.elements = materializedElements;
    await saveBoard(board);
    return {
      board,
      theme: parsed.theme === 'dark' ? 'dark' : parsed.theme === 'light' ? 'light' : undefined,
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : undefined,
    };
  } catch {
    return null;
  }
}
