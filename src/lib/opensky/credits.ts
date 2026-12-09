import { bboxAreaSquareDegrees, isValidBBox } from '../geo';
import type { BBox } from '../types';

/**
 * OpenSky prices /states/all by the area of the queried bounding box in
 * square degrees: up to 25 costs 1 credit, up to 100 costs 2, up to 400
 * costs 3, and anything larger (or a global query) costs 4.
 */
export function stateCreditCost(bbox: BBox | null): 1 | 2 | 3 | 4 {
  if (bbox === null) return 4;
  const area = bboxAreaSquareDegrees(bbox);
  if (area <= 25) return 1;
  if (area <= 100) return 2;
  if (area <= 400) return 3;
  return 4;
}

/** Boxes larger than this are not worth querying separately: go global. */
const GLOBAL_THRESHOLD_SQUARE_DEGREES = 3_000;

function snapDown(value: number, step: number): number {
  return Math.floor(value / step) * step;
}

function snapUp(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

/**
 * Turns a viewport box into the box we actually query upstream.
 *
 * - Invalid or antimeridian-crossing boxes become a global query (null).
 * - Very large boxes become a global query: they cost the same 4 credits
 *   and a global answer can be shared with every other visitor.
 * - Everything else is snapped outward to a coarse grid so that nearby
 *   viewports hit the same server cache entry instead of each spending
 *   credits. The grid is fine (1 degree) for small boxes so snapping does
 *   not push a cheap query into a more expensive tier.
 */
export function normalizeQueryBBox(bbox: BBox | null): BBox | null {
  if (bbox === null || !isValidBBox(bbox)) return null;
  if (bboxAreaSquareDegrees(bbox) > GLOBAL_THRESHOLD_SQUARE_DEGREES) return null;

  const span = Math.max(bbox.lamax - bbox.lamin, bbox.lomax - bbox.lomin);
  const step = span <= 12 ? 1 : 5;

  const snapped: BBox = {
    lamin: Math.max(-90, snapDown(bbox.lamin, step)),
    lamax: Math.min(90, snapUp(bbox.lamax, step)),
    lomin: Math.max(-180, snapDown(bbox.lomin, step)),
    lomax: Math.min(180, snapUp(bbox.lomax, step)),
  };

  if (!isValidBBox(snapped)) return null;
  if (bboxAreaSquareDegrees(snapped) > GLOBAL_THRESHOLD_SQUARE_DEGREES) return null;
  return snapped;
}

/** Stable cache key for a query box. */
export function bboxKey(bbox: BBox | null): string {
  if (bbox === null) return 'global';
  return `${bbox.lamin},${bbox.lomin},${bbox.lamax},${bbox.lomax}`;
}
