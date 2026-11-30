import { CanvasDocument, CanvasElement, DEFAULT_STYLE } from './types';

export const STORAGE_KEY = 'koboyo_canvas_document_v1';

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
  };

  return [n1, n2, n3, n4, sticky, c1, c2, c3];
}

export function createEmptyDocument(
  theme: 'light' | 'dark' = 'light',
  withStarter = false
): CanvasDocument {
  return {
    version: 1,
    title: withStarter ? 'Architecture Temps Réel' : 'Tableau sans titre',
    theme,
    showGrid: true,
    viewport: { panX: 80, panY: 30, zoom: 1 },
    elements: withStarter ? createStarterElements() : [],
  };
}

export function loadDocumentFromStorage(): CanvasDocument | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CanvasDocument>;
    if (!parsed || !Array.isArray(parsed.elements)) return null;
    return {
      version: parsed.version ?? 1,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : 'Tableau sans titre',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      showGrid: parsed.showGrid !== false,
      viewport: {
        panX: typeof parsed.viewport?.panX === 'number' ? parsed.viewport.panX : 0,
        panY: typeof parsed.viewport?.panY === 'number' ? parsed.viewport.panY : 0,
        zoom: typeof parsed.viewport?.zoom === 'number' ? parsed.viewport.zoom : 1,
      },
      elements: parsed.elements.map((el) => ({
        ...DEFAULT_STYLE,
        ...el,
        angle: typeof el.angle === 'number' ? el.angle : 0,
        seed: typeof el.seed === 'number' ? el.seed : Math.floor(Math.random() * 100000),
        text: typeof el.text === 'string' ? el.text : '',
      })),
    };
  } catch {
    return null;
  }
}

export function saveDocumentToStorage(doc: CanvasDocument): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function validateImportedDocument(rawJson: string): CanvasDocument | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<CanvasDocument>;
    if (!parsed || !Array.isArray(parsed.elements)) return null;
    return {
      version: 1,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : 'Tableau importé',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      showGrid: parsed.showGrid !== false,
      viewport: {
        panX: typeof parsed.viewport?.panX === 'number' ? parsed.viewport.panX : 0,
        panY: typeof parsed.viewport?.panY === 'number' ? parsed.viewport.panY : 0,
        zoom: typeof parsed.viewport?.zoom === 'number' ? parsed.viewport.zoom : 1,
      },
      elements: parsed.elements,
    };
  } catch {
    return null;
  }
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
