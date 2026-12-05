// The Preview & Fit model: the user's perfume shelf (exports/perfume_shelf.stl, 6,348 triangles).
// Pure TypeScript. Sizes come from tools/stlToGlb.mjs, which puts the shelf in its use position:
// floor plate down (bottles stand on it), back panel toward the wall (-Z), front lip toward the user,
// the 174 mm length running along the wall (X).
import type { SizeMm } from './printFit';

/** Lens axes in mm: w along the wall (X), h up (Y), d out from the wall (Z). */
export const SHELF_SIZE_MM: SizeMm = { w: 174.25, h: 59.5, d: 63.75 };

/** The two stand-in niches on the wall: one a little too narrow, one that fits. */
export const NICHE_TIGHT_MM = 170;
export const NICHE_ROOMY_MM = 185;
