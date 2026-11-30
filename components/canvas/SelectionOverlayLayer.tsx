'use client';

import React from 'react';
import {
  getConnectorEndpoints,
  getEdgeAnchorPoint,
  getElementBounds,
  getGroupBounds,
  ResizeHandle,
} from '@/lib/geometry';
import { CanvasElement, THEME_TOKENS, ThemeMode, ViewportState } from '@/lib/types';

interface SelectionOverlayLayerProps {
  selectedElements: CanvasElement[];
  elementsMap: Map<string, CanvasElement>;
  snapTargetId: string | null;
  hoveredElement: CanvasElement | null;
  showAnchorPreview: boolean;
  theme: ThemeMode;
  zoom: ViewportState['zoom'];
}

export const SelectionOverlayLayer = React.memo(function SelectionOverlayLayer({
  selectedElements,
  elementsMap,
  snapTargetId,
  hoveredElement,
  showAnchorPreview,
  theme,
  zoom,
}: SelectionOverlayLayerProps) {
  const tokens = THEME_TOKENS[theme];
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const groupBounds = selectedElements.length > 1 ? getGroupBounds(selectedElements) : null;
  const snapTarget = snapTargetId ? elementsMap.get(snapTargetId) : undefined;

  return (
    <g data-layer="selection-overlay" data-export-ignore="true">
      {showAnchorPreview && hoveredElement && hoveredElement.type !== 'connector' && (() => {
        const cx = hoveredElement.x + hoveredElement.width / 2;
        const cy = hoveredElement.y + hoveredElement.height / 2;
        const reach = Math.max(hoveredElement.width, hoveredElement.height) + 80;
        const anchors = [
          { id: 'north', toward: { x: cx, y: cy - reach } },
          { id: 'east', toward: { x: cx + reach, y: cy } },
          { id: 'south', toward: { x: cx, y: cy + reach } },
          { id: 'west', toward: { x: cx - reach, y: cy } },
        ].map((item) => ({
          id: item.id,
          point: getNamedAnchorPoint(hoveredElement, item.id),
        }));
        return (
          <g data-anchor-preview={hoveredElement.id} pointerEvents="none">
            {anchors.map(({ id, point }) => (
              <g key={id} data-anchor-id={id}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={7 / zoom}
                  fill="#FFFFFF"
                  stroke={tokens.selection}
                  strokeWidth={1.8 / zoom}
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={2.4 / zoom}
                  fill={tokens.selection}
                />
              </g>
            ))}
          </g>
        );
      })()}

      {snapTarget && (
        <rect
          x={snapTarget.x - 6}
          y={snapTarget.y - 6}
          width={snapTarget.width + 12}
          height={snapTarget.height + 12}
          rx={8}
          fill="none"
          stroke={tokens.selection}
          strokeWidth={2 / zoom}
          strokeDasharray={`${5 / zoom} ${4 / zoom}`}
        />
      )}

      {singleSelected && singleSelected.type === 'connector' && (() => {
        const { start, end } = getConnectorEndpoints(singleSelected, elementsMap);
        const r = 5.5 / zoom;
        return (
          <g>
            <circle
              cx={start.x}
              cy={start.y}
              r={r}
              fill="#FFFFFF"
              stroke={tokens.selection}
              strokeWidth={2 / zoom}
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
              strokeWidth={2 / zoom}
              className="cursor-move"
              data-target-id={singleSelected.id}
              data-connector-endpoint="end"
            />
            {(singleSelected.connectorPoints ?? []).map((point, index) => (
              <circle
                key={`waypoint-${index}`}
                cx={point.x}
                cy={point.y}
                r={r * 0.9}
                fill={tokens.selection}
                stroke="#FFFFFF"
                strokeWidth={1.5 / zoom}
                className="cursor-move"
                data-target-id={singleSelected.id}
                data-connector-waypoint-index={index}
              />
            ))}
          </g>
        );
      })()}

      {singleSelected && singleSelected.type !== 'connector' && (() => {
        const b = getElementBounds(singleSelected);
        const pad = 5 / zoom;
        const hs = 8 / zoom;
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
        const rotY = b.y - pad - 24 / zoom;

        return (
          <g transform={`rotate(${deg}, ${cx}, ${cy})`}>
            <rect
              x={b.x - pad}
              y={b.y - pad}
              width={b.width + pad * 2}
              height={b.height + pad * 2}
              fill="none"
              stroke={tokens.selection}
              strokeWidth={1.5 / zoom}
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
                  strokeWidth={1.5 / zoom}
                />
                <circle
                  cx={cx}
                  cy={rotY}
                  r={5.5 / zoom}
                  fill="#FFFFFF"
                  stroke={tokens.selection}
                  strokeWidth={1.8 / zoom}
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
                    rx={2 / zoom}
                    fill="#FFFFFF"
                    stroke={tokens.selection}
                    strokeWidth={1.6 / zoom}
                    style={{ cursor: h.cursor }}
                    data-target-id={singleSelected.id}
                    data-resize-handle={h.id}
                  />
                ))}
              </>
            )}
          </g>
        );
      })()}

      {groupBounds && (
        <g>
          {selectedElements.map((el) => {
            const b = getElementBounds(el);
            return (
              <rect
                key={`sel_${el.id}`}
                x={b.x - 3 / zoom}
                y={b.y - 3 / zoom}
                width={b.width + 6 / zoom}
                height={b.height + 6 / zoom}
                fill="none"
                stroke={tokens.groupSelection}
                strokeWidth={1 / zoom}
                strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                pointerEvents="none"
              />
            );
          })}
          <rect
            x={groupBounds.x - 7 / zoom}
            y={groupBounds.y - 7 / zoom}
            width={groupBounds.width + 14 / zoom}
            height={groupBounds.height + 14 / zoom}
            fill="none"
            stroke={tokens.groupSelection}
            strokeWidth={1.75 / zoom}
            pointerEvents="none"
          />
        </g>
      )}
    </g>
  );
});
