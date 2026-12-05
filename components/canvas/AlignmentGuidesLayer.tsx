'use client';

import React from 'react';
import type { AlignmentGuide } from '@/lib/alignmentGuides';

interface AlignmentGuidesLayerProps {
  guides: AlignmentGuide[];
  zoom: number;
}

/** Temporary magnetic alignment feedback; deliberately excluded from exports. */
export const AlignmentGuidesLayer = React.memo(function AlignmentGuidesLayer({
  guides,
  zoom,
}: AlignmentGuidesLayerProps) {
  if (guides.length === 0) return null;

  const safeZoom = Math.max(0.01, zoom);
  const strokeWidth = 1.25 / safeZoom;
  const dash = (4 / safeZoom) + ' ' + (4 / safeZoom);

  return (
    <g data-layer="alignment-guides" data-export-ignore="true" pointerEvents="none">
      {guides.map((guide, index) => (
        <line
          key={guide.axis + '-' + guide.position + '-' + index}
          x1={guide.axis === 'vertical' ? guide.position : guide.start}
          y1={guide.axis === 'vertical' ? guide.start : guide.position}
          x2={guide.axis === 'vertical' ? guide.position : guide.end}
          y2={guide.axis === 'vertical' ? guide.end : guide.position}
          stroke="#4DA1FF"
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
          strokeLinecap="round"
          opacity={0.95}
        />
      ))}
    </g>
  );
});
