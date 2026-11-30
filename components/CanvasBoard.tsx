'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyResize,
  boundsIntersect,
  findSnapTarget,
  getConnectorEndpoints,
  getConnectorMidpoint,
  getConnectorPolyline,
  getElementBounds,
  getGroupBounds,
  isPointInElement,
  ResizeHandle,
  resolveStrokeColor,
  screenToWorld,
  zoomAtPoint,
} from '@/lib/geometry';
import { CanvasIconSvg } from '@/lib/iconRegistry';
import { generateElementPaths } from '@/lib/roughRenderer';
import {
  CanvasElement,
  DrawSubTool,
  Point,
  StyleDefaults,
  THEME_TOKENS,
  ThemeMode,
  ToolType,
  ViewportState,
} from '@/lib/types';

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface CanvasBoardProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  elements: CanvasElement[];
  selectedIds: string[];
  theme: ThemeMode;
  showGrid: boolean;
  viewport: ViewportState;
  activeTool: ToolType;
  drawSubTool: DrawSubTool;
  styleDefaults: StyleDefaults;
  editingId: string | null;
  onSelectIds: (ids: string[]) => void;
  onViewportChange: (vp: ViewportState) => void;
  onElementsCommit: (nextElements: CanvasElement[], nextSelectedIds?: string[]) => void;
  onElementsLiveUpdate: (nextElements: CanvasElement[]) => void;
  onStartEditing: (id: string | null) => void;
  onToolResetToSelect: () => void;
}

type InteractionState =
  | { mode: 'idle' }
  | { mode: 'pan'; startScreen: Point; initialPan: Point }
  | {
      mode: 'marquee';
      startWorld: Point;
      currentWorld: Point;
      additive: boolean;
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
  onCommit,
}: {
  initialText: string;
  editingRect: { left: number; top: number; width: number; height: number; angle: number };
  fontFamily: string;
  fontSize: number;
  color: string;
  backgroundColor: string;
  onCommit: (nextText: string) => void;
}) {
  const [text, setText] = useState(initialText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  return (
    <textarea
      ref={textareaRef}
      aria-label="Éditer le texte de l'élément"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onCommit(text)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCommit(text);
        } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          onCommit(text);
        }
      }}
      className="absolute z-30 bg-transparent outline-none resize-none text-center flex items-center justify-center p-2 rounded-md border border-[#4DA1FF]"
      style={{
        left: `${editingRect.left}px`,
        top: `${editingRect.top}px`,
        width: `${Math.max(90, editingRect.width)}px`,
        height: `${Math.max(40, editingRect.height)}px`,
        transform: `rotate(${(editingRect.angle * 180) / Math.PI}deg)`,
        fontFamily,
        fontSize: `${fontSize}px`,
        lineHeight: 1.25,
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
  drawSubTool,
  styleDefaults,
  editingId,
  onSelectIds,
  onViewportChange,
  onElementsCommit,
  onElementsLiveUpdate,
  onStartEditing,
  onToolResetToSelect,
}: CanvasBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [snapTargetId, setSnapTargetId] = useState<string | null>(null);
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
  const elementsRef = useRef(elements);

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  const tokens = THEME_TOKENS[theme];
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const elementsMap = useMemo(
    () => new Map(elements.map((el) => [el.id, el])),
    [elements]
  );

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

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      // Pinch or wheel zoom at cursor
      const zoomFactor = e.deltaY < 0 ? 1.09 : 0.91;
      const nextVp = zoomAtPoint(viewport, screenPt, viewport.zoom * zoomFactor);
      onViewportChange(nextVp);
    },
    [getLocalScreenPoint, onViewportChange, viewport]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (editingId) {
        onStartEditing(null);
        return;
      }

      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewport);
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

          if (connEndpoint) {
            interactionRef.current = {
              mode: 'dragConnectorHandle',
              elementId: targetObj.id,
              endpoint: connEndpoint,
              initialElements: [...elementsRef.current],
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

      if (activeTool === 'connector') {
        const id = createId('conn');
        const snapStart = findSnapTarget(worldPt, elementsRef.current);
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
          startPoint: worldPt,
          endPoint: worldPt,
          startBindingId: snapStart?.id ?? null,
          endBindingId: null,
          connectorStyle: styleDefaults.connectorStyle,
        };
        const baseElements = [...elementsRef.current];
        onElementsLiveUpdate([...baseElements, newConn]);
        interactionRef.current = {
          mode: 'createConnector',
          elementId: id,
          startWorld: worldPt,
          startBindingId: snapStart?.id ?? null,
          baseElements,
        };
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
          fontSize: shapeType === 'sticky' ? 22 : styleDefaults.fontSize,
          text: '',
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

      // Select tool hit-testing (topmost element first)
      let hit: CanvasElement | null = null;
      for (let i = elementsRef.current.length - 1; i >= 0; i--) {
        if (isPointInElement(worldPt, elementsRef.current[i], elementsMap, 8 / viewport.zoom)) {
          hit = elementsRef.current[i];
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
        } else {
          nextSelected = [hit.id];
        }

        // Alt + Drag duplicates selected elements immediately
        if (e.altKey) {
          const idMap = new Map<string, string>();
          const clones: CanvasElement[] = [];
          for (const selId of nextSelected) {
            const orig = elementsMap.get(selId);
            if (!orig) continue;
            const cloneId = createId('dup');
            idMap.set(orig.id, cloneId);
            clones.push({
              ...orig,
              id: cloneId,
              seed: createSeed(),
              startBindingId: null,
              endBindingId: null,
            });
          }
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
        interactionRef.current = {
          mode: 'drag',
          startWorld: worldPt,
          initialElements: [...elementsRef.current],
          draggedIds: new Set(nextSelected),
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
      editingId,
      elementsMap,
      getLocalScreenPoint,
      onElementsCommit,
      onElementsLiveUpdate,
      onSelectIds,
      onStartEditing,
      onToolResetToSelect,
      selectedIds,
      selectedSet,
      spacePressed,
      styleDefaults,
      viewport,
    ]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const state = interactionRef.current;
      if (state.mode === 'idle') return;

      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewport);

      if (state.mode === 'pan') {
        const dx = screenPt.x - state.startScreen.x;
        const dy = screenPt.y - state.startScreen.y;
        onViewportChange({
          ...viewport,
          panX: state.initialPan.x + dx,
          panY: state.initialPan.y + dy,
        });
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

      if (state.mode === 'marquee') {
        state.currentWorld = worldPt;
        const box = {
          x: Math.min(state.startWorld.x, worldPt.x),
          y: Math.min(state.startWorld.y, worldPt.y),
          width: Math.abs(worldPt.x - state.startWorld.x),
          height: Math.abs(worldPt.y - state.startWorld.y),
        };
        setMarqueeBox(box);
        const hitIds = elementsRef.current
          .filter((el) => boundsIntersect(box, getElementBounds(el)))
          .map((el) => el.id);
        const merged = Array.from(new Set([...state.baseSelectedIds, ...hitIds]));
        onSelectIds(merged);
        return;
      }

      if (state.mode === 'drag') {
        const dx = worldPt.x - state.startWorld.x;
        const dy = worldPt.y - state.startWorld.y;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          state.hasMoved = true;
        }
        const next = state.initialElements.map((el) => {
          if (!state.draggedIds.has(el.id)) return el;
          if (el.type === 'connector') {
            return {
              ...el,
              x: el.x + dx,
              y: el.y + dy,
              startPoint: el.startPoint
                ? { x: el.startPoint.x + dx, y: el.startPoint.y + dy }
                : undefined,
              endPoint: el.endPoint
                ? { x: el.endPoint.x + dx, y: el.endPoint.y + dy }
                : undefined,
              startBindingId: el.startBindingId && state.draggedIds.has(el.startBindingId) ? el.startBindingId : null,
              endBindingId: el.endBindingId && state.draggedIds.has(el.endBindingId) ? el.endBindingId : null,
            };
          }
          return { ...el, x: el.x + dx, y: el.y + dy };
        });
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
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'createShape') {
        const x = Math.min(state.startWorld.x, worldPt.x);
        const y = Math.min(state.startWorld.y, worldPt.y);
        const width = Math.max(8, Math.abs(worldPt.x - state.startWorld.x));
        const height = Math.max(8, Math.abs(worldPt.y - state.startWorld.y));
        const next = elementsRef.current.map((el) =>
          el.id === state.elementId ? { ...el, x, y, width, height } : el
        );
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'createConnector') {
        const snap = findSnapTarget(worldPt, state.baseElements);
        setSnapTargetId(snap?.id ?? null);
        const next = elementsRef.current.map((el) =>
          el.id === state.elementId
            ? {
                ...el,
                endPoint: worldPt,
                endBindingId: snap?.id ?? null,
                width: worldPt.x - (el.startPoint?.x ?? el.x),
                height: worldPt.y - (el.startPoint?.y ?? el.y),
              }
            : el
        );
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'dragConnectorHandle') {
        state.hasMoved = true;
        const snap = findSnapTarget(worldPt, state.initialElements, new Set([state.elementId]));
        setSnapTargetId(snap?.id ?? null);
        const next = state.initialElements.map((el) => {
          if (el.id !== state.elementId) return el;
          if (state.endpoint === 'start') {
            return {
              ...el,
              startPoint: worldPt,
              startBindingId: snap?.id ?? null,
            };
          }
          return {
            ...el,
            endPoint: worldPt,
            endBindingId: snap?.id ?? null,
          };
        });
        onElementsLiveUpdate(next);
        return;
      }

      if (state.mode === 'drawFreehand') {
        const relPt = {
          x: worldPt.x - state.origin.x,
          y: worldPt.y - state.origin.y,
        };
        const last = state.points[state.points.length - 1];
        if (!last || Math.hypot(relPt.x - last.x, relPt.y - last.y) >= 2.5) {
          state.points.push(relPt);
          const next = elementsRef.current.map((el) =>
            el.id === state.elementId ? { ...el, points: [...state.points] } : el
          );
          onElementsLiveUpdate(next);
        }
      }
    },
    [getLocalScreenPoint, onElementsLiveUpdate, onSelectIds, onViewportChange, viewport]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const state = interactionRef.current;
      if (state.mode === 'idle') return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setSnapTargetId(null);
      setMarqueeBox(null);

      if (state.mode === 'createShape') {
        const created = elementsRef.current.find((el) => el.id === state.elementId);
        let finalElements = elementsRef.current;
        if (created && created.width < 18 && created.height < 18) {
          // Click-to-place default dimensions
          const defaultW = created.type === 'diamond' ? 150 : created.type === 'sticky' ? 180 : 170;
          const defaultH = created.type === 'diamond' ? 116 : created.type === 'sticky' ? 130 : 90;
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
        onElementsCommit(finalElements, [state.elementId]);
        onToolResetToSelect();
      } else if (state.mode === 'createConnector') {
        const created = elementsRef.current.find((el) => el.id === state.elementId);
        const start = created?.startPoint ?? state.startWorld;
        const end = created?.endPoint ?? state.startWorld;
        if (Math.hypot(end.x - start.x, end.y - start.y) < 10 && !created?.endBindingId) {
          // Too tiny: remove accidental click
          onElementsLiveUpdate(state.baseElements);
        } else {
          onElementsCommit(elementsRef.current, [state.elementId]);
        }
        onToolResetToSelect();
      } else if (state.mode === 'drawFreehand') {
        if (state.points.length < 2) {
          onElementsLiveUpdate(state.baseElements);
        } else {
          onElementsCommit(elementsRef.current, []);
        }
      } else if (
        (state.mode === 'drag' ||
          state.mode === 'resize' ||
          state.mode === 'rotate' ||
          state.mode === 'dragConnectorHandle') &&
        state.hasMoved
      ) {
        onElementsCommit(elementsRef.current, selectedIds);
      }

      interactionRef.current = { mode: 'idle' };
    },
    [onElementsCommit, onElementsLiveUpdate, onToolResetToSelect, selectedIds]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const screenPt = getLocalScreenPoint(e.clientX, e.clientY);
      const worldPt = screenToWorld(screenPt, viewport);
      for (let i = elementsRef.current.length - 1; i >= 0; i--) {
        const el = elementsRef.current[i];
        if (el.type === 'freehand' || el.type === 'image') continue;
        if (isPointInElement(worldPt, el, elementsMap, 10 / viewport.zoom)) {
          onSelectIds([el.id]);
          onStartEditing(el.id);
          return;
        }
      }
    },
    [elementsMap, getLocalScreenPoint, onSelectIds, onStartEditing, viewport]
  );

  // Infinite dot grid pattern synced to zoom & pan
  const gridSpacing = 24 * viewport.zoom;
  const gridOffsetX = ((viewport.panX % gridSpacing) + gridSpacing) % gridSpacing;
  const gridOffsetY = ((viewport.panY % gridSpacing) + gridSpacing) % gridSpacing;
  const dotRadius = Math.max(0.9, Math.min(1.6, 1.25 * viewport.zoom));

  const cursorClass =
    spacePressed || activeTool === 'hand'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  const selectedElements = elements.filter((el) => selectedSet.has(el.id));
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const groupBounds = selectedElements.length > 1 ? getGroupBounds(selectedElements) : null;

  // Editing textarea screen bounds
  const editingEl = editingId ? elementsMap.get(editingId) : undefined;
  const editingRect = useMemo(() => {
    if (!editingEl) return null;
    if (editingEl.type === 'connector') {
      const { start, end } = getConnectorEndpoints(editingEl, elementsMap);
      const poly = getConnectorPolyline(start, end, editingEl.connectorStyle ?? 'elbow');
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
      onWheel={handleWheel}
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
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      >
        <defs>
          <filter id="koboyo-shape-shadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow
              dx="0"
              dy="1"
              stdDeviation="2"
              floodColor="#000000"
              floodOpacity={theme === 'light' ? '0.09' : '0.32'}
            />
          </filter>
          {showGrid && (
            <pattern
              id="koboyo-dot-grid"
              x={gridOffsetX}
              y={gridOffsetY}
              width={gridSpacing}
              height={gridSpacing}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={1} cy={1} r={dotRadius} fill={tokens.dotColor} />
            </pattern>
          )}
        </defs>

        {showGrid && (
          <rect
            data-export-ignore="true"
            x={0}
            y={0}
            width="100%"
            height="100%"
            fill="url(#koboyo-dot-grid)"
          />
        )}

        <g
          data-world-group="true"
          transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}
        >
          {elements.map((el) => {
            const isEditing = el.id === editingId;
            const stroke = resolveStrokeColor(el.strokeColor, theme);

            if (el.type === 'connector') {
              const { paths, polyline } = generateElementPaths(el, theme, elementsMap);
              const mid = polyline ? getConnectorMidpoint(polyline) : { x: el.x, y: el.y };
              const lines = (el.text || '').split('\n').filter((l) => l.length > 0);
              const boxW = lines.reduce((m, l) => Math.max(m, l.length * el.fontSize * 0.58), 24) + 16;
              const boxH = lines.length * el.fontSize * 1.25 + 8;

              return (
                <g key={el.id} data-element-id={el.id} data-element-type={el.type}>
                  {paths.map((p, idx) => (
                    <path
                      key={idx}
                      d={p.d}
                      stroke={p.stroke}
                      strokeWidth={p.strokeWidth}
                      fill={p.fill}
                      strokeDasharray={p.strokeDasharray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {!isEditing && lines.length > 0 && (
                    <g transform={`translate(${mid.x}, ${mid.y})`}>
                      <rect
                        x={-boxW / 2}
                        y={-boxH / 2}
                        width={boxW}
                        height={boxH}
                        rx={6}
                        fill={tokens.canvasBg}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={stroke}
                        fontFamily={el.fontFamily}
                        fontSize={el.fontSize}
                      >
                        {lines.map((line, i) => (
                          <tspan
                            key={i}
                            x={0}
                            dy={i === 0 ? `${-((lines.length - 1) * 0.6)}em` : '1.2em'}
                          >
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            if (el.type === 'freehand') {
              const { paths } = generateElementPaths(el, theme, elementsMap);
              return (
                <g
                  key={el.id}
                  data-element-id={el.id}
                  data-element-type={el.type}
                  transform={`translate(${el.x}, ${el.y})`}
                  opacity={el.opacity ?? 1}
                >
                  {paths.map((p, idx) => (
                    <path
                      key={idx}
                      d={p.d}
                      stroke={p.stroke}
                      strokeWidth={p.strokeWidth}
                      fill="none"
                      strokeDasharray={p.strokeDasharray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            }

            const cx = el.width / 2;
            const cy = el.height / 2;
            const rotateDeg = ((el.angle || 0) * 180) / Math.PI;
            const transform = `translate(${el.x}, ${el.y}) rotate(${rotateDeg}, ${cx}, ${cy})`;

            if (el.type === 'image') {
              return (
                <g key={el.id} data-element-id={el.id} data-element-type={el.type} transform={transform}>
                  {el.imageDataUrl && (
                    <image
                      href={el.imageDataUrl}
                      x={0}
                      y={0}
                      width={el.width}
                      height={el.height}
                      preserveAspectRatio="none"
                    />
                  )}
                </g>
              );
            }

            if (el.type === 'icon') {
              const iconSize = Math.min(el.width, el.height) * 0.72;
              return (
                <g
                  key={el.id}
                  data-element-id={el.id}
                  data-element-type={el.type}
                  transform={transform}
                  filter="url(#koboyo-shape-shadow)"
                >
                  <g transform={`translate(${(el.width - iconSize) / 2}, ${(el.height - iconSize) / 2 - (el.text ? 8 : 0)})`}>
                    <CanvasIconSvg
                      name={el.iconName}
                      size={iconSize}
                      color={stroke}
                      strokeWidth={Math.max(1.5, el.strokeWidth * 0.85)}
                    />
                  </g>
                  {!isEditing && el.text && (
                    <text
                      x={el.width / 2}
                      y={el.height - 6}
                      textAnchor="middle"
                      fill={stroke}
                      fontFamily={el.fontFamily}
                      fontSize={Math.max(12, el.fontSize - 2)}
                    >
                      {el.text}
                    </text>
                  )}
                </g>
              );
            }

            const { paths } = el.type === 'text' ? { paths: [] } : generateElementPaths(el, theme, elementsMap);
            const textLines = (el.text || '').split('\n');
            const lineHeight = el.fontSize * 1.25;
            const totalTextH = textLines.length * lineHeight;
            const textStartY = el.height / 2 - totalTextH / 2 + el.fontSize * 0.85;
            const textCenterX =
              el.type === 'queue'
                ? (el.width - Math.min(18, el.width * 0.14)) / 2
                : el.width / 2;

            return (
              <g
                key={el.id}
                data-element-id={el.id}
                data-element-type={el.type}
                transform={transform}
                filter={el.type !== 'text' ? 'url(#koboyo-shape-shadow)' : undefined}
              >
                {paths.map((p, idx) => (
                  <path
                    key={idx}
                    d={p.d}
                    stroke={p.stroke}
                    strokeWidth={p.strokeWidth}
                    fill={p.fill}
                    strokeDasharray={p.strokeDasharray}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {!isEditing && el.text && (
                  <text
                    x={textCenterX}
                    y={textStartY}
                    textAnchor="middle"
                    fill={stroke}
                    fontFamily={el.fontFamily}
                    fontSize={el.fontSize}
                    style={{ userSelect: 'none' }}
                  >
                    {textLines.map((line, i) => (
                      <tspan key={i} x={textCenterX} y={textStartY + i * lineHeight}>
                        {line || ' '}
                      </tspan>
                    ))}
                  </text>
                )}
              </g>
            );
          })}

          {/* Snap target highlight when drawing connectors */}
          {snapTargetId && elementsMap.get(snapTargetId) && (
            (() => {
              const target = elementsMap.get(snapTargetId)!;
              return (
                <rect
                  data-export-ignore="true"
                  x={target.x - 6}
                  y={target.y - 6}
                  width={target.width + 12}
                  height={target.height + 12}
                  rx={8}
                  fill="none"
                  stroke={tokens.selection}
                  strokeWidth={2 / viewport.zoom}
                  strokeDasharray={`${5 / viewport.zoom} ${4 / viewport.zoom}`}
                />
              );
            })()
          )}

          {/* Selection Overlay */}
          {singleSelected && singleSelected.type === 'connector' && (
            (() => {
              const { start, end } = getConnectorEndpoints(singleSelected, elementsMap);
              const r = 5.5 / viewport.zoom;
              return (
                <g data-export-ignore="true">
                  <circle
                    cx={start.x}
                    cy={start.y}
                    r={r}
                    fill="#FFFFFF"
                    stroke={tokens.selection}
                    strokeWidth={2 / viewport.zoom}
                    className="cursor-move"
                    data-target-id={singleSelected.id}
                    data-connector-endpoint="start"
                  />
                  <circle
                    cx={end.x}
                    cy={end.y}
                    r={r}
                    fill="#FFFFFF"
                    stroke={tokens.selection}
                    strokeWidth={2 / viewport.zoom}
                    className="cursor-move"
                    data-target-id={singleSelected.id}
                    data-connector-endpoint="end"
                  />
                </g>
              );
            })()
          )}

          {singleSelected && singleSelected.type !== 'connector' && (
            (() => {
              const b = getElementBounds(singleSelected);
              const pad = 5 / viewport.zoom;
              const hs = 8 / viewport.zoom;
              const cx = b.x + b.width / 2;
              const cy = b.y + b.height / 2;
              const deg = ((singleSelected.angle || 0) * 180) / Math.PI;
              const handles: { id: ResizeHandle; hx: number; hy: number; cursor: string }[] = [
                { id: 'nw', hx: b.x - pad, hy: b.y - pad, cursor: 'nwse-resize' },
                { id: 'n', hx: cx, hy: b.y - pad, cursor: 'ns-resize' },
                { id: 'ne', hx: b.x + b.width + pad, hy: b.y - pad, cursor: 'nesw-resize' },
                { id: 'e', hx: b.x + b.width + pad, hy: cy, cursor: 'ew-resize' },
                { id: 'se', hx: b.x + b.width + pad, hy: b.y + b.height + pad, cursor: 'nwse-resize' },
                { id: 's', hx: cx, hy: b.y + b.height + pad, cursor: 'ns-resize' },
                { id: 'sw', hx: b.x - pad, hy: b.y + b.height + pad, cursor: 'nesw-resize' },
                { id: 'w', hx: b.x - pad, hy: cy, cursor: 'ew-resize' },
              ];
              const rotY = b.y - pad - 24 / viewport.zoom;

              return (
                <g data-export-ignore="true" transform={`rotate(${deg}, ${cx}, ${cy})`}>
                  <rect
                    x={b.x - pad}
                    y={b.y - pad}
                    width={b.width + pad * 2}
                    height={b.height + pad * 2}
                    fill="none"
                    stroke={tokens.selection}
                    strokeWidth={1.5 / viewport.zoom}
                    pointerEvents="none"
                  />
                  {singleSelected.type !== 'freehand' && (
                    <>
                      <line
                        x1={cx}
                        y1={b.y - pad}
                        x2={cx}
                        y2={rotY}
                        stroke={tokens.selection}
                        strokeWidth={1.5 / viewport.zoom}
                      />
                      <circle
                        cx={cx}
                        cy={rotY}
                        r={5.5 / viewport.zoom}
                        fill="#FFFFFF"
                        stroke={tokens.selection}
                        strokeWidth={1.8 / viewport.zoom}
                        className="cursor-grab"
                        data-target-id={singleSelected.id}
                        data-rotate-handle="true"
                      />
                      {handles.map((h) => (
                        <rect
                          key={h.id}
                          x={h.hx - hs / 2}
                          y={h.hy - hs / 2}
                          width={hs}
                          height={hs}
                          rx={2 / viewport.zoom}
                          fill="#FFFFFF"
                          stroke={tokens.selection}
                          strokeWidth={1.6 / viewport.zoom}
                          style={{ cursor: h.cursor }}
                          data-target-id={singleSelected.id}
                          data-resize-handle={h.id}
                        />
                      ))}
                    </>
                  )}
                </g>
              );
            })()
          )}

          {groupBounds && (
            <g data-export-ignore="true">
              {selectedElements.map((el) => {
                const b = getElementBounds(el);
                return (
                  <rect
                    key={`sel_${el.id}`}
                    x={b.x - 3 / viewport.zoom}
                    y={b.y - 3 / viewport.zoom}
                    width={b.width + 6 / viewport.zoom}
                    height={b.height + 6 / viewport.zoom}
                    fill="none"
                    stroke={tokens.groupSelection}
                    strokeWidth={1 / viewport.zoom}
                    strokeDasharray={`${4 / viewport.zoom} ${3 / viewport.zoom}`}
                    pointerEvents="none"
                  />
                );
              })}
              <rect
                x={groupBounds.x - 7 / viewport.zoom}
                y={groupBounds.y - 7 / viewport.zoom}
                width={groupBounds.width + 14 / viewport.zoom}
                height={groupBounds.height + 14 / viewport.zoom}
                fill="none"
                stroke={tokens.groupSelection}
                strokeWidth={1.75 / viewport.zoom}
                pointerEvents="none"
              />
            </g>
          )}

          {/* Marquee Selection Box */}
          {marqueeBox && (
            <rect
              data-export-ignore="true"
              x={marqueeBox.x}
              y={marqueeBox.y}
              width={marqueeBox.width}
              height={marqueeBox.height}
              fill={`${tokens.selection}1A`}
              stroke={tokens.selection}
              strokeWidth={1.25 / viewport.zoom}
            />
          )}

          {/* Laser Pointer Fading Red Trail */}
          {laserState.trail.length > 1 && (
            <g data-export-ignore="true" pointerEvents="none">
              {laserState.trail.slice(1).map((pt, i) => {
                const prev = laserState.trail[i];
                const age = Math.min(1, (laserState.now - pt.t) / 850);
                const alpha = Math.max(0, 1 - age);
                return (
                  <line
                    key={`${pt.t}_${i}`}
                    x1={prev.x}
                    y1={prev.y}
                    x2={pt.x}
                    y2={pt.y}
                    stroke="#EF4444"
                    strokeOpacity={alpha}
                    strokeWidth={(5.5 * alpha + 1.5) / viewport.zoom}
                    strokeLinecap="round"
                  />
                );
              })}
              <circle
                cx={laserState.trail[laserState.trail.length - 1].x}
                cy={laserState.trail[laserState.trail.length - 1].y}
                r={5 / viewport.zoom}
                fill="#EF4444"
              />
            </g>
          )}
        </g>
      </svg>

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
          onCommit={commitInlineText}
        />
      )}
    </div>
  );
}
