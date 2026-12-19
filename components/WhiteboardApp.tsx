'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import BoardsModal from './BoardsModal';
import CanvasBoard from './CanvasBoard';
import CodePanel from './CodePanel';
import FloatingToolbars from './FloatingToolbars';
import IconsModal from './IconsModal';
import ImageLibraryModal from './ImageLibraryModal';
import PresentationMode from './PresentationMode';
import ShortcutsModal from './ShortcutsModal';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useServiceWorker } from '@/hooks/useServiceWorker';
import {
  computeFitViewport,
  createLinkedShapeToRight,
  getConnectorEndpoints,
  screenToWorld,
  zoomAtPoint,
} from '@/lib/geometry';
import {
  exportCanvasAsPng,
  exportCanvasAsSvg,
  exportCanvasRegionAsJson,
  exportCanvasRegionAsPng,
  exportDocumentAsJson,
  exportProjectAsYekola,
} from '@/lib/exportUtils';
import { mergeDiagramElements } from '@/lib/diagramApply';
import { getSafeEmbedUrl } from '@/lib/richText';
import {
  bootstrapBoardsFromStorage,
  createNewBoardRecord,
  deleteBoard,
  duplicateBoard,
  getBoard,
  getStorageErrorMessage,
  hydrateBoardAssets,
  listBoards,
  loadUIPreferences,
  saveBoard,
  saveImageBlobAsset,
  saveUIPreferences,
  validateAndMaterializeImportedJson,
  validateCanvasDocumentPayload,
} from '@/services/storageService';
import {
  BoardRecord,
  CanvasDocument,
  CanvasElement,
  ChartKind,
  ConnectorStyle,
  DEFAULT_STYLE,
  DrawSubTool,
  SaveStatus,
  StyleDefaults,
  ThemeMode,
  ToolType,
  UIPreferences,
  ViewportState,
} from '@/types/canvas';

function makeSeed(): number {
  return Math.floor(Math.random() * 900000) + 1000;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const emptySubscribe = () => () => {};

export default function WhiteboardApp() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <main className="relative w-screen h-screen overflow-hidden bg-white dark:bg-[#1C1C1F] flex items-center justify-center">
        <div className="text-sm text-[#1F2937]/60 dark:text-[#D4D4D8]/60 font-medium">
          Chargement de Yekola…
        </div>
      </main>
    );
  }

  return <WhiteboardWorkspace />;
}

function WhiteboardWorkspace() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hydratedUrlsRef = useRef<string[]>([]);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);
  const [renderAllForExport, setRenderAllForExport] = useState(false);

  // L'export clone le DOM vivant : désactiver temporairement le culling,
  // laisser React committer/peindre le rendu complet, puis exporter.
  const exportWithFullRender = useCallback(async (run: () => Promise<void>) => {
    setRenderAllForExport(true);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    try {
      await run();
    } finally {
      setRenderAllForExport(false);
    }
  }, []);

  const [prefs, setPrefs] = useState<UIPreferences>(() => loadUIPreferences());
  const [boards, setBoards] = useState<BoardRecord[]>([]);
  const [activeBoard, setActiveBoard] = useState<BoardRecord | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [storageUsagePercent, setStorageUsagePercent] = useState<number | null>(null);

  const [history, setHistory] = useState<{ past: CanvasElement[][]; future: CanvasElement[][] }>({
    past: [],
    future: [],
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingExportArea, setPendingExportArea] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [drawSubTool, setDrawSubTool] = useState<DrawSubTool>(() => prefs.drawSubTool);
  const [activeTool, setActiveTool] = useState<ToolType>(() => prefs.activeTool);
  const [chartKind, setChartKind] = useState<ChartKind>('bar');
  const [styleDefaults, setStyleDefaults] = useState<StyleDefaults>(DEFAULT_STYLE);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [codeOpen, setCodeOpen] = useState(false);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [imageLibraryOpen, setImageLibraryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [boardsOpen, setBoardsOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { updateAvailable, applyUpdate, offlineCacheReady } = useServiceWorker();

  const readStorageUsagePercent = useCallback(async (): Promise<number | null> => {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === 'number' && typeof estimate.quota === 'number' && estimate.quota > 0) {
        return Math.min(100, Math.round((estimate.usage / estimate.quota) * 100));
      }
    } catch {
      // Storage estimates are advisory and may be unavailable in restricted contexts.
    }
    return null;
  }, []);

  const refreshStorageEstimate = useCallback(async () => {
    const usagePercent = await readStorageUsagePercent();
    if (usagePercent !== null) setStorageUsagePercent(usagePercent);
  }, [readStorageUsagePercent]);

  useEffect(() => {
    let cancelled = false;
    void readStorageUsagePercent().then((usagePercent) => {
      if (!cancelled && usagePercent !== null) setStorageUsagePercent(usagePercent);
    });
    return () => {
      cancelled = true;
    };
  }, [readStorageUsagePercent]);

  const activeBoardRef = useRef<BoardRecord | null>(activeBoard);
  useEffect(() => {
    activeBoardRef.current = activeBoard;
  }, [activeBoard]);

  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const revokeHydratedUrls = useCallback(() => {
    for (const url of hydratedUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    hydratedUrlsRef.current = [];
  }, []);

  const loadHydratedBoard = useCallback(
    async (record: BoardRecord) => {
      const { elements, createdUrls } = await hydrateBoardAssets(record);
      revokeHydratedUrls();
      hydratedUrlsRef.current = createdUrls;
      const vp = record.viewport;
      const safeViewport: ViewportState = {
        panX: vp && Number.isFinite(vp.panX) ? vp.panX : 80,
        panY: vp && Number.isFinite(vp.panY) ? vp.panY : 30,
        zoom: vp && Number.isFinite(vp.zoom) && vp.zoom >= 0.15 && vp.zoom <= 4 ? vp.zoom : 1,
      };
      return { ...record, viewport: safeViewport, elements };
    },
    [revokeHydratedUrls]
  );

  // Bootstrap boards from IndexedDB on initial mount (with safety timeout fallback)
  useEffect(() => {
    let cancelled = false;
    let settled = false;

    const applyFallbackBoard = (status: SaveStatus) => {
      if (cancelled || settled) return;
      settled = true;
      const fallback = createNewBoardRecord('Tableau local', true);
      setBoards([fallback]);
      setActiveBoard(fallback);
      setSaveStatus(status);
    };

    const watchdogTimer = setTimeout(() => {
      applyFallbackBoard('error');
    }, 3500);

    bootstrapBoardsFromStorage(prefsRef.current.activeBoardId)
      .then(async ({ boards: allBoards, activeBoard: initial, migratedTheme, migratedGrid }) => {
        if (cancelled) return;
        const hydrated = await loadHydratedBoard(initial);
        if (cancelled || settled) return;
        settled = true;
        clearTimeout(watchdogTimer);
        setBoards(allBoards);
        setActiveBoard(hydrated);
        setSaveStatus('saved');
        setPrefs((prev) => ({
          ...prev,
          activeBoardId: hydrated.id,
          ...(migratedTheme ? { theme: migratedTheme } : {}),
          ...(typeof migratedGrid === 'boolean' ? { showGrid: migratedGrid } : {}),
        }));
      })
      .catch(() => {
        clearTimeout(watchdogTimer);
        applyFallbackBoard('error');
      });

    return () => {
      cancelled = true;
      clearTimeout(watchdogTimer);
      revokeHydratedUrls();
    };
  }, [loadHydratedBoard, revokeHydratedUrls]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.theme === 'dark');
  }, [prefs.theme]);

  // Persist light UI preferences in localStorage
  useEffect(() => {
    saveUIPreferences({
      ...prefs,
      activeTool: activeTool === 'exportArea' ? 'select' : activeTool,
      drawSubTool,
      activeBoardId: activeBoard?.id ?? prefs.activeBoardId,
    });
  }, [prefs, activeTool, drawSubTool, activeBoard?.id]);

  const flushSaveNow = useCallback(async (boardToSave?: BoardRecord | null) => {
    const target = boardToSave ?? activeBoardRef.current;
    if (!target) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    isDirtyRef.current = false;
    setSaveStatus('saving');
    try {
      await saveBoard(target);
      const updatedList = await listBoards();
      setBoards(updatedList);
      setSaveErrorMessage(null);
      setSaveStatus('saved');
      void refreshStorageEstimate();
    } catch (error) {
      setSaveErrorMessage(getStorageErrorMessage(error));
      setSaveStatus('error');
    }
  }, [refreshStorageEstimate]);

  const scheduleBoardSave = useCallback((nextBoard: BoardRecord) => {
    isDirtyRef.current = true;
    setSaveStatus('dirty');
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      const latest = activeBoardRef.current;
      if (!latest || latest.id !== nextBoard.id) return;
      isDirtyRef.current = false;
      setSaveStatus('saving');
      saveBoard(latest)
        .then(async () => {
          const updatedList = await listBoards();
          setBoards(updatedList);
          setSaveErrorMessage(null);
          setSaveStatus('saved');
          void refreshStorageEstimate();
        })
        .catch((error: unknown) => {
          setSaveErrorMessage(getStorageErrorMessage(error));
          setSaveStatus('error');
        });
    }, 450);
  }, [refreshStorageEstimate]);

  // Flush pending IndexedDB write if user backgrounds or closes tab
  useEffect(() => {
    const flushIfDirty = () => {
      if (isDirtyRef.current && activeBoardRef.current) {
        if (saveTimerRef.current) {
          clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        isDirtyRef.current = false;
        void saveBoard(activeBoardRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushIfDirty();
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushIfDirty);
    return () => {
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushIfDirty);
    };
  }, []);

  const updateActiveBoard = useCallback(
    (updater: (prev: BoardRecord) => BoardRecord) => {
      setActiveBoard((prev) => {
        if (!prev) return prev;
        const next = { ...updater(prev), updatedAt: Date.now() };
        scheduleBoardSave(next);
        return next;
      });
    },
    [scheduleBoardSave]
  );

  const elements = useMemo(() => activeBoard?.elements ?? [], [activeBoard?.elements]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedElements = useMemo(
    () => elements.filter((e) => selectedSet.has(e.id)),
    [elements, selectedSet]
  );

  const commitElements = useCallback(
    (nextElements: CanvasElement[], nextSelectedIds?: string[], historySnapshot?: CanvasElement[]) => {
      const currentElements = historySnapshot ?? activeBoardRef.current?.elements ?? [];
      setHistory((prev) => ({
        past: [...prev.past.slice(-49), currentElements],
        future: [],
      }));
      updateActiveBoard((prev) => ({ ...prev, elements: nextElements }));
      if (nextSelectedIds !== undefined) {
        setSelectedIds(nextSelectedIds);
      }
    },
    [updateActiveBoard]
  );

  const liveUpdateElements = useCallback(
    (nextElements: CanvasElement[]) => {
      updateActiveBoard((prev) => ({ ...prev, elements: nextElements }));
    },
    [updateActiveBoard]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      const currentElements = activeBoardRef.current?.elements ?? [];
      updateActiveBoard((curr) => ({ ...curr, elements: previous }));
      setSelectedIds([]);
      return {
        past: nextPast,
        future: [currentElements, ...prev.future.slice(0, 49)],
      };
    });
  }, [updateActiveBoard]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const nextEl = prev.future[0];
      const nextFuture = prev.future.slice(1);
      const currentElements = activeBoardRef.current?.elements ?? [];
      updateActiveBoard((curr) => ({ ...curr, elements: nextEl }));
      setSelectedIds([]);
      return {
        past: [...prev.past.slice(-49), currentElements],
        future: nextFuture,
      };
    });
  }, [updateActiveBoard]);

  const handleDuplicateSelected = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length === 0) return;
    const selectedElements = currentBoard.elements.filter((el) => selectedSet.has(el.id));
    const idMap = new Map(selectedElements.map((el) => [el.id, makeId('dup')] as const));
    const groupIdMap = new Map<string, string>();
    const clones = selectedElements.map((el) => {
      let groupId: string | undefined;
      if (el.groupId) {
        groupId = groupIdMap.get(el.groupId);
        if (!groupId) {
          groupId = makeId('group');
          groupIdMap.set(el.groupId, groupId);
        }
      }
      return {
        ...el,
        id: idMap.get(el.id)!,
        x: el.x + 28,
        y: el.y + 28,
        seed: makeSeed(),
        groupId,
        diagramGroupId: undefined,
        startPoint: el.startPoint
          ? { x: el.startPoint.x + 28, y: el.startPoint.y + 28 }
          : undefined,
        endPoint: el.endPoint
          ? { x: el.endPoint.x + 28, y: el.endPoint.y + 28 }
          : undefined,
        connectorPoints: el.connectorPoints?.map((point) => ({
          x: point.x + 28,
          y: point.y + 28,
        })),
        startBindingId: el.startBindingId ? idMap.get(el.startBindingId) ?? null : null,
        endBindingId: el.endBindingId ? idMap.get(el.endBindingId) ?? null : null,
      };
    });
    if (clones.length > 0) {
      commitElements(
        [...currentBoard.elements, ...clones],
        clones.map((clone) => clone.id)
      );
    }
  }, [commitElements, selectedIds, selectedSet]);

  const handleGroupSelected = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length < 2) return;
    const groupId = makeId('group');
    const next = currentBoard.elements.map((el) =>
      selectedSet.has(el.id) ? { ...el, groupId } : el
    );
    commitElements(next, selectedIds);
  }, [commitElements, selectedIds, selectedSet]);

  const handleUngroupSelected = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length === 0) return;
    const groupIds = new Set(
      currentBoard.elements
        .filter((el) => selectedSet.has(el.id) && el.groupId)
        .map((el) => el.groupId as string)
    );
    if (groupIds.size === 0) return;
    const ungroupedIds: string[] = [];
    const next = currentBoard.elements.map((el) => {
      if (!el.groupId || !groupIds.has(el.groupId)) return el;
      ungroupedIds.push(el.id);
      return { ...el, groupId: undefined };
    });
    commitElements(next, ungroupedIds);
  }, [commitElements, selectedIds.length, selectedSet]);

  const handleDeleteSelected = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length === 0) return;
    const remaining = currentBoard.elements
      .filter((el) => !selectedSet.has(el.id))
      .map((el) => {
        if (el.type !== 'connector') return el;
        return {
          ...el,
          startBindingId:
            el.startBindingId && selectedSet.has(el.startBindingId) ? null : el.startBindingId,
          endBindingId:
            el.endBindingId && selectedSet.has(el.endBindingId) ? null : el.endBindingId,
        };
      });
    commitElements(remaining, []);
  }, [commitElements, selectedIds.length, selectedSet]);

  const handleBringToFront = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length === 0) return;
    const unselected = currentBoard.elements.filter((e) => !selectedSet.has(e.id));
    const selected = currentBoard.elements.filter((e) => selectedSet.has(e.id));
    commitElements([...unselected, ...selected], selectedIds);
  }, [commitElements, selectedIds, selectedSet]);

  const handleSendToBack = useCallback(() => {
    const currentBoard = activeBoardRef.current;
    if (!currentBoard || selectedIds.length === 0) return;
    const unselected = currentBoard.elements.filter((e) => !selectedSet.has(e.id));
    const selected = currentBoard.elements.filter((e) => selectedSet.has(e.id));
    commitElements([...selected, ...unselected], selectedIds);
  }, [commitElements, selectedIds, selectedSet]);

  const handleUpdateSelectedStyle = useCallback(
    (patch: Partial<CanvasElement>) => {
      setStyleDefaults((prev) => ({
        ...prev,
        ...(patch.strokeColor !== undefined ? { strokeColor: patch.strokeColor } : {}),
        ...(patch.fillColor !== undefined ? { fillColor: patch.fillColor } : {}),
        ...(patch.fillStyle !== undefined ? { fillStyle: patch.fillStyle } : {}),
        ...(patch.strokeWidth !== undefined ? { strokeWidth: patch.strokeWidth } : {}),
        ...(patch.strokeStyle !== undefined ? { strokeStyle: patch.strokeStyle } : {}),
        ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
        ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
        ...(patch.connectorStyle !== undefined ? { connectorStyle: patch.connectorStyle } : {}),
      }));
      const currentBoard = activeBoardRef.current;
      if (!currentBoard || selectedIds.length === 0) return;
      const next = currentBoard.elements.map((el) =>
        selectedSet.has(el.id) ? { ...el, ...patch } : el
      );
      commitElements(next, selectedIds);
    },
    [commitElements, selectedIds, selectedSet]
  );

  const handleZoomBy = useCallback(
    (factor: number) => {
      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
      updateActiveBoard((prev) => ({
        ...prev,
        viewport: zoomAtPoint(prev.viewport, { x: cx, y: cy }, prev.viewport.zoom * factor),
      }));
    },
    [updateActiveBoard]
  );

  const handleZoomReset = useCallback(() => {
    const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
    const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
    updateActiveBoard((prev) => ({
      ...prev,
      viewport: zoomAtPoint(prev.viewport, { x: cx, y: cy }, 1),
    }));
  }, [updateActiveBoard]);

  const handleZoomFit = useCallback(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const h = typeof window !== 'undefined' ? window.innerHeight : 900;
    updateActiveBoard((prev) => ({
      ...prev,
      viewport: computeFitViewport(prev.elements, w, h),
    }));
  }, [updateActiveBoard]);

  const handlePickIcon = useCallback(
    (iconName: string, label: string, iconProvider: CanvasElement['iconProvider'] = 'lucide', iconSvgMarkup?: string) => {
      const currentBoard = activeBoardRef.current;
      if (!currentBoard) return;
      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
      const worldCenter = screenToWorld({ x: cx, y: cy }, currentBoard.viewport);
      const id = makeId('icon');
      const newEl: CanvasElement = {
        id,
        type: 'icon',
        x: worldCenter.x - 48,
        y: worldCenter.y - 48,
        width: 96,
        height: 96,
        angle: 0,
        seed: makeSeed(),
        strokeColor: styleDefaults.strokeColor,
        fillColor: 'none',
        fillStyle: 'outline',
        strokeWidth: styleDefaults.strokeWidth,
        strokeStyle: 'solid',
        fontFamily: styleDefaults.fontFamily,
        fontSize: 14,
        text: label,
        iconName,
        iconProvider,
        ...(iconSvgMarkup ? { iconSvgMarkup } : {}),
      };
      commitElements([...currentBoard.elements, newEl], [id]);
      setActiveTool('select');
    },
    [commitElements, styleDefaults]
  );

  const handlePickEmoji = useCallback(
    (emoji: string, label: string) => {
      const currentBoard = activeBoardRef.current;
      if (!currentBoard) return;
      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
      const worldCenter = screenToWorld({ x: cx, y: cy }, currentBoard.viewport);
      const id = makeId('emoji');
      const newEl: CanvasElement = {
        id,
        type: 'icon',
        x: worldCenter.x - 48,
        y: worldCenter.y - 48,
        width: 96,
        height: 96,
        angle: 0,
        seed: makeSeed(),
        strokeColor: styleDefaults.strokeColor,
        fillColor: 'none',
        fillStyle: 'outline',
        strokeWidth: styleDefaults.strokeWidth,
        strokeStyle: 'solid',
        fontFamily: styleDefaults.fontFamily,
        fontSize: 72,
        text: '',
        iconEmoji: emoji,
        iconName: `emoji-${label.toLocaleLowerCase()}`,
      };
      commitElements([...currentBoard.elements, newEl], [id]);
      setActiveTool('select');
    },
    [commitElements, styleDefaults]
  );

  const handleImportImageFile = useCallback(
    async (file: File) => {
      const currentBoard = activeBoardRef.current;
      if (!currentBoard) return;
      const supportedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
      if (!supportedTypes.has(file.type) || file.size > 25 * 1024 * 1024) {
        setSaveStatus('error');
        return;
      }
      try {
        const { assetId, objectUrl } = await saveImageBlobAsset(currentBoard.id, file);
        const img = new Image();
        img.onload = () => {
          const latest = activeBoardRef.current;
          if (!latest || latest.id !== currentBoard.id) {
            URL.revokeObjectURL(objectUrl);
            return;
          }
          hydratedUrlsRef.current.push(objectUrl);
          const maxDim = 360;
          const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(60, Math.round(img.width * ratio));
          const h = Math.max(60, Math.round(img.height * ratio));
          const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
          const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
          const worldCenter = screenToWorld({ x: cx, y: cy }, latest.viewport);
          const id = makeId('img');
          const el: CanvasElement = {
            id,
            type: 'image',
            x: worldCenter.x - w / 2,
            y: worldCenter.y - h / 2,
            width: w,
            height: h,
            angle: 0,
            seed: makeSeed(),
            strokeColor: 'ink',
            fillColor: 'none',
            fillStyle: 'outline',
            strokeWidth: 2,
            strokeStyle: 'solid',
            fontFamily: styleDefaults.fontFamily,
            fontSize: 16,
            text: '',
            assetId,
            imageDataUrl: objectUrl,
            imageName: file.name,
          };
          commitElements([...latest.elements, el], [id]);
          setActiveTool('select');
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          setSaveStatus('error');
        };
        img.src = objectUrl;
      } catch {
        setSaveStatus('error');
      }
    },
    [commitElements, styleDefaults.fontFamily]
  );

  const handlePickImageFromLibrary = useCallback(
    (sourceId: string) => {
      const currentBoard = activeBoardRef.current;
      const source = currentBoard?.elements.find(
        (element) => element.id === sourceId && element.type === 'image'
      );
      if (!currentBoard || !source) return;

      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
      const worldCenter = screenToWorld({ x: cx, y: cy }, currentBoard.viewport);
      const id = makeId('img');
      const clone: CanvasElement = {
        ...source,
        id,
        x: worldCenter.x - source.width / 2,
        y: worldCenter.y - source.height / 2,
        seed: makeSeed(),
      };
      commitElements([...currentBoard.elements, clone], [id]);
      setImageLibraryOpen(false);
      setActiveTool('select');
    },
    [commitElements]
  );

  const handleRenameImage = useCallback(
    (imageId: string, nextName: string) => {
      const currentBoard = activeBoardRef.current;
      const source = currentBoard?.elements.find(
        (element) => element.id === imageId && element.type === 'image'
      );
      const name = nextName.trim().slice(0, 120);
      if (!currentBoard || !source || !name) return;

      const next = currentBoard.elements.map((element) => {
        const isSameAsset =
          element.type === 'image' &&
          (source.assetId ? element.assetId === source.assetId : element.id === source.id);
        return isSameAsset ? { ...element, imageName: name } : element;
      });
      commitElements(next, selectedIds);
    },
    [commitElements, selectedIds]
  );

  const handleDeleteImageFromLibrary = useCallback(
    (imageId: string) => {
      const currentBoard = activeBoardRef.current;
      const source = currentBoard?.elements.find(
        (element) => element.id === imageId && element.type === 'image'
      );
      if (!currentBoard || !source) return;
      if (
        typeof window !== 'undefined' &&
        !window.confirm('Supprimer cette image et toutes ses occurrences de ce tableau ?')
      ) return;

      const isSameAsset = (element: CanvasElement) =>
        element.type === 'image' &&
        (source.assetId ? element.assetId === source.assetId : element.id === source.id);
      const removedIds = new Set(currentBoard.elements.filter(isSameAsset).map((element) => element.id));
      const next = currentBoard.elements.filter((element) => !removedIds.has(element.id));
      commitElements(next, selectedIds.filter((id) => !removedIds.has(id)));
    },
    [commitElements, selectedIds]
  );

  const handleReplaceImage = useCallback(
    async (imageId: string, file: File) => {
      const currentBoard = activeBoardRef.current;
      const source = currentBoard?.elements.find(
        (element) => element.id === imageId && element.type === 'image'
      );
      if (!currentBoard || !source?.assetId) return;

      const supportedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
      if (!supportedTypes.has(file.type) || file.size > 25 * 1024 * 1024) {
        setSaveStatus('error');
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      const dimensions = await new Promise<{ width: number; height: number } | null>((resolve) => {
        const preview = new Image();
        preview.onload = () => resolve({
          width: preview.naturalWidth || preview.width,
          height: preview.naturalHeight || preview.height,
        });
        preview.onerror = () => resolve(null);
        preview.src = previewUrl;
      });
      URL.revokeObjectURL(previewUrl);

      if (!dimensions || dimensions.width <= 0 || dimensions.height <= 0) {
        setSaveStatus('error');
        return;
      }

      try {
        const { assetId: replacementAssetId, objectUrl } = await saveImageBlobAsset(currentBoard.id, file);
        const latest = activeBoardRef.current;
        if (!latest || latest.id !== currentBoard.id) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        hydratedUrlsRef.current.push(objectUrl);
        const next = latest.elements.map((element) => {
          if (element.type !== 'image' || element.assetId !== source.assetId) return element;
          const scale = Math.min(
            element.width / dimensions.width,
            element.height / dimensions.height
          );
          const width = Math.max(1, dimensions.width * scale);
          const height = Math.max(1, dimensions.height * scale);
          return {
            ...element,
            assetId: replacementAssetId,
            x: element.x + (element.width - width) / 2,
            y: element.y + (element.height - height) / 2,
            width,
            height,
            imageDataUrl: objectUrl,
            imageName: file.name,
          };
        });
        commitElements(next, selectedIds);
      } catch {
        setSaveStatus('error');
      }
    },
    [commitElements, selectedIds]
  );

  const handleCreateEmbed = useCallback(
    (rawUrl: string) => {
      const currentBoard = activeBoardRef.current;
      const embedUrl = getSafeEmbedUrl(rawUrl);
      if (!currentBoard || !embedUrl) return;

      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 720;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 450;
      const worldCenter = screenToWorld({ x: cx, y: cy }, currentBoard.viewport);
      const width = 480;
      const height = 300;
      const id = makeId('embed');
      const newElement: CanvasElement = {
        id,
        type: 'embed',
        x: worldCenter.x - width / 2,
        y: worldCenter.y - height / 2,
        width,
        height,
        angle: 0,
        seed: makeSeed(),
        strokeColor: styleDefaults.strokeColor,
        fillColor: '#F8FAFC',
        fillStyle: 'solid',
        strokeWidth: 1.75,
        strokeStyle: 'solid',
        fontFamily: styleDefaults.fontFamily,
        fontSize: 18,
        text: new URL(embedUrl).hostname,
        embedUrl,
      };
      commitElements([...currentBoard.elements, newElement], [id]);
      setActiveTool('select');
    },
    [commitElements, styleDefaults.fontFamily, styleDefaults.strokeColor]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (editingId || isInput || presentOpen) return;

      const mod = e.ctrlKey || e.metaKey;
      const currentBoard = activeBoardRef.current;
      const isArrowKey =
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight';

      // Nudge is available with arrows (1px), Shift+arrows (10px),
      // and Ctrl/Cmd+Shift+arrows (100px).
      if (
        isArrowKey &&
        selectedIds.length > 0 &&
        currentBoard &&
        (!mod || e.shiftKey)
      ) {
        e.preventDefault();
        const step = mod && e.shiftKey ? 100 : e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        const currentMap = new Map(currentBoard.elements.map((item) => [item.id, item]));
        const next = currentBoard.elements.map((el) => {
          if (!selectedSet.has(el.id)) return el;
          if (el.type === 'connector') {
            const { start, end } = getConnectorEndpoints(el, currentMap);
            return {
              ...el,
              x: el.x + dx,
              y: el.y + dy,
              startPoint: { x: start.x + dx, y: start.y + dy },
              endPoint: { x: end.x + dx, y: end.y + dy },
              connectorPoints: el.connectorPoints?.map((point) => ({
                x: point.x + dx,
                y: point.y + dy,
              })),
              startBindingId:
                el.startBindingId && selectedSet.has(el.startBindingId)
                  ? el.startBindingId
                  : null,
              endBindingId:
                el.endBindingId && selectedSet.has(el.endBindingId)
                  ? el.endBindingId
                  : null,
            };
          }
          return { ...el, x: el.x + dx, y: el.y + dy };
        });
        commitElements(next, selectedIds);
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setCodeOpen((v) => !v);
        return;
      }

      if (mod) {
        const k = e.key.toLowerCase();
        if (k === 'g' && e.shiftKey) {
          e.preventDefault();
          handleUngroupSelected();
          return;
        }
        if (k === 'g' && !e.shiftKey) {
          e.preventDefault();
          handleGroupSelected();
          return;
        }
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
          return;
        }
        if (k === 'd') {
          e.preventDefault();
          handleDuplicateSelected();
          return;
        }
        if (k === '0') {
          e.preventDefault();
          handleZoomReset();
          return;
        }
        if (k === '=' || k === '+') {
          e.preventDefault();
          handleZoomBy(1.15);
          return;
        }
        if (k === '-') {
          e.preventDefault();
          handleZoomBy(0.87);
          return;
        }
        if (k === 'a') {
          e.preventDefault();
          setSelectedIds((activeBoardRef.current?.elements ?? []).map((el) => el.id));
          return;
        }
        return;
      }

      if (e.shiftKey && (e.code === 'Digit1' || e.key === '!')) {
        e.preventDefault();
        handleZoomFit();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        setIconsOpen(false);
        setShortcutsOpen(false);
        setBoardsOpen(false);
        setSelectedIds([]);
        setActiveTool('select');
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      if (e.key === 'Tab' && selectedIds.length === 1 && currentBoard) {
        const current = currentBoard.elements.find((el) => el.id === selectedIds[0]);
        if (current && current.type !== 'connector' && current.type !== 'freehand') {
          e.preventDefault();
          const { shape, connector } = createLinkedShapeToRight(
            current,
            makeId('shape'),
            makeId('conn'),
            makeSeed(),
            makeSeed(),
            currentBoard.elements
          );
          commitElements([...currentBoard.elements, shape, connector], [shape.id]);
          return;
        }
      }

      if (e.key === 'Enter' && selectedIds.length === 1 && currentBoard) {
        const current = currentBoard.elements.find((el) => el.id === selectedIds[0]);
        if (current && current.type !== 'freehand' && current.type !== 'image') {
          e.preventDefault();
          setEditingId(current.id);
          return;
        }
      }

      if (!e.altKey && !e.shiftKey) {
        switch (e.key.toLowerCase()) {
          case 'v':
            setActiveTool('select');
            break;
          case 'h':
            setActiveTool('hand');
            break;
          case 'q':
            setActiveTool('lasso');
            break;
          case 'b':
            setActiveTool('stepBadge');
            break;
          case 'e':
            setActiveTool('eraser');
            break;
          case 'c':
            setActiveTool('comment');
            break;
          case 'r':
            setActiveTool('rectangle');
            break;
          case 'o':
            setActiveTool('ellipse');
            break;
          case 'a':
            setActiveTool('connector');
            break;
          case 't':
            setActiveTool('text');
            break;
          case 'p':
            setActiveTool('draw');
            break;
          case 's':
            setActiveTool('icons');
            setIconsOpen(true);
            break;
          case 'l':
            setActiveTool('laser');
            break;
          default:
            break;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitElements,
    editingId,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleGroupSelected,
    handleUngroupSelected,
    handleRedo,
    handleUndo,
    handleZoomBy,
    handleZoomFit,
    handleZoomReset,
    presentOpen,
    selectedIds,
    selectedSet,
  ]);

  // Multi-board operations
  const handleCreateBoard = useCallback(async () => {
    if (isDirtyRef.current) {
      await flushSaveNow();
    }
    const created = createNewBoardRecord(`Tableau ${boards.length + 1}`, false);
    await saveBoard(created);
    const updatedList = await listBoards();
    const hydrated = await loadHydratedBoard(created);
    setBoards(updatedList);
    setActiveBoard(hydrated);
    setHistory({ past: [], future: [] });
    setSelectedIds([]);
    setSaveStatus('saved');
    setPrefs((prev) => ({ ...prev, activeBoardId: hydrated.id }));
  }, [boards.length, flushSaveNow, loadHydratedBoard]);

  const handleSelectBoard = useCallback(
    async (boardId: string) => {
      if (activeBoardRef.current?.id === boardId) return;
      if (isDirtyRef.current) {
        await flushSaveNow();
      }
      const target = await getBoard(boardId);
      if (!target) return;
      const hydrated = await loadHydratedBoard(target);
      setActiveBoard(hydrated);
      setHistory({ past: [], future: [] });
      setSelectedIds([]);
      setSaveStatus('saved');
      setPrefs((prev) => ({ ...prev, activeBoardId: hydrated.id }));
    },
    [flushSaveNow, loadHydratedBoard]
  );

  const handleDuplicateBoard = useCallback(async (boardId: string) => {
    const duplicated = await duplicateBoard(boardId);
    if (!duplicated) return;
    const updatedList = await listBoards();
    setBoards(updatedList);
  }, []);

  const handleRenameBoard = useCallback(
    async (boardId: string, newTitle: string) => {
      if (activeBoardRef.current?.id === boardId) {
        updateActiveBoard((prev) => ({ ...prev, title: newTitle }));
        return;
      }
      const target = await getBoard(boardId);
      if (!target) return;
      await saveBoard({ ...target, title: newTitle });
      setBoards(await listBoards());
    },
    [updateActiveBoard]
  );

  const handleDeleteBoard = useCallback(
    async (boardId: string) => {
      await deleteBoard(boardId);
      let updatedList = await listBoards();
      if (updatedList.length === 0) {
        const fresh = createNewBoardRecord('Nouveau tableau', false);
        await saveBoard(fresh);
        updatedList = [fresh];
      }
      setBoards(updatedList);
      if (activeBoardRef.current?.id === boardId) {
        const nextActive = await loadHydratedBoard(updatedList[0]);
        setActiveBoard(nextActive);
        setHistory({ past: [], future: [] });
        setSelectedIds([]);
        setSaveStatus('saved');
        setPrefs((prev) => ({ ...prev, activeBoardId: nextActive.id }));
      }
    },
    [loadHydratedBoard]
  );

  const handleImportJson = useCallback(
    async (raw: string) => {
      const imported = await validateAndMaterializeImportedJson(raw);
      if (!imported) return;
      const hydrated = await loadHydratedBoard(imported.board);
      const updatedList = await listBoards();
      setBoards(updatedList);
      setActiveBoard(hydrated);
      setHistory({ past: [], future: [] });
      setSelectedIds([]);
      setSaveStatus('saved');
      setPrefs((prev) => ({
        ...prev,
        activeBoardId: hydrated.id,
        ...(imported.theme ? { theme: imported.theme } : {}),
        ...(typeof imported.showGrid === 'boolean' ? { showGrid: imported.showGrid } : {}),
      }));
    },
    [loadHydratedBoard]
  );


  const handleSaveProject = useCallback(async () => {
    try {
      await flushSaveNow();
      const latestBoards = await listBoards();
      const active = activeBoardRef.current;
      const projectBoards = active
        ? latestBoards.some((board) => board.id === active.id)
          ? latestBoards.map((board) => (board.id === active.id ? active : board))
          : [...latestBoards, active]
        : latestBoards;
      await exportProjectAsYekola(projectBoards, active?.id ?? null, {
        theme: prefsRef.current.theme,
        showGrid: prefsRef.current.showGrid,
      });
    } catch (error) {
      setSaveErrorMessage(getStorageErrorMessage(error));
      setSaveStatus('error');
    }
  }, [flushSaveNow]);

  const handleImportProject = useCallback(
    async (raw: string) => {
      let importedBoards: BoardRecord[] = [];
      try {
        const parsed: unknown = JSON.parse(raw);
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          (parsed as { format?: unknown }).format !== 'yekola-project' ||
          (parsed as { formatVersion?: unknown }).formatVersion !== 1 ||
          !Array.isArray((parsed as { boards?: unknown }).boards)
        ) {
          throw new Error('Format de projet Yekola non reconnu.');
        }

        const project = parsed as {
          activeBoardId?: unknown;
          preferences?: { theme?: unknown; showGrid?: unknown };
          boards: unknown[];
        };
        if (project.boards.length === 0 || project.boards.length > 100) {
          throw new Error('Le projet doit contenir entre 1 et 100 tableaux.');
        }

        const theme: ThemeMode = project.preferences?.theme === 'dark' ? 'dark' : 'light';
        const showGrid = project.preferences?.showGrid !== false;
        const documents = project.boards.map((board) => {
          if (!board || typeof board !== 'object') return null;
          const document = { ...(board as Record<string, unknown>), theme, showGrid };
          return validateCanvasDocumentPayload(JSON.stringify(document));
        });
        if (documents.some((document) => document === null)) {
          throw new Error('Un ou plusieurs tableaux du projet sont invalides.');
        }

        for (const board of project.boards) {
          const document = { ...(board as Record<string, unknown>), theme, showGrid };
          const imported = await validateAndMaterializeImportedJson(JSON.stringify(document));
          if (!imported) throw new Error('Impossible de restaurer un tableau du projet.');
          importedBoards.push(imported.board);
        }

        const sourceActiveIndex = project.boards.findIndex(
          (board) =>
            Boolean(board) &&
            typeof board === 'object' &&
            (board as { id?: unknown }).id === project.activeBoardId
        );
        const activeIndex = sourceActiveIndex >= 0 ? sourceActiveIndex : 0;
        const selectedBoard = importedBoards[activeIndex] ?? importedBoards[0];
        if (!selectedBoard) throw new Error('Le projet ne contient aucun tableau restaurable.');
        const hydrated = await loadHydratedBoard(selectedBoard);
        const updatedList = await listBoards();
        setBoards(updatedList);
        setActiveBoard(hydrated);
        setHistory({ past: [], future: [] });
        setSelectedIds([]);
        setSaveStatus('saved');
        setSaveErrorMessage(null);
        setPrefs((prev) => ({
          ...prev,
          activeBoardId: hydrated.id,
          theme,
          showGrid,
        }));
      } catch (error) {
        await Promise.all(importedBoards.map((board) => deleteBoard(board.id).catch(() => {})));
        setSaveStatus('error');
        setSaveErrorMessage(
          error instanceof Error ? error.message : 'Impossible d’ouvrir ce projet Yekola.'
        );
      }
    },
    [loadHydratedBoard]
  );

  const handleStartAreaExport = useCallback(() => {
    setPendingExportArea(null);
    setSelectedIds([]);
    setActiveTool('exportArea');
  }, []);

  const handleExportAreaPng = useCallback(() => {
    const board = activeBoardRef.current;
    if (!pendingExportArea || !board) return;
    const bounds = pendingExportArea;
    const doc: CanvasDocument = {
      id: board.id,
      version: board.version,
      title: board.title,
      theme: prefsRef.current.theme,
      showGrid: prefsRef.current.showGrid,
      viewport: board.viewport,
      elements: board.elements,
      createdAt: board.createdAt,
      updatedAt: board.updatedAt,
    };
    setPendingExportArea(null);
    void exportWithFullRender(() => exportCanvasRegionAsPng(svgRef.current, doc, bounds));
  }, [exportWithFullRender, pendingExportArea]);

  const handleExportAreaJson = useCallback(() => {
    const board = activeBoardRef.current;
    if (!pendingExportArea || !board) return;
    const bounds = pendingExportArea;
    const doc: CanvasDocument = {
      id: board.id,
      version: board.version,
      title: board.title,
      theme: prefsRef.current.theme,
      showGrid: prefsRef.current.showGrid,
      viewport: board.viewport,
      elements: board.elements,
      createdAt: board.createdAt,
      updatedAt: board.updatedAt,
    };
    setPendingExportArea(null);
    void exportCanvasRegionAsJson(board.id, doc, bounds);
  }, [pendingExportArea]);

  const handleViewportChange = useCallback(
    (vp: ViewportState) => {
      updateActiveBoard((prev) => ({ ...prev, viewport: vp }));
    },
    [updateActiveBoard]
  );

  const handleToolResetToSelect = useCallback(() => {
    setActiveTool('select');
  }, []);

  if (!activeBoard) {
    return (
      <main className="relative w-screen h-screen overflow-hidden bg-white dark:bg-[#1C1C1F] flex items-center justify-center">
        <div className="text-sm text-[#1F2937]/60 dark:text-[#D4D4D8]/60 font-medium">
          Chargement du tableau…
        </div>
      </main>
    );
  }

  const currentDoc: CanvasDocument = {
    id: activeBoard.id,
    version: activeBoard.version,
    title: activeBoard.title,
    theme: prefs.theme,
    showGrid: prefs.showGrid,
    viewport: activeBoard.viewport,
    elements: activeBoard.elements,
    createdAt: activeBoard.createdAt,
    updatedAt: activeBoard.updatedAt,
  };

  return (
    <main
      className="relative w-screen h-screen overflow-hidden"
      data-theme={prefs.theme}
      data-board-id={activeBoard.id}
      data-element-count={activeBoard.elements.length}
      data-online={isOnline ? 'true' : 'false'}
      data-offline-cache-ready={offlineCacheReady ? 'true' : 'false'}
    >
      <CanvasBoard
        svgRef={svgRef}
        renderAllElements={renderAllForExport}
        elements={activeBoard.elements}
        selectedIds={selectedIds}
        theme={prefs.theme}
        showGrid={prefs.showGrid}
        viewport={activeBoard.viewport}
        activeTool={activeTool}
        chartKind={chartKind}
        drawSubTool={drawSubTool}
        styleDefaults={styleDefaults}
        editingId={editingId}
        onSelectIds={setSelectedIds}
        onViewportChange={handleViewportChange}
        onElementsCommit={commitElements}
        onElementsLiveUpdate={liveUpdateElements}
        onStartEditing={setEditingId}
        onToolResetToSelect={handleToolResetToSelect}
        onExportAreaSelected={setPendingExportArea}
        onStartAreaExport={handleStartAreaExport}
      />

      {pendingExportArea && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/35 p-4" role="presentation">
          <section className="koboyo-toolbar w-full max-w-sm rounded-xl p-4 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="area-export-title">
            <h2 id="area-export-title" className="text-sm font-semibold text-[#1F2937] dark:text-[#E6E6E6]">Exporter la zone sélectionnée</h2>
            <p className="mt-1 text-xs text-[#1F2937]/65 dark:text-[#D4D4D8]/65">Choisis le format de sortie. Les objets partiellement traversés par le rectangle sont conservés en entier dans le JSON ; le PNG est recadré aux limites exactes.</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPendingExportArea(null)} className="koboyo-btn px-3 py-2 text-xs">Annuler</button>
              <button type="button" onClick={handleExportAreaJson} className="koboyo-btn px-3 py-2 text-xs">Exporter en JSON</button>
              <button type="button" onClick={handleExportAreaPng} className="koboyo-btn px-3 py-2 text-xs font-semibold">Exporter en PNG</button>
            </div>
          </section>
        </div>
      )}

      <FloatingToolbars
        title={activeBoard.title}
        theme={prefs.theme}
        showGrid={prefs.showGrid}
        zoom={activeBoard.viewport.zoom}
        activeTool={activeTool}
        chartKind={selectedElements.length === 1 && selectedElements[0].type === 'chart' ? selectedElements[0].chartKind ?? chartKind : chartKind}
        drawSubTool={drawSubTool}
        connectorStyle={styleDefaults.connectorStyle}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        selectedElements={selectedElements}
        codeOpen={codeOpen}
        saveStatus={saveStatus}
        saveErrorMessage={saveErrorMessage}
        storageUsagePercent={storageUsagePercent}
        isOnline={isOnline}
        offlineCacheReady={offlineCacheReady}
        presentationOpen={presentOpen}
        boardsCount={boards.length}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        updateAvailable={updateAvailable}
        onTitleChange={(title) => updateActiveBoard((prev) => ({ ...prev, title }))}
        onToggleTheme={() =>
          setPrefs((prev) => ({
            ...prev,
            theme: prev.theme === 'light' ? 'dark' : 'light',
          }))
        }
        onToggleGrid={() =>
          setPrefs((prev) => ({ ...prev, showGrid: !prev.showGrid }))
        }
        onNewBoard={() => void handleCreateBoard()}
        onOpenBoards={() => setBoardsOpen(true)}
        onImportJson={(raw) => void handleImportJson(raw)}
        onImportProject={(raw) => void handleImportProject(raw)}
        onSaveProject={() => void handleSaveProject()}
        onStartAreaExport={handleStartAreaExport}
        onExportJson={() => void exportDocumentAsJson(activeBoard.id, currentDoc)}
        onExportSvg={() => void exportWithFullRender(() => exportCanvasAsSvg(svgRef.current, currentDoc))}
        onExportPng={() => void exportWithFullRender(() => exportCanvasAsPng(svgRef.current, currentDoc))}
        onInstallApp={() => void install()}
        onApplyUpdate={applyUpdate}
        onSelectTool={setActiveTool}
        onSelectChartKind={setChartKind}
        onSelectDrawSubTool={setDrawSubTool}
        onSelectConnectorStyle={(style: ConnectorStyle) =>
          setStyleDefaults((prev) => ({ ...prev, connectorStyle: style }))
        }
        onOpenIcons={() => { setActiveTool('icons'); setIconsOpen(true); }}
        onOpenImageLibrary={() => setImageLibraryOpen(true)}
        onImportImageFile={(file) => void handleImportImageFile(file)}
        onCreateEmbed={handleCreateEmbed}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomIn={() => handleZoomBy(1.15)}
        onZoomOut={() => handleZoomBy(0.87)}
        onZoomReset={handleZoomReset}
        onZoomFit={handleZoomFit}
        onToggleCode={() => setCodeOpen((v) => !v)}
        onStartPresentation={() => setPresentOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onUpdateSelectedStyle={handleUpdateSelectedStyle}
        onDuplicateSelected={handleDuplicateSelected}
        onBringToFront={handleBringToFront}
        onSendToBack={handleSendToBack}
        onDeleteSelected={handleDeleteSelected}
      />

      <CodePanel
        open={codeOpen}
        elements={activeBoard.elements}
        onClose={() => setCodeOpen(false)}
        onApplyElements={(diagramElements) => {
          const currentElements = activeBoardRef.current?.elements ?? [];
          const nextElements = mergeDiagramElements(
            currentElements,
            diagramElements,
            diagramElements[0]?.diagramGroupId ?? ''
          );
          commitElements(nextElements, []);
          const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
          const h = typeof window !== 'undefined' ? window.innerHeight : 900;
          updateActiveBoard((prev) => ({
            ...prev,
            viewport: computeFitViewport(diagramElements, w, h),
          }));
        }}
      />

      <BoardsModal
        open={boardsOpen}
        boards={boards}
        activeBoardId={activeBoard.id}
        onClose={() => setBoardsOpen(false)}
        onSelectBoard={(id) => void handleSelectBoard(id)}
        onCreateBoard={() => void handleCreateBoard()}
        onDuplicateBoard={(id) => void handleDuplicateBoard(id)}
        onRenameBoard={(id, t) => void handleRenameBoard(id, t)}
        onDeleteBoard={(id) => void handleDeleteBoard(id)}
      />

      <IconsModal
        open={iconsOpen}
        onClose={() => { setIconsOpen(false); setActiveTool((current) => current === 'icons' ? 'select' : current); }}
        onPickIcon={handlePickIcon}
        onPickEmoji={handlePickEmoji}
      />

      <ImageLibraryModal
        open={imageLibraryOpen}
        images={activeBoard.elements.filter((element) => element.type === 'image')}
        onClose={() => setImageLibraryOpen(false)}
        onPick={handlePickImageFromLibrary}
        onRename={handleRenameImage}
        onReplace={(imageId, file) => void handleReplaceImage(imageId, file)}
        onDelete={handleDeleteImageFromLibrary}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {presentOpen && (
        <PresentationMode
          open={presentOpen}
          title={activeBoard.title}
          elements={activeBoard.elements}
          theme={prefs.theme}
          onClose={() => setPresentOpen(false)}
        />
      )}
    </main>
  );
}
