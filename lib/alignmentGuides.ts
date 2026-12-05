import type { Bounds } from './geometry';

export interface AlignmentCandidate {
  id: string;
  bounds: Bounds;
}

export interface AlignmentGuide {
  axis: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface AlignmentResult {
  offsetX: number;
  offsetY: number;
  guides: AlignmentGuide[];
}

interface Match {
  delta: number;
  guide: AlignmentGuide;
}

/** Find the nearest edge/center alignments. Inputs use world-space coordinates. */
export function computeAlignmentGuides(
  movingBounds: Bounds,
  candidates: AlignmentCandidate[],
  tolerance: number
): AlignmentResult {
  const limit = Math.max(0, tolerance);
  const movingX = [movingBounds.x, movingBounds.x + movingBounds.width / 2, movingBounds.x + movingBounds.width];
  const movingY = [movingBounds.y, movingBounds.y + movingBounds.height / 2, movingBounds.y + movingBounds.height];

  let bestVertical: Match | null = null;
  let bestHorizontal: Match | null = null;

  for (const candidate of candidates) {
    const bounds = candidate.bounds;
    const candidateX = [bounds.x, bounds.x + bounds.width / 2, bounds.x + bounds.width];
    const candidateY = [bounds.y, bounds.y + bounds.height / 2, bounds.y + bounds.height];

    for (const movingAnchor of movingX) {
      for (const candidateAnchor of candidateX) {
        const delta = candidateAnchor - movingAnchor;
        if (Math.abs(delta) > limit) continue;
        if (!bestVertical || Math.abs(delta) < Math.abs(bestVertical.delta)) {
          bestVertical = {
            delta,
            guide: {
              axis: 'vertical',
              position: candidateAnchor,
              start: Math.min(movingBounds.y, bounds.y),
              end: Math.max(movingBounds.y + movingBounds.height, bounds.y + bounds.height),
            },
          };
        }
      }
    }

    for (const movingAnchor of movingY) {
      for (const candidateAnchor of candidateY) {
        const delta = candidateAnchor - movingAnchor;
        if (Math.abs(delta) > limit) continue;
        if (!bestHorizontal || Math.abs(delta) < Math.abs(bestHorizontal.delta)) {
          bestHorizontal = {
            delta,
            guide: {
              axis: 'horizontal',
              position: candidateAnchor,
              start: Math.min(movingBounds.x, bounds.x),
              end: Math.max(movingBounds.x + movingBounds.width, bounds.x + bounds.width),
            },
          };
        }
      }
    }
  }

  return {
    offsetX: bestVertical?.delta ?? 0,
    offsetY: bestHorizontal?.delta ?? 0,
    guides: [
      ...(bestVertical ? [bestVertical.guide] : []),
      ...(bestHorizontal ? [bestHorizontal.guide] : []),
    ],
  };
}
