'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyResize,
  findSnapAnchor,
  getConnectorEndpoints,
  getConnectorMidpoint,
  getConnectorPolyline,
  getElementBounds,
  getGroupBounds,
  isBoundsIntersectingPolygon,
  isPolylineIntersectingPolygon,
  isPointInElement,
  ResizeHandle,
  resolveStrokeColor,
  screenToWorld,
  zoomAtPoint,
} from '@/lib/geometry';
import { buildCanvasSpatialIndex, queryCanvasSpatialIndex } from '@/lib/spatialIndex';
import { computeAlignmentGuides } from '@/lib/alignmentGuides';
import type { AlignmentGuide } from '@/lib/alignmentGuides';
import { getSafeEmbedUrl, getSafeExternalUrl } from '@/lib/richText';
import {
  CanvasElement,
  ChartKind,
  DrawSubTool,
  Point,
  StyleDefaults,
  THEME_TOKENS,
  ThemeMode,
  ToolType,
  ViewportState,
} from '@/lib/types';
import { BackgroundGridLayer } from './canvas/BackgroundGridLayer';
import { AlignmentGuidesLayer } from './canvas/AlignmentGuidesLayer';
import { ConnectorsLayer } from './canvas/ConnectorsLayer';
import { ElementsLayer } from './canvas/ElementsLayer';
import { SelectionOverlayLayer } from './canvas/SelectionOverlayLayer';
import { LaserPoint, TransientToolsLayer } from './canvas/TransientToolsLayer';
import { StructuredDataEditor } from './canvas/StructuredDataEditor';

interface CanvasBoardProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  elements: CanvasElement[];
  selectedIds: string[];
  theme: ThemeMode;
  showGrid: boolean;
  viewport: ViewportState;
  activeTool: ToolType;
  chartKind: ChartKind;
  drawSubTool: DrawSubTool;
  styleDefaults: StyleDefaults;
  editingId: string | null;
  renderAllElements?: boolean;
  onSelectIds: (ids: string[]) => void;
  onViewportChange: (vp: ViewportState) => void;
  onElementsCommit: (nextElements: CanvasElement[], nextSelectedIds?: string[], historySnapshot?: CanvasElement[]) => void;
  onElementsLiveUpdate: (nextElements: CanvasElement[]) => void;
  onStartEditing: (id: string | null) => void;
  onToolResetToSelect: () => void;
  onExportAreaSelected: (bounds: { x: number; y: number; width: number; height: number }) => void;
  onStartAreaExport: () => void;
}

type InteractionState =
  | { mode: 'idle' }
  | { mode: 'pan'; startScreen: Point; initialPan: Point; button?: number; hasMoved?: boolean }
  | {
      mode: 'marquee';
      startWorld: Point;
      currentWorld: Point;
      additive: boolean;
      baseSelectedIds: string[];
    }
  | { mode: 'exportArea'; startWorld: Point; currentWorld: Point }
  | {
      mode: 'erase';
      baseElements: CanvasElement[];
      erasedIds: Set<string>;
    }
  | {
      mode: 'lasso';
      points: Point[];
      baseSelectedIds: string[];
    }
  | {
      mode: 'drag';
      startWorld: Point;
      initialElements: CanvasElement[];
      draggedIds: Set<string>;
      hasMoved: boolean;
    }
  | {
      mode: 'resize';
      elementId: string;
      handle: ResizeHandle;
      startWorld: Point;
      initialBounds: { x: number; y: number; width: number; height: number };
      initialElements: CanvasElement[];
      hasMoved: boolean;
    }
  | {
      mode: 'rotate';
      elementId: string;
      center: Point;
      startAngleOffset: number;
      initialElements: CanvasElement[];
      hasMoved: boolean;
    }
  | {
      mode: 'createShape';
      elementId: string;
      startWorld: Point;
      baseElements: CanvasElement[];
    }
  | {
      mode: 'createConnector';
      elementId: string;
      startWorld: Point;
      startBindingId: string | null;
      baseElements: CanvasElement[];
    }
  | {
      mode: 'dragConnectorHandle';
      elementId: string;
      endpoint: 'start' | 'end';
      initialElements: CanvasElement[];
      hasMoved: boolean;
    }
  | {
      mode: 'dragConnectorWaypoint';
      elementId: string;
      waypointIndex: number;
      initialElements: CanvasElement[];
      hasMoved: boolean;
    }
  | {
      mode: 'drawFreehand';
      elementId: string;
      origin: Point;
      points: Point[];
      baseElements: CanvasElement[];
    }
  | { mode: 'laser' };

function createSeed(): number {
  return Math.floor(Math.random() * 900000) + 1000;
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function InlineTextEditor({
  initialText,
  editingRect,
  fontFamily,
  fontSize,
  color,
  backgroundColor,
  textAlign,
  textPadding,
  lineHeight,
  letterSpacing,
  bold,
  italic,
  underline,
  strikethrough,
  tabInsertsCell,
  onCommit,
  onCancel,
}: {
  initialText: string;
  editingRect: { left: number; top: number; width: number; height: number; angle: number };
  fontFamily: string;
  fontSize: number;
  color: string;
  backgroundColor: string;
  textAlign: 'left' | 'center' | 'right';
  textPadding: number;
  lineHeight: number;
  letterSpacing: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  tabInsertsCell: boolean;
  onCommit: (nextText: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const finishedRef = useRef(false);

  const handleCommit = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCommit(text);
  };

  const handleCancel = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCancel();
  };

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  const insertTextAtSelection = (value: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextText = `${text.slice(0, start)}${value}${text.slice(end)}`;
    setText(nextText);
    const nextCursor = start + value.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const wrapSelection = (prefix: string, suffix = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = text.slice(start, end);
    const nextText = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
    setText(nextText);
    const nextStart = start + prefix.length;
    const nextEnd = nextStart + selected.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextStart, nextEnd);
    });
  };

  return (
    <textarea
      ref={textareaRef}
      aria-label="Éditer le texte de l'élément"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={handleCommit}
      onKeyDown={(e) => {
        if (e.key === 'Tab' && tabInsertsCell) {
          e.preventDefault();
          insertTextAtSelection('\t');
          return;
        }
        if ((e.metaKey || e.ctrlKey) && !e.altKey) {
          const key = e.key.toLowerCase();
          if (key === 'b') {
            e.preventDefault();
            wrapSelection('**');
            return;
          }
          if (key === 'i') {
            e.preventDefault();
            wrapSelection('*');
            return;
          }
          if (key === 'u') {
            e.preventDefault();
            wrapSelection('__');
            return;
          }
          if (key === 'x' && e.shiftKey) {
            e.preventDefault();
            wrapSelection('~~');
            return;
          }
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          handleCancel();
        } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          handleCommit();
        }
      }}
      className="absolute z-30 bg-transparent outline-none resize-none flex items-center justify-center p-2 rounded-md border border-[#4DA1FF]"
      style={{
        left: `${editingRect.left}px`,
        top: `${editingRect.top}px`,
        width: `${Math.max(90, editingRect.width)}px`,
        height: `${Math.max(40, editingRect.height)}px`,
        transform: `rotate(${(editingRect.angle * 180) / Math.PI}deg)`,
        fontFamily,
        fontSize: `${fontSize}px`,
        fontWeight: bold ? 'bold' : undefined,
        fontStyle: italic ? 'italic' : undefined,
        textDecoration: [underline ? 'underline' : null, strikethrough ? 'line-through' : null]
          .filter(Boolean)
          .join(' ') || undefined,
        textAlign,
        lineHeight,
        letterSpacing: `${letterSpacing}px`,
        padding: `${textPadding}px`,
        color,
        backgroundColor,
      }}
    />
  );
}

export default function CanvasBoard({
  svgRef,
  elements,
  selectedIds,
  theme,
  showGrid,
  viewport,
  activeTool,
  chartKind,
  drawSubTool,
  styleDefaults,
  editingId,
  renderAllElements = false,
  onSelectIds,
  onViewportChange,
  onElementsCommit,
  onElementsLiveUpdate,
  onStartEditing,
  onToolResetToSelect,
  onExportAreaSelected,
  onStartAreaExport,
}: CanvasBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [snapTargetId, setSnapTargetId] = useState<string | null>(null);
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null);
  const [activeEmbedId, setActiveEmbedId] = useState<string | null>(null);
  const [structuredDataId, setStructuredDataId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    world: Point;
    elementId: string | null;
  } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Point[]>([]);
  const [marqueeBox, setMarqueeBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [laserState, setLaserState] = useState<{ trail: LaserPoint[]; now: number }>({
    trail: [],
    now: 0,
  });
  const interactionRef = useRef<InteractionState>({ mode: 'idle' });
  const suppressContextMenuRef = useRef(false);
  const elementsRef = useRef(elements);
  const viewportRef = useRef(viewport);
  const moveRafRef = useRef<number | null>(null);
  const pendingScreenPtRef = useRef<Point | null>(null);
  const wheelRafRef = useRef<number | null>(null);
  const pendingViewportRef = useRef<ViewportState | null>(null);
  const onViewportChangeRef = useRef(onViewportChange);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      setCanvasSize({ width: container.clientWidth, height: container.clientHeight });
    };
    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
  }, [onViewportChange]);

  const tokens = THEME_TOKENS[theme];
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const elementsMap = useMemo(
    () => new Map(elements.map((el) => [el.id, el])),
    [elements]
  );

  // Cheap bounds checks avoid running precise shape/connector hit-tests for
  // elements that cannot possibly contain the pointer.
  const elementBoundsMap = useMemo(() => {
    const boundsById = new Map<string, { x: number; y: number; width: number; height: number }>();
    for (const element of elements) {
      if (element.type === 'connector') {
        const { start, end } = getConnectorEndpoints(element, elementsMap);
        const routePoints = [start, ...(element.connectorPoints ?? []), end];
        const padding = Math.max(
          element.connectorStyle === 'curved' ? 48 : 10,
          element.strokeWidth * 3
        );
        const minX = Math.min(...routePoints.map((point) => point.x));
        const minY = Math.min(...routePoints.map((point) => point.y));
        const maxX = Math.max(...routePoints.map((point) => point.x));
        const maxY = Math.max(...routePoints.map((point) => point.y));
        boundsById.set(element.id, {
          x: minX - padding,
          y: minY - padding,
          width: maxX - minX + padding * 2,
          height: maxY - minY + padding * 2,
        });
      } else {
        boundsById.set(element.id, getGroupBounds([element]) ?? getElementBounds(element));
      }
    }
    return boundsById;
  }, [elements, elementsMap]);

  const spatialIndex = useMemo(
    () => buildCanvasSpatialIndex(elements, elementBoundsMap),
    [elements, elementBoundsMap]
  );

  const findSnapAnchorNear = useCallback(
    (point: Point, candidates: CanvasElement[], excludeIds?: Set<string>) => {
      const tolerance = 26;
      const nearbyIds = new Set(
        queryCanvasSpatialIndex(spatialIndex, {
          x: point.x - tolerance,
          y: point.y - tolerance,
          width: tolerance * 2,
          height: tolerance * 2,
        }).map((element) => element.id)
      );
      return findSnapAnchor(
        point,
        candidates.filter((element) => nearbyIds.has(element.id)),
        excludeIds
      );
    },
    [spatialIndex]
  );

  // Render only elements near the visible viewport. Keep the full element map
  // for connector bindings and history. The spatial index stays stable while
  // the viewport pans or zooms, avoiding a full scan on every animation frame.
  const visibleElements = useMemo(() => {
    if (renderAllElements) return elements;
    if (canvasSize.width <= 0 || canvasSize.height <= 0) return elements;
    const overscan = 240 / Math.max(0.15, viewport.zoom);
    const visibleBounds = {
      x: -viewport.panX / viewport.zoom - overscan,
      y: -viewport.panY / viewport.zoom - overscan,
      width: canvasSize.width / viewport.zoom + overscan * 2,
      height: canvasSize.height / viewport.zoom + overscan * 2,
    };

    const candidates = queryCanvasSpatialIndex(spatialIndex, visibleBounds);
    const candidateMap = new Map(candidates.map((element) => [element.id, element] as const));
    for (const id of selectedSet) {
      const selectedElement = elementsMap.get(id);
      if (selectedElement) candidateMap.set(id, selectedElement);
    }

    // Keep connectors attached to selected elements visible while those
    // elements move, resize, or rotate. Selection is React state, so this
    // remains safe during render (unlike reading interactionRef.current).
    for (const id of selectedSet) {
      for (const connectorId of spatialIndex.boundConnectorIdsByElementId.get(id) ?? []) {
        const connector = elementsMap.get(connectorId);
        if (connector) candidateMap.set(connectorId, connector);
      }
    }

    if (editingId) {
      const editingElement = elementsMap.get(editingId);
      if (editingElement) candidateMap.set(editingId, editingElement);
    }
    return Array.from(candidateMap.values()).sort(
      (a, b) => (spatialIndex.orderById.get(a.id) ?? 0) - (spatialIndex.orderById.get(b.id) ?? 0)
    );
  }, [canvasSize, editingId, elements, elementsMap, renderAllElements, selectedSet, spatialIndex, viewport]);

  // Track Spacebar for Space + Drag panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingId) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          setSpacePressed(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editingId]);

  // Fade laser trail only when trail points are present
  useEffect(() => {
    if (laserState.trail.length === 0) return;
    let rafId = 0;
    const tick = () => {
      const now = performance.now();
      setLaserState((prev) => ({
        trail: prev.trail.filter((pt) => now - pt.t < 850),
        now,
      }));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [laserState.trail.length]);

  const getLocalScreenPoint = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const commitInlineText = useCallback(
    (nextText: string) => {
      if (!editingId) return;
      const target = elementsRef.current.find((e) => e.id === editingId);
      if (target && target.text !== nextText) {
        const next = elementsRef.current.map((e) =>
          e.id === editingId ? { ...e, text: nextText } : e
        );
        onElementsCommit(next, [editingId]);
      }
      onStartEditing(null);
    },
    [editingId, onElementsCommit, onStartEditing]
  );

  const commitStructuredData = useCallback(
    (nextText: string, options?: Partial<CanvasElement>) => {
      if (!structuredDataId) return;
      const target = elementsRef.current.find((element) => element.id === structuredDataId);
      if (target && (target.text !== nextText || (options && Object.entries(options).some(([key, value]) => target[key as keyof CanvasElement] !== value)))) {
        const next = elementsRef.current.map((element) =>
          element.id === structuredDataId ? { ...element, text: nextText, ...options } : element
        );
        onElementsCommit(next, [structuredDataId]);
      }
      setStructuredDataId(null);
    },
    [onElementsCommit, structuredDataId]
  );

  // Native non-passive wheel listener for smooth cursor-anchored zoom without passive-listener errors
  useEffect(() => {
    if (!activeEmbedId) return;
    const closeEmbed = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveEmbedId(null);
    };
    window.addEventListener('keydown', closeEmbed);
    return () => window.removeEventListener('keydown', closeEmbed);
  }, [activeEmbedId]);

  useEffect(() => {
    const cancelActiveGesture = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const current = interactionRef.current;
      if (current.mode === 'lasso') {
        interactionRef.current = { mode: 'idle' };
        setLassoPoints([]);
      } else if (current.mode === 'erase') {
        elementsRef.current = current.baseElements;
        onElementsLiveUpdate(current.baseElements);
        interactionRef.current = { mode: 'idle' };
      }
    };
    window.addEventListener('keydown', cancelActiveGesture);
    return () => window.removeEventListener('keydown', cancelActiveGesture);
  }, [onElementsLiveUpdate]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const screenPt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const zoomFactor = e.deltaY < 0 ? 1.09 : 0.91;
      const baseVp = pendingViewportRef.current ?? viewportRef.current;
      const nextVp = zoomAtPoint(baseVp, screenPt, baseVp.zoom * zoomFactor);
      viewportRef.current = nextVp;
      pendingViewportRef.current = nextVp;

      if (wheelRafRef.current === null) {
        wheelRafRef.current = requestAnimationFrame(() => {
          wheelRafRef.current = null;
          const committed = pendingViewportRef.current;
          pendingViewportRef.current = null;
          if (committed) {
            onViewportChangeRef.current(committed);
          }
        });
      }
    };

    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onNativeWheel);
      if (wheelRafRef.current !== null) {
        cancelAnimationFrame(wheelRafRef.current);
        wheelRafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (moveRafRef.current !== null) {
        cancelAnimationFrame(moveRafRef.current);
        moveRafRef.current = null;
      }
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      // Let the textarea receive its native blur before processing the canvas
      // pointer event. Unmounting the editor here would discard its draft text.
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewport);
      if (e.button === 2) {
        suppressContextMenuRef.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        interactionRef.current = {
          mode: 'pan',
          startScreen: screenPt,
          initialPan: { x: viewport.panX, y: viewport.panY },
          button: 2,
          hasMoved: false,
        };
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);

      // Pan via middle click, Space+Drag, or Hand tool
      if (e.button === 1 || spacePressed || activeTool === 'hand') {
        interactionRef.current = {
          mode: 'pan',
          startScreen: screenPt,
          initialPan: { x: viewport.panX, y: viewport.panY },
        };
        return;
      }

      if (e.button !== 0) return;

      if (activeTool === 'exportArea') {
        interactionRef.current = { mode: 'exportArea', startWorld: worldPt, currentWorld: worldPt };
        setMarqueeBox({ x: worldPt.x, y: worldPt.y, width: 0, height: 0 });
        onSelectIds([]);
        return;
      }

      if (activeTool === 'eraser') {
        const baseElements = [...elementsRef.current];
        const baseMap = new Map(baseElements.map((element) => [element.id, element]));
        const tolerance = 10 / viewport.zoom;
        const candidates = queryCanvasSpatialIndex(spatialIndex, {
          x: worldPt.x - tolerance,
          y: worldPt.y - tolerance,
          width: tolerance * 2,
          height: tolerance * 2,
        });
        let hit: CanvasElement | null = null;
        for (let i = candidates.length - 1; i >= 0; i--) {
          if (isPointInElement(worldPt, candidates[i], baseMap, tolerance)) {
            hit = candidates[i];
            break;
          }
        }
        const erasedIds = new Set<string>();
        if (hit) erasedIds.add(hit.id);
        const next = baseElements
          .filter((element) => !erasedIds.has(element.id))
          .map((element) =>
            element.type === 'connector'
              ? {
                  ...element,
                  startBindingId: element.startBindingId && erasedIds.has(element.startBindingId) ? null : element.startBindingId,
                  endBindingId: element.endBindingId && erasedIds.has(element.endBindingId) ? null : element.endBindingId,
                }
              : element
          );
        elementsRef.current = next;
        if (hit) onElementsLiveUpdate(next);
        interactionRef.current = { mode: 'erase', baseElements, erasedIds };
        return;
      }

      if (activeTool === 'lasso') {
        const baseSelectedIds = e.shiftKey ? selectedIds : [];
        if (!e.shiftKey) onSelectIds([]);
        interactionRef.current = {
          mode: 'lasso',
          points: [worldPt],
          baseSelectedIds,
        };
        setLassoPoints([worldPt]);
        return;
      }

      // Check selection handles first via data attributes
      const targetEl = e.target as SVGElement | null;
      const handleTargetId = targetEl?.getAttribute('data-target-id');
      if (handleTargetId) {
        const targetObj = elementsMap.get(handleTargetId);
        if (targetObj) {
          const resizeId = targetEl?.getAttribute('data-resize-handle') as ResizeHandle | null;
          const isRotate = targetEl?.getAttribute('data-rotate-handle') === 'true';
          const connEndpoint = targetEl?.getAttribute('data-connector-endpoint') as
            | 'start'
            | 'end'
            | null;

          if (resizeId) {
            interactionRef.current = {
              mode: 'resize',
              elementId: targetObj.id,
              handle: resizeId,
              startWorld: worldPt,
              initialBounds: {
                x: targetObj.x,
                y: targetObj.y,
                width: targetObj.width,
                height: targetObj.height,
              },
              initialElements: [...elementsRef.current],
              hasMoved: false,
            };
            return;
          }

          if (isRotate) {
            const center = {
              x: targetObj.x + targetObj.width / 2,
              y: targetObj.y + targetObj.height / 2,
            };
            const pointerAngle = Math.atan2(worldPt.y - center.y, worldPt.x - center.x);
            interactionRef.current = {
              mode: 'rotate',
              elementId: targetObj.id,
              center,
              startAngleOffset: pointerAngle - (targetObj.angle || 0),
              initialElements: [...elementsRef.current],
              hasMoved: false,
            };
            return;
          }

          const waypointIndexAttr = targetEl?.getAttribute('data-connector-waypoint-index');
          if (waypointIndexAttr !== null && targetObj.type === 'connector') {
            const waypointIndex = Number(waypointIndexAttr);
            if (Number.isInteger(waypointIndex) && waypointIndex >= 0) {
              interactionRef.current = {
                mode: 'dragConnectorWaypoint',
                elementId: targetObj.id,
                waypointIndex,
                initialElements: [...elementsRef.current],
                hasMoved: false,
              };
              return;
            }
          }

          if (connEndpoint) {
            const resolved = getConnectorEndpoints(targetObj, elementsMap);
            const syncedInitial = elementsRef.current.map((item) =>
              item.id === targetObj.id
                ? { ...item, startPoint: resolved.start, endPoint: resolved.end }
                : item
            );
            interactionRef.current = {
              mode: 'dragConnectorHandle',
              elementId: targetObj.id,
              endpoint: connEndpoint,
              initialElements: syncedInitial,
              hasMoved: false,
            };
            return;
          }
        }
      }

      if (activeTool === 'laser') {
        interactionRef.current = { mode: 'laser' };
        const now = performance.now();
        setLaserState({ trail: [{ x: worldPt.x, y: worldPt.y, t: now }], now });
        return;
      }

      if (activeTool === 'draw') {
        const id = createId('draw');
        const isHL = drawSubTool === 'highlighter';
        const newEl: CanvasElement = {
          id,
          type: 'freehand',
          x: worldPt.x,
          y: worldPt.y,
          width: 1,
          height: 1,
          angle: 0,
          seed: createSeed(),
          strokeColor: isHL ? '#FFD43B' : styleDefaults.strokeColor,
          fillColor: isHL ? '#FFD43B' : 'none',
          fillStyle: 'outline',
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: 'solid',
          fontFamily: styleDefaults.fontFamily,
          fontSize: styleDefaults.fontSize,
          text: '',
          points: [{ x: 0, y: 0 }],
          isHighlighter: isHL,
          opacity: isHL ? 0.42 : 1,
        };
        const baseElements = [...elementsRef.current];
        onElementsLiveUpdate([...baseElements, newEl]);
        interactionRef.current = {
          mode: 'drawFreehand',
          elementId: id,
          origin: worldPt,
          points: [{ x: 0, y: 0 }],
          baseElements,
        };
        return;
      }

      if (activeTool === 'text') {
        const id = createId('text');
        const newText: CanvasElement = {
          id,
          type: 'text',
          x: worldPt.x - 90,
          y: worldPt.y - 24,
          width: 180,
          height: 48,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: 'none',
          fillStyle: 'outline',
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: 'solid',
          fontFamily: styleDefaults.fontFamily,
          fontSize: styleDefaults.fontSize + 2,
          text: 'Texte',
        };
        onElementsCommit([...elementsRef.current, newText], [id]);
        onToolResetToSelect();
        onStartEditing(id);
        return;
      }

      if (activeTool === 'comment') {
        const id = createId('comment');
        const comment: CanvasElement = {
          id,
          type: 'comment',
          x: worldPt.x,
          y: worldPt.y,
          width: 260,
          height: 140,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: '#FFFBEB',
          fillStyle: 'solid',
          strokeWidth: 1.5,
          strokeStyle: 'solid',
          fontFamily: styleDefaults.fontFamily,
          fontSize: 14,
          text: 'Nouveau commentaire',
          commentResolved: false,
        };
        onElementsCommit([...elementsRef.current, comment], [id]);
        onToolResetToSelect();
        onStartEditing(id);
        return;
      }

      if (activeTool === 'connector') {
        const id = createId('conn');
        const snapStart = findSnapAnchorNear(worldPt, elementsRef.current);
        const newConn: CanvasElement = {
          id,
          type: 'connector',
          x: worldPt.x,
          y: worldPt.y,
          width: 1,
          height: 1,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: 'none',
          fillStyle: 'outline',
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: styleDefaults.strokeStyle,
          fontFamily: styleDefaults.fontFamily,
          fontSize: 14,
          text: '',
          startPoint: snapStart?.point ?? worldPt,
          endPoint: worldPt,
          startBindingId: snapStart?.element.id ?? null,
          endBindingId: null,
          startAnchorId: snapStart?.anchorId ?? null,
          endAnchorId: null,
          connectorStyle: styleDefaults.connectorStyle,
        };
        const baseElements = [...elementsRef.current];
        onElementsLiveUpdate([...baseElements, newConn]);
        interactionRef.current = {
          mode: 'createConnector',
          elementId: id,
          startWorld: worldPt,
          startBindingId: snapStart?.element.id ?? null,
          baseElements,
        };
        return;
      }

      if (activeTool === 'table') {
        const id = createId('table');
        const table: CanvasElement = {
          id,
          type: 'table',
          x: worldPt.x,
          y: worldPt.y,
          width: 4,
          height: 4,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: styleDefaults.fillColor,
          fillStyle: styleDefaults.fillStyle,
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: styleDefaults.strokeStyle,
          fontFamily: styleDefaults.fontFamily,
          fontSize: 14,
          text: 'En-tête 1\tEn-tête 2\tEn-tête 3\nValeur 1\tValeur 2\tValeur 3\nValeur 4\tValeur 5\tValeur 6',
        };
        const baseElements = [...elementsRef.current];
        const nextElements = [...baseElements, table];
        elementsRef.current = nextElements;
        onElementsLiveUpdate(nextElements);
        interactionRef.current = { mode: 'createShape', elementId: id, startWorld: worldPt, baseElements };
        return;
      }

      if (activeTool === 'chart') {
        const id = createId('chart');
        const chart: CanvasElement = {
          id,
          type: 'chart',
          x: worldPt.x,
          y: worldPt.y,
          width: 4,
          height: 4,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: styleDefaults.fillColor,
          fillStyle: styleDefaults.fillStyle,
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: styleDefaults.strokeStyle,
          fontFamily: styleDefaults.fontFamily,
          fontSize: 14,
          text: chartKind === 'scatter' || chartKind === 'quadrant'
            ? '2\t8\n5\t4\n8\t9\n10\t3'
            : 'Produit A\t12\nProduit B\t18\nProduit C\t9\nProduit D\t24',
          chartKind,
        };
        const baseElements = [...elementsRef.current];
        const nextElements = [...baseElements, chart];
        elementsRef.current = nextElements;
        onElementsLiveUpdate(nextElements);
        interactionRef.current = { mode: 'createShape', elementId: id, startWorld: worldPt, baseElements };
        return;
      }

      if (activeTool !== 'select' && activeTool !== 'image' && activeTool !== 'icons') {
        // Shape creation
        const id = createId('shape');
        const shapeType = activeTool;
        const defaultFill = shapeType === 'sticky' ? '#FFD43B' : styleDefaults.fillColor;
        const newShape: CanvasElement = {
          id,
          type: shapeType,
          x: worldPt.x,
          y: worldPt.y,
          width: 4,
          height: 4,
          angle: 0,
          seed: createSeed(),
          strokeColor: styleDefaults.strokeColor,
          fillColor: defaultFill,
          fillStyle: styleDefaults.fillStyle,
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: styleDefaults.strokeStyle,
          fontFamily: shapeType === 'sticky' ? 'Caveat' : styleDefaults.fontFamily,
          fontSize: shapeType === 'sticky' ? 22 : shapeType === 'stepBadge' ? 20 : styleDefaults.fontSize,
          text: shapeType === 'stepBadge'
            ? String(elementsRef.current.filter((element) => element.type === 'stepBadge').length + 1)
            : '',
        };
        const baseElements = [...elementsRef.current];
        onElementsLiveUpdate([...baseElements, newShape]);
        interactionRef.current = {
          mode: 'createShape',
          elementId: id,
          startWorld: worldPt,
          baseElements,
        };
        return;
      }

      // Query nearby spatial cells, then run precise hit-testing topmost-first.
      let hit: CanvasElement | null = null;
      const hitTolerance = 8 / viewport.zoom;
      const hitCandidates = queryCanvasSpatialIndex(spatialIndex, {
        x: worldPt.x - hitTolerance,
        y: worldPt.y - hitTolerance,
        width: hitTolerance * 2,
        height: hitTolerance * 2,
      });
      for (let i = hitCandidates.length - 1; i >= 0; i--) {
        const candidate = hitCandidates[i];
        if (isPointInElement(worldPt, candidate, elementsMap, hitTolerance)) {
          hit = candidate;
          break;
        }
      }

      if (hit) {
        let nextSelected: string[];
        if (e.shiftKey) {
          nextSelected = selectedSet.has(hit.id)
            ? selectedIds.filter((id) => id !== hit!.id)
            : [...selectedIds, hit.id];
        } else if (selectedSet.has(hit.id)) {
          nextSelected = selectedIds;
        } else if (hit.groupId) {
          nextSelected = elementsRef.current
            .filter((element) => element.groupId === hit.groupId)
            .map((element) => element.id);
        } else {
          nextSelected = [hit.id];
        }

        // Alt + Drag duplicates selected elements immediately
        if (e.altKey) {
          const idMap = new Map(
            nextSelected
              .filter((id) => elementsMap.has(id))
              .map((id) => [id, createId('dup')] as const)
          );
          const clones: CanvasElement[] = nextSelected.flatMap((selId) => {
            const orig = elementsMap.get(selId);
            const cloneId = idMap.get(selId);
            if (!orig || !cloneId) return [];
            return [{
              ...orig,
              id: cloneId,
              seed: createSeed(),
              startBindingId: orig.startBindingId
                ? idMap.get(orig.startBindingId) ?? null
                : null,
              endBindingId: orig.endBindingId
                ? idMap.get(orig.endBindingId) ?? null
                : null,
            }];
          });
          const combined = [...elementsRef.current, ...clones];
          const cloneIds = clones.map((c) => c.id);
          onSelectIds(cloneIds);
          onElementsLiveUpdate(combined);
          interactionRef.current = {
            mode: 'drag',
            startWorld: worldPt,
            initialElements: combined,
            draggedIds: new Set(cloneIds),
            hasMoved: true,
          };
          return;
        }

        onSelectIds(nextSelected);
        const dragSet = new Set(nextSelected);
        const syncedInitial = elementsRef.current.map((el) => {
          if (el.type !== 'connector' || !dragSet.has(el.id)) return el;
          const resolved = getConnectorEndpoints(el, elementsMap);
          return { ...el, startPoint: resolved.start, endPoint: resolved.end };
        });
        interactionRef.current = {
          mode: 'drag',
          startWorld: worldPt,
          initialElements: syncedInitial,
          draggedIds: dragSet,
          hasMoved: false,
        };
      } else {
        const baseIds = e.shiftKey ? selectedIds : [];
        if (!e.shiftKey) onSelectIds([]);
        interactionRef.current = {
          mode: 'marquee',
          startWorld: worldPt,
          currentWorld: worldPt,
          additive: e.shiftKey,
          baseSelectedIds: baseIds,
        };
      }
    },
    [
      activeTool,
      drawSubTool,
      elementsMap,
      findSnapAnchorNear,
      getLocalScreenPoint,
      onElementsCommit,
      onElementsLiveUpdate,
      onSelectIds,
      onStartEditing,
      onToolResetToSelect,
      selectedIds,
      selectedSet,
      spacePressed,
      spatialIndex,
      styleDefaults,
      chartKind,
      viewport,
    ]
  );

  const applyPointerMove = useCallback(
    (screenPt: Point) => {
      const state = interactionRef.current;
      if (state.mode === 'idle') return;

      const currentVp = viewportRef.current;
      const worldPt = screenToWorld(screenPt, currentVp);

      if (state.mode === 'pan') {
        const dx = screenPt.x - state.startScreen.x;
        const dy = screenPt.y - state.startScreen.y;
        if (Math.hypot(dx, dy) > 4) {
          state.hasMoved = true;
          if (state.button === 2) suppressContextMenuRef.current = true;
        }
        const nextVp: ViewportState = {
          ...currentVp,
          panX: state.initialPan.x + dx,
          panY: state.initialPan.y + dy,
        };
        viewportRef.current = nextVp;
        onViewportChangeRef.current(nextVp);
        return;
      }

      if (state.mode === 'laser') {
        const now = performance.now();
        setLaserState((prev) => ({
          trail: [...prev.trail.slice(-45), { x: worldPt.x, y: worldPt.y, t: now }],
          now,
        }));
        return;
      }

      if (state.mode === 'exportArea') {
        state.currentWorld = worldPt;
        setMarqueeBox({
          x: Math.min(state.startWorld.x, worldPt.x),
          y: Math.min(state.startWorld.y, worldPt.y),
          width: Math.abs(worldPt.x - state.startWorld.x),
          height: Math.abs(worldPt.y - state.startWorld.y),
        });
        return;
      }

      if (state.mode === 'marquee') {
        state.currentWorld = worldPt;
        const box = {
          x: Math.min(state.startWorld.x, worldPt.x),
          y: Math.min(state.startWorld.y, worldPt.y),
          width: Math.abs(worldPt.x - state.startWorld.x),
          height: Math.abs(worldPt.y - state.startWorld.y),
        };
        setMarqueeBox(box);
        const hitIds = queryCanvasSpatialIndex(spatialIndex, box).map((el) => el.id);
        const merged = Array.from(new Set([...state.baseSelectedIds, ...hitIds]));
        onSelectIds(merged);
        return;
      }

      if (state.mode === 'erase') {
        const tolerance = 10 / currentVp.zoom;
        const candidates = queryCanvasSpatialIndex(spatialIndex, {
          x: worldPt.x - tolerance,
          y: worldPt.y - tolerance,
          width: tolerance * 2,
          height: tolerance * 2,
        }).filter((element) => !state.erasedIds.has(element.id));
        const currentMap = new Map(elementsRef.current.map((element) => [element.id, element]));
        let hit: CanvasElement | null = null;
        for (let i = candidates.length - 1; i >= 0; i--) {
          if (isPointInElement(worldPt, candidates[i], currentMap, tolerance)) {
            hit = candidates[i];
            break;
          }
        }
        if (hit) {
          state.erasedIds.add(hit.id);
          const next = state.baseElements
            .filter((element) => !state.erasedIds.has(element.id))
            .map((element) =>
              element.type === 'connector'
                ? {
                    ...element,
                    startBindingId: element.startBindingId && state.erasedIds.has(element.startBindingId) ? null : element.startBindingId,
                    endBindingId: element.endBindingId && state.erasedIds.has(element.endBindingId) ? null : element.endBindingId,
                  }
                : element
            );
          elementsRef.current = next;
          onElementsLiveUpdate(next);
        }
        return;
      }

      if (state.mode === 'lasso') {
        const last = state.points[state.points.length - 1];
        if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 3 / currentVp.zoom) {
          state.points.push(worldPt);
          setLassoPoints([...state.points]);
        }
        return;
      }

      if (state.mode === 'drag') {
        const dx = worldPt.x - state.startWorld.x;
        const dy = worldPt.y - state.startWorld.y;
        const draggedShapes = state.initialElements.filter(
          (element) =>
            state.draggedIds.has(element.id) &&
            element.type !== 'connector' &&
            element.type !== 'freehand'
        );
        const shapeBounds = draggedShapes.map((element) => getElementBounds(element));
        const movingBounds = shapeBounds.length > 0
          ? shapeBounds.reduce((bounds, nextBounds) => {
              const minX = Math.min(bounds.x, nextBounds.x);
              const minY = Math.min(bounds.y, nextBounds.y);
              const maxX = Math.max(bounds.x + bounds.width, nextBounds.x + nextBounds.width);
              const maxY = Math.max(bounds.y + bounds.height, nextBounds.y + nextBounds.height);
              return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
            })
          : null;

        let snappedDx = dx;
        let snappedDy = dy;
        if (movingBounds) {
          const tolerance = 6 / Math.max(0.15, currentVp.zoom);
          const movedBounds = {
            x: movingBounds.x + dx,
            y: movingBounds.y + dy,
            width: movingBounds.width,
            height: movingBounds.height,
          };
          // Spatial-index intersection is strict; the tiny epsilon keeps an
          // element exactly at the snap threshold in the candidate set.
          const queryPadding = tolerance + 0.01;
          const nearby = queryCanvasSpatialIndex(spatialIndex, {
            x: movedBounds.x - queryPadding,
            y: movedBounds.y - queryPadding,
            width: movedBounds.width + queryPadding * 2,
            height: movedBounds.height + queryPadding * 2,
          }).filter(
            (element) =>
              !state.draggedIds.has(element.id) &&
              element.type !== 'connector' &&
              element.type !== 'freehand'
          );
          const alignment = computeAlignmentGuides(
            movedBounds,
            nearby.flatMap((element) => {
              const bounds = spatialIndex.boundsById.get(element.id);
              return bounds ? [{ id: element.id, bounds }] : [];
            }),
            tolerance
          );
          snappedDx += alignment.offsetX;
          snappedDy += alignment.offsetY;
          setAlignmentGuides(alignment.guides);
        } else {
          setAlignmentGuides([]);
        }

        if (Math.abs(snappedDx) > 1 || Math.abs(snappedDy) > 1) {
          state.hasMoved = true;
        }
        const next = state.initialElements.map((el) => {
          if (!state.draggedIds.has(el.id)) return el;
          if (el.type === 'connector') {
            return {
              ...el,
              x: el.x + snappedDx,
              y: el.y + snappedDy,
              startPoint: el.startPoint
                ? { x: el.startPoint.x + snappedDx, y: el.startPoint.y + snappedDy }
                : undefined,
              endPoint: el.endPoint
                ? { x: el.endPoint.x + snappedDx, y: el.endPoint.y + snappedDy }
                : undefined,
              connectorPoints: el.connectorPoints?.map((point) => ({
                x: point.x + snappedDx,
                y: point.y + snappedDy,
              })),
              startBindingId:
                el.startBindingId && state.draggedIds.has(el.startBindingId)
                  ? el.startBindingId
                  : null,
              endBindingId:
                el.endBindingId && state.draggedIds.has(el.endBindingId)
                  ? el.endBindingId
                  : null,
            };
          }
          return { ...el, x: el.x + snappedDx, y: el.y + snappedDy };
        });
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'resize') {
        const dx = worldPt.x - state.startWorld.x;
        const dy = worldPt.y - state.startWorld.y;
        state.hasMoved = true;
        const resized = applyResize(state.initialBounds, state.handle, dx, dy, 24);
        const next = state.initialElements.map((el) =>
          el.id === state.elementId ? { ...el, ...resized } : el
        );
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'rotate') {
        state.hasMoved = true;
        const angle = Math.atan2(worldPt.y - state.center.y, worldPt.x - state.center.x);
        const nextAngle = angle - state.startAngleOffset;
        const next = state.initialElements.map((el) =>
          el.id === state.elementId ? { ...el, angle: nextAngle } : el
        );
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'createShape') {
        const x = Math.min(state.startWorld.x, worldPt.x);
        const y = Math.min(state.startWorld.y, worldPt.y);
        const creatingElement = elementsRef.current.find((element) => element.id === state.elementId);
        const isStructuredElement = creatingElement?.type === 'table' || creatingElement?.type === 'chart';
        const width = Math.max(isStructuredElement ? 160 : 8, Math.abs(worldPt.x - state.startWorld.x));
        const height = Math.max(isStructuredElement ? 120 : 8, Math.abs(worldPt.y - state.startWorld.y));
        const next = elementsRef.current.map((el) =>
          el.id === state.elementId ? { ...el, x, y, width, height } : el
        );
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'createConnector') {
        const snap = findSnapAnchorNear(worldPt, state.baseElements);
        setSnapTargetId(snap?.element.id ?? null);
        const next = elementsRef.current.map((el) =>
          el.id === state.elementId
            ? {
                ...el,
                endPoint: snap?.point ?? worldPt,
                endBindingId: snap?.element.id ?? null,
                endAnchorId: snap?.anchorId ?? null,
                width: worldPt.x - (el.startPoint?.x ?? el.x),
                height: worldPt.y - (el.startPoint?.y ?? el.y),
              }
            : el
        );
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'dragConnectorWaypoint') {
        state.hasMoved = true;
        const next = state.initialElements.map((el) => {
          if (el.id !== state.elementId || el.type !== 'connector') return el;
          const points = [...(el.connectorPoints ?? [])];
          if (!points[state.waypointIndex]) return el;
          points[state.waypointIndex] = worldPt;
          return { ...el, connectorStyle: 'multi' as const, connectorPoints: points };
        });
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'dragConnectorHandle') {
        state.hasMoved = true;
        const snap = findSnapAnchorNear(worldPt, state.initialElements, new Set([state.elementId]));
        setSnapTargetId(snap?.element.id ?? null);
        const next = state.initialElements.map((el) => {
          if (el.id !== state.elementId) return el;
          if (state.endpoint === 'start') {
            return {
              ...el,
              startPoint: snap?.point ?? worldPt,
              startBindingId: snap?.element.id ?? null,
              startAnchorId: snap?.anchorId ?? null,
            };
          }
          return {
            ...el,
            endPoint: snap?.point ?? worldPt,
            endBindingId: snap?.element.id ?? null,
            endAnchorId: snap?.anchorId ?? null,
          };
        });
        elementsRef.current = next;
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'drawFreehand') {
        const next = elementsRef.current.map((el) =>
          el.id === state.elementId ? { ...el, points: [...state.points] } : el
        );
        elementsRef.current = next;
        onElementsLiveUpdate(next);
      }
    },
    [findSnapAnchorNear, onElementsLiveUpdate, onSelectIds, spatialIndex]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const state = interactionRef.current;
      if (state.mode === 'idle') {
        if (activeTool !== 'connector') {
          setHoveredElementId(null);
          return;
        }
        const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
        const worldPt = screenToWorld(screenPt, viewportRef.current);
        const tolerance = 10 / viewportRef.current.zoom;
        const candidates = queryCanvasSpatialIndex(spatialIndex, {
          x: worldPt.x - tolerance,
          y: worldPt.y - tolerance,
          width: tolerance * 2,
          height: tolerance * 2,
        });
        const nearbyPort = findSnapAnchorNear(worldPt, elementsRef.current);
        let hovered: CanvasElement | null = nearbyPort?.element ?? null;
        if (!hovered) {
          for (let i = candidates.length - 1; i >= 0; i--) {
            if (isPointInElement(worldPt, candidates[i], elementsMap, tolerance)) {
              hovered = candidates[i];
              break;
            }
          }
        }
        setHoveredElementId(hovered?.id ?? null);
        return;
      }

      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      if (state.mode === 'drawFreehand') {
        const worldPt = screenToWorld(screenPt, viewportRef.current);
        const relPt = {
          x: worldPt.x - state.origin.x,
          y: worldPt.y - state.origin.y,
        };
        const last = state.points[state.points.length - 1];
        if (!last || Math.hypot(relPt.x - last.x, relPt.y - last.y) >= 2.5) {
          state.points.push(relPt);
        }
      }

      pendingScreenPtRef.current = screenPt;
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(() => {
          moveRafRef.current = null;
          const pt = pendingScreenPtRef.current;
          pendingScreenPtRef.current = null;
          if (pt) {
            applyPointerMove(pt);
          }
        });
      }
    },
    [activeTool, applyPointerMove, elementsMap, findSnapAnchorNear, getLocalScreenPoint, spatialIndex]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const state = interactionRef.current;
      if (state.mode === 'erase') {
        elementsRef.current = state.baseElements;
        onElementsLiveUpdate(state.baseElements);
      }
      if (state.mode === 'lasso') setLassoPoints([]);
      if (state.mode === 'exportArea') {
        setMarqueeBox(null);
        onToolResetToSelect();
      }
      interactionRef.current = { mode: 'idle' };
      setAlignmentGuides([]);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    [onElementsLiveUpdate, onToolResetToSelect]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const state = interactionRef.current;
      if (state.mode === 'idle') return;

      if (moveRafRef.current !== null) {
        cancelAnimationFrame(moveRafRef.current);
        moveRafRef.current = null;
      }
      if (pendingScreenPtRef.current) {
        const finalPt = pendingScreenPtRef.current;
        pendingScreenPtRef.current = null;
        applyPointerMove(finalPt);
      }

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setSnapTargetId(null);
      setAlignmentGuides([]);
      setMarqueeBox(null);

      if (state.mode === 'exportArea') {
        const bounds = {
          x: Math.min(state.startWorld.x, state.currentWorld.x),
          y: Math.min(state.startWorld.y, state.currentWorld.y),
          width: Math.abs(state.currentWorld.x - state.startWorld.x),
          height: Math.abs(state.currentWorld.y - state.startWorld.y),
        };
        interactionRef.current = { mode: 'idle' };
        if (bounds.width >= 8 && bounds.height >= 8) onExportAreaSelected(bounds);
        onToolResetToSelect();
        return;
      }

      if (state.mode === 'erase') {
        if (state.erasedIds.size > 0) {
          onElementsCommit(
            elementsRef.current,
            selectedIds.filter((id) => !state.erasedIds.has(id))
          );
        } else {
          onElementsLiveUpdate(state.baseElements);
        }
        interactionRef.current = { mode: 'idle' };
        return;
      }

      if (state.mode === 'lasso') {
        if (state.points.length >= 3) {
          const currentMap = new Map(elementsRef.current.map((element) => [element.id, element]));
          const hitIds = elementsRef.current
            .filter((element) => {
              if (element.type === 'connector') {
                const { start, end } = getConnectorEndpoints(element, currentMap);
                const route = getConnectorPolyline(
                  start,
                  end,
                  element.connectorStyle ?? 'elbow',
                  element.connectorPoints
                );
                return isPolylineIntersectingPolygon(route, state.points);
              }
              return isBoundsIntersectingPolygon(getElementBounds(element), state.points);
            })
            .map((element) => element.id);
          onSelectIds(Array.from(new Set([...state.baseSelectedIds, ...hitIds])));
        } else {
          onSelectIds(state.baseSelectedIds);
        }
        setLassoPoints([]);
        interactionRef.current = { mode: 'idle' };
        return;
      }

      setLassoPoints([]);
      if (state.mode === 'createShape') {
        const created = elementsRef.current.find((el) => el.id === state.elementId);
        let finalElements = elementsRef.current;
        if (created && created.width < 18 && created.height < 18) {
          // Click-to-place default dimensions
          const defaultW = created.type === 'table' ? 320 : created.type === 'chart' ? 340 : created.type === 'diamond' ? 150 : created.type === 'sticky' ? 180 : 170;
          const defaultH = created.type === 'table' ? 180 : created.type === 'chart' ? 220 : created.type === 'diamond' ? 116 : created.type === 'sticky' ? 130 : 90;
          finalElements = elementsRef.current.map((el) =>
            el.id === state.elementId
              ? {
                  ...el,
                  x: state.startWorld.x - defaultW / 2,
                  y: state.startWorld.y - defaultH / 2,
                  width: defaultW,
                  height: defaultH,
                }
              : el
          );
        }
        onElementsCommit(finalElements, [state.elementId], state.baseElements);
        onToolResetToSelect();
      } else if (state.mode === 'createConnector') {
        const created = elementsRef.current.find((el) => el.id === state.elementId);
        const start = created?.startPoint ?? state.startWorld;
        const end = created?.endPoint ?? state.startWorld;
        if (Math.hypot(end.x - start.x, end.y - start.y) < 10 && !created?.endBindingId) {
          // Too tiny: remove accidental click
          onElementsLiveUpdate(state.baseElements);
        } else {
          onElementsCommit(elementsRef.current, [state.elementId], state.baseElements);
        }
        onToolResetToSelect();
      } else if (state.mode === 'drawFreehand') {
        if (state.points.length < 2) {
          onElementsLiveUpdate(state.baseElements);
        } else {
          onElementsCommit(elementsRef.current, [], state.baseElements);
        }
      } else if (
        (state.mode === 'drag' ||
          state.mode === 'resize' ||
          state.mode === 'rotate' ||
          state.mode === 'dragConnectorHandle' ||
          state.mode === 'dragConnectorWaypoint') &&
        state.hasMoved
      ) {
        onElementsCommit(elementsRef.current, selectedIds);
      }

      interactionRef.current = { mode: 'idle' };
    },
    [applyPointerMove, onElementsCommit, onElementsLiveUpdate, onExportAreaSelected, onSelectIds, onToolResetToSelect, selectedIds]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      e.preventDefault();
      if (suppressContextMenuRef.current) {
        suppressContextMenuRef.current = false;
        return;
      }
      // The editor commits on blur; do not unmount it before the browser
      // dispatches that blur event.
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewportRef.current);
      const tolerance = 8 / viewportRef.current.zoom;
      let hit: CanvasElement | null = null;

      const candidates = queryCanvasSpatialIndex(spatialIndex, {
        x: worldPt.x - tolerance,
        y: worldPt.y - tolerance,
        width: tolerance * 2,
        height: tolerance * 2,
      });
      for (let i = candidates.length - 1; i >= 0; i--) {
        const candidate = candidates[i];
        if (isPointInElement(worldPt, candidate, elementsMap, tolerance)) {
          hit = candidate;
          break;
        }
      }

      if (hit && !selectedSet.has(hit.id)) {
        const nextIds = hit.groupId
          ? elementsRef.current.filter((element) => element.groupId === hit.groupId).map((element) => element.id)
          : [hit.id];
        onSelectIds(nextIds);
      }
      setContextMenu({ x: screenPt.x, y: screenPt.y, world: worldPt, elementId: hit?.id ?? null });
    },
    [
      elementsMap,
      getLocalScreenPoint,
      onSelectIds,
      spatialIndex,
      selectedSet,
    ]
  );

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const duplicateContextElement = useCallback(() => {
    if (!contextMenu?.elementId) return;
    const source = elementsRef.current.find((el) => el.id === contextMenu.elementId);
    if (!source) return;
    const targets = source.groupId
      ? elementsRef.current.filter((el) => el.groupId === source.groupId)
      : [source];
    const offset = 24;
    const idMap = new Map(targets.map((el) => [el.id, createId('context-dup')] as const));
    const nextGroupId = source.groupId ? createId('group') : undefined;
    const clones: CanvasElement[] = targets.map((el) => ({
      ...el,
      id: idMap.get(el.id)!,
      x: el.x + offset,
      y: el.y + offset,
      seed: createSeed(),
      groupId: nextGroupId,
      diagramGroupId: undefined,
      startPoint: el.startPoint
        ? { x: el.startPoint.x + offset, y: el.startPoint.y + offset }
        : undefined,
      endPoint: el.endPoint
        ? { x: el.endPoint.x + offset, y: el.endPoint.y + offset }
        : undefined,
      connectorPoints: el.connectorPoints?.map((point) => ({
        x: point.x + offset,
        y: point.y + offset,
      })),
      startBindingId: el.startBindingId ? idMap.get(el.startBindingId) ?? null : null,
      endBindingId: el.endBindingId ? idMap.get(el.endBindingId) ?? null : null,
    }));
    onElementsCommit([...elementsRef.current, ...clones], clones.map((clone) => clone.id));
    closeContextMenu();
  }, [closeContextMenu, contextMenu, onElementsCommit]);

  const deleteContextElement = useCallback(() => {
    if (!contextMenu?.elementId) return;
    const deletedId = contextMenu.elementId;
    const next = elementsRef.current
      .filter((el) => el.id !== deletedId)
      .map((el) =>
        el.type === 'connector'
          ? {
              ...el,
              startBindingId: el.startBindingId === deletedId ? null : el.startBindingId,
              endBindingId: el.endBindingId === deletedId ? null : el.endBindingId,
            }
          : el
      );
    onElementsCommit(next, []);
    closeContextMenu();
  }, [closeContextMenu, contextMenu, onElementsCommit]);

  const moveContextElement = useCallback(
    (toFront: boolean) => {
      if (!contextMenu?.elementId) return;
      const target = elementsRef.current.find((el) => el.id === contextMenu.elementId);
      if (!target) return;
      const rest = elementsRef.current.filter((el) => el.id !== target.id);
      onElementsCommit(toFront ? [...rest, target] : [target, ...rest], [target.id]);
      closeContextMenu();
    },
    [closeContextMenu, contextMenu, onElementsCommit]
  );

  const createContextShape = useCallback(() => {
    if (!contextMenu) return;
    const id = createId('shape');
    const shape: CanvasElement = {
      id,
      type: 'rectangle',
      x: contextMenu.world.x - 85,
      y: contextMenu.world.y - 45,
      width: 170,
      height: 90,
      angle: 0,
      seed: createSeed(),
      strokeColor: styleDefaults.strokeColor,
      fillColor: styleDefaults.fillColor,
      fillStyle: styleDefaults.fillStyle,
      strokeWidth: styleDefaults.strokeWidth,
      strokeStyle: styleDefaults.strokeStyle,
      fontFamily: styleDefaults.fontFamily,
      fontSize: styleDefaults.fontSize,
      text: '',
    };
    onElementsCommit([...elementsRef.current, shape], [id]);
    closeContextMenu();
    onToolResetToSelect();
  }, [closeContextMenu, contextMenu, onElementsCommit, onToolResetToSelect, styleDefaults]);

  useEffect(() => {
    if (!contextMenu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setContextMenu(null);
        setActiveEmbedId(null);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest('[data-canvas-context-menu]')) setContextMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [contextMenu]);

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (activeTool !== 'select') return;
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewport);
      const tolerance = 10 / viewport.zoom;
      const candidates = queryCanvasSpatialIndex(spatialIndex, {
        x: worldPt.x - tolerance,
        y: worldPt.y - tolerance,
        width: tolerance * 2,
        height: tolerance * 2,
      });
      for (let i = candidates.length - 1; i >= 0; i--) {
        const el = candidates[i];
        if (el.type === 'freehand' || el.type === 'image') continue;
        if (isPointInElement(worldPt, el, elementsMap, tolerance)) {
          onSelectIds([el.id]);
          if (el.type === 'embed') {
            setActiveEmbedId(el.id);
            return;
          }
          if (el.type === 'table' || el.type === 'chart') {
            setStructuredDataId(el.id);
            return;
          }
          onStartEditing(el.id);
          return;
        }
      }
    },
    [activeTool, elementsMap, getLocalScreenPoint, onSelectIds, onStartEditing, spatialIndex, viewport]
  );

  const cursorClass =
    spacePressed || activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  const selectedElements = useMemo(
    () => (selectedSet.size === 0 ? [] : elements.filter((el) => selectedSet.has(el.id))),
    [elements, selectedSet]
  );

  // Editing textarea screen bounds
  const editingEl = editingId ? elementsMap.get(editingId) : undefined;
  const editingRect = useMemo(() => {
    if (!editingEl) return null;
    if (editingEl.type === 'connector') {
      const { start, end } = getConnectorEndpoints(editingEl, elementsMap);
      const poly = getConnectorPolyline(
        start,
        end,
        editingEl.connectorStyle ?? 'elbow',
        editingEl.connectorPoints
      );
      const mid = getConnectorMidpoint(poly);
      return {
        left: (mid.x - 80) * viewport.zoom + viewport.panX,
        top: (mid.y - 22) * viewport.zoom + viewport.panY,
        width: 160 * viewport.zoom,
        height: 44 * viewport.zoom,
        angle: 0,
      };
    }
    return {
      left: editingEl.x * viewport.zoom + viewport.panX,
      top: editingEl.y * viewport.zoom + viewport.panY,
      width: editingEl.width * viewport.zoom,
      height: editingEl.height * viewport.zoom,
      angle: editingEl.angle || 0,
    };
  }, [editingEl, elementsMap, viewport]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden ${cursorClass}`}
      style={{ backgroundColor: tokens.canvasBg }}
      data-testid="canvas-container"
    >
      <svg
        ref={svgRef}
        data-testid="koboyo-canvas-svg"
        className="w-full h-full touch-none block"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredElementId(null)}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      >
        <BackgroundGridLayer theme={theme} showGrid={showGrid} viewport={viewport} />

        <g
          data-world-group="true"
          transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}
        >
          <ElementsLayer elements={visibleElements} theme={theme} editingId={editingId} selectedIds={selectedIds} />
          <ConnectorsLayer
            elements={visibleElements}
            elementsMap={elementsMap}
            theme={theme}
            editingId={editingId}
          />
          <SelectionOverlayLayer
            selectedElements={selectedElements}
            elementsMap={elementsMap}
            snapTargetId={snapTargetId}
            hoveredElement={hoveredElementId ? elementsMap.get(hoveredElementId) ?? null : null}
            showAnchorPreview={activeTool === 'connector'}
            theme={theme}
            zoom={viewport.zoom}
          />
          <AlignmentGuidesLayer guides={alignmentGuides} zoom={viewport.zoom} />
          <TransientToolsLayer
            marqueeBox={marqueeBox}
            lassoPoints={lassoPoints}
            laserState={laserState}
            theme={theme}
            zoom={viewport.zoom}
          />
        </g>
      </svg>

      {activeEmbedId && (() => {
        const embed = elementsMap.get(activeEmbedId);
        const embedUrl = embed?.type === 'embed' ? getSafeEmbedUrl(embed.embedUrl) : undefined;
        if (!embed || embed.type !== 'embed' || !embedUrl) return null;
        const angle = (embed.angle * 180) / Math.PI;
        return (
          <div
            data-active-web-embed={embed.id}
            className="absolute z-30 overflow-hidden rounded-xl border border-black/20 dark:border-white/20 bg-white shadow-2xl"
            style={{
              left: embed.x * viewport.zoom + viewport.panX,
              top: embed.y * viewport.zoom + viewport.panY,
              width: embed.width * viewport.zoom,
              height: embed.height * viewport.zoom,
              transform: `rotate(${angle}deg)`,
              transformOrigin: 'center center',
            }}
          >
            <iframe
              title={embed.text || 'Contenu web intégré'}
              src={embedUrl}
              className="w-full h-full border-0"
              sandbox="allow-scripts allow-presentation"
              allow="fullscreen; autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="no-referrer"
              loading="lazy"
            />
            <button
              type="button"
              onClick={() => setActiveEmbedId(null)}
              className="absolute top-2 right-2 z-10 rounded-md bg-black/75 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg hover:bg-black"
            >
              Fermer l’intégration
            </button>
          </div>
        );
      })()}

      {contextMenu && (
        <div
          data-canvas-context-menu
          role="menu"
          aria-label="Actions du canevas"
          className="koboyo-toolbar absolute z-40 min-w-44 p-1.5 flex flex-col gap-1"
          style={{
            left: Math.min(contextMenu.x, Math.max(8, canvasSize.width - 190)),
            top: Math.min(contextMenu.y, Math.max(8, canvasSize.height - 230)),
          }}
        >
          {contextMenu.elementId ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const targetId = contextMenu.elementId;
                  if (!targetId) return;
                  const target = elementsMap.get(targetId);
                  onSelectIds([targetId]);
                  if (target?.type === 'table' || target?.type === 'chart') {
                    setStructuredDataId(targetId);
                  } else {
                    onStartEditing(targetId);
                  }
                  closeContextMenu();
                }}
                className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                {elementsMap.get(contextMenu.elementId!)?.type === 'table' || elementsMap.get(contextMenu.elementId!)?.type === 'chart' ? 'Modifier les données' : 'Modifier le texte'}
              </button>
              {getSafeExternalUrl(
                elementsMap.get(contextMenu.elementId!)?.linkUrl ?? elementsMap.get(contextMenu.elementId!)?.embedUrl ?? elementsMap.get(contextMenu.elementId!)?.embedUrl
              ) && (
                <a
                  href={getSafeExternalUrl(elementsMap.get(contextMenu.elementId!)?.linkUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={closeContextMenu}
                  className="koboyo-btn px-3 py-2 text-xs text-left text-blue-600 dark:text-blue-400 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                >
                  Ouvrir le lien
                </a>
              )}
              {elementsMap.get(contextMenu.elementId!)?.type === 'comment' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const targetId = contextMenu.elementId;
                    if (!targetId) return;
                    const next = elementsRef.current.map((element) =>
                      element.id === targetId
                        ? { ...element, commentResolved: element.commentResolved !== true }
                        : element
                    );
                    onElementsCommit(next, [targetId]);
                    closeContextMenu();
                  }}
                  className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                >
                  {elementsMap.get(contextMenu.elementId!)?.commentResolved ? 'Rouvrir le commentaire' : 'Marquer comme résolu'}
                </button>
              )}
              {elementsMap.get(contextMenu.elementId)?.type === 'embed' &&
                getSafeEmbedUrl(elementsMap.get(contextMenu.elementId)?.embedUrl) && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setActiveEmbedId(contextMenu.elementId);
                      closeContextMenu();
                    }}
                    className="koboyo-btn px-3 py-2 text-xs text-left text-blue-600 dark:text-blue-400 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                  >
                    Interagir avec le contenu
                  </button>
                )}
              <button
                type="button"
                role="menuitem"
                onClick={duplicateContextElement}
                className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                Dupliquer
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => moveContextElement(true)}
                className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                Mettre au premier plan
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => moveContextElement(false)}
                className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                Envoyer à l&apos;arrière-plan
              </button>
              <div className="h-px bg-black/10 dark:bg-white/10 my-0.5" />
              <button
                type="button"
                role="menuitem"
                onClick={deleteContextElement}
                className="koboyo-btn px-3 py-2 text-xs text-left text-red-500 hover:bg-red-500/10"
              >
                Supprimer
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeContextMenu();
                  onStartAreaExport();
                }}
                className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                Exporter une zone…
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={createContextShape}
              className="koboyo-btn px-3 py-2 text-xs text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
                Créer un rectangle ici
              </button>
            </>
          )}
        </div>
      )}

      {structuredDataId && elementsMap.get(structuredDataId) && (
        <StructuredDataEditor
          element={elementsMap.get(structuredDataId)!}
          theme={theme}
          onCommit={commitStructuredData}
          onCancel={() => setStructuredDataId(null)}
        />
      )}

      {/* Inline Text Editing Overlay */}
      {editingId && editingEl && editingRect && (
        <InlineTextEditor
          key={editingId}
          initialText={editingEl.text || ''}
          editingRect={editingRect}
          fontFamily={editingEl.fontFamily}
          fontSize={editingEl.fontSize * viewport.zoom}
          color={resolveStrokeColor(editingEl.strokeColor, theme)}
          backgroundColor={editingEl.type === 'connector' ? tokens.canvasBg : 'transparent'}
          textAlign={editingEl.textAlign ?? (editingEl.type === 'text' || editingEl.type === 'table' || editingEl.type === 'chart' || editingEl.type === 'comment' ? 'left' : 'center')}
          textPadding={(editingEl.textPadding ?? 8) * viewport.zoom}
          lineHeight={editingEl.lineHeight ?? 1.25}
          letterSpacing={(editingEl.letterSpacing ?? 0) * viewport.zoom}
          bold={editingEl.bold ?? false}
          italic={editingEl.italic ?? false}
          underline={editingEl.underline ?? false}
          strikethrough={editingEl.strikethrough ?? false}
          tabInsertsCell={editingEl.type === 'table' || editingEl.type === 'chart'}
          onCommit={commitInlineText}
          onCancel={() => onStartEditing(null)}
        />
      )}
    </div>
  );
}
