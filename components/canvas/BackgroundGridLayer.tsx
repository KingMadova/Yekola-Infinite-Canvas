'use client';

import React from 'react';
import { THEME_TOKENS, ThemeMode, ViewportState } from '@/lib/types';

interface BackgroundGridLayerProps {
  theme: ThemeMode;
  showGrid: boolean;
  viewport: ViewportState;
}

export const BackgroundGridLayer = React.memo(function BackgroundGridLayer({
  theme,
  showGrid,
  viewport,
}: BackgroundGridLayerProps) {
  const tokens = THEME_TOKENS[theme];
  const gridSpacing = 24 * viewport.zoom;
  const gridOffsetX = ((viewport.panX % gridSpacing) + gridSpacing) % gridSpacing;
  const gridOffsetY = ((viewport.panY % gridSpacing) + gridSpacing) % gridSpacing;
  const dotRadius = Math.max(0.9, Math.min(1.6, 1.25 * viewport.zoom));

  return (
    <>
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
    </>
  );
});
