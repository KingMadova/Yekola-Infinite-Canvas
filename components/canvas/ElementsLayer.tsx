'use client';

import React from 'react';
import { CanvasElement, ThemeMode } from '@/lib/types';
import { CanvasElementItem } from './ElementRenderer';

interface ElementsLayerProps {
  elements: CanvasElement[];
  theme: ThemeMode;
  editingId: string | null;
}

export const ElementsLayer = React.memo(function ElementsLayer({
  elements,
  theme,
  editingId,
}: ElementsLayerProps) {
  return (
    <g data-layer="elements">
      {elements.map((el) =>
        el.type === 'connector' ? null : (
          <CanvasElementItem
            key={el.id}
            element={el}
            theme={theme}
            isEditing={el.id === editingId}
          />
        )
      )}
    </g>
  );
});
