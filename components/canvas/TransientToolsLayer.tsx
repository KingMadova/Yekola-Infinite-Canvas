'use client';

import React from 'react';
import { Point, THEME_TOKENS, ThemeMode, ViewportState } from '@/lib/types';

export interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface TransientToolsLayerProps {
  marqueeBox: { x: number; y: number; width: number; height: number } | null;
  lassoPoints: Point[];
  laserState: { trail: LaserPoint[]; now: number };
  theme: ThemeMode;
  zoom: ViewportState['zoom'];
}

export const TransientToolsLayer = React.memo(function TransientToolsLayer({
  marqueeBox,
  lassoPoints,
  laserState,
  theme,
  zoom,
}: TransientToolsLayerProps) {
  const tokens = THEME_TOKENS[theme];

  return (
    <g data-layer="transient-tools" data-export-ignore="true" pointerEvents="none">
      {marqueeBox && (
        <rect
          x={marqueeBox.x}
          y={marqueeBox.y}
          width={marqueeBox.width}
          height={marqueeBox.height}
          fill={`${tokens.selection}1A`}
          stroke={tokens.selection}
          strokeWidth={1.25 / zoom}
        />
      )}

      {lassoPoints.length > 1 && (
        <polygon
          data-lasso-preview="true"
          points={lassoPoints.map((point) => `${point.x},${point.y}`).join(' ')}
          fill={`${tokens.selection}18`}
          stroke={tokens.selection}
          strokeWidth={1.5 / zoom}
          strokeDasharray={`${5 / zoom} ${4 / zoom}`}
          strokeLinejoin="round"
        />
      )}

      {laserState.trail.length > 1 && (
        <g>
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
                strokeWidth={(5.5 * alpha + 1.5) / zoom}
                strokeLinecap="round"
              />
            );
          })}
          <circle
            cx={laserState.trail[laserState.trail.length - 1].x}
            cy={laserState.trail[laserState.trail.length - 1].y}
            r={5 / zoom}
            fill="#EF4444"
          />
        </g>
      )}
    </g>
  );
});
