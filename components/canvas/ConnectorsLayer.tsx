'use client';

import React from 'react';
import { CanvasElement, THEME_TOKENS, ThemeMode } from '@/lib/types';
import { ConnectorElementItem } from './ElementRenderer';

interface ConnectorsLayerProps {
  elements: CanvasElement[];
  elementsMap: Map<string, CanvasElement>;
  theme: ThemeMode;
  editingId: string | null;
}

export const ConnectorsLayer = React.memo(function ConnectorsLayer({
  elements,
  elementsMap,
  theme,
  editingId,
}: ConnectorsLayerProps) {
  const canvasBg = THEME_TOKENS[theme].canvasBg;

  return (
    <g data-layer="connectors">
      {elements.map((el) => {
        if (el.type !== 'connector') return null;
        return (
          <ConnectorElementItem
            key={el.id}
            element={el}
            startTarget={el.startBindingId ? elementsMap.get(el.startBindingId) : undefined}
            endTarget={el.endBindingId ? elementsMap.get(el.endBindingId) : undefined}
            theme={theme}
            canvasBg={canvasBg}
            isEditing={el.id === editingId}
          />
        );
      })}
    </g>
  );
});
