// The Last Print — shelf catalog. Pure TypeScript: no Lens Studio APIs.
// Sizes are the true printed size in millimetres (W = x, H = y, D = z, print-local).
import type { Vec3 } from './vec';

export type PrintSupport = {
  id: string;
  /** Centre of the support in print-local cm (origin = centre of the base, y up). */
  pos: Vec3;
  /** Safe removal order, 1 = first. Sturdy supports first, ones touching the fragile feature last. */
  order: number;
  /** One-line how-to shown while this is the current step. */
  howTo: string;
  touchesFragile: boolean;
};

export type PrintModel = {
  id: string;
  name: string;
  sizeMm: { w: number; h: number; d: number };
  printTime: string;
  isDemo: boolean;
  /** Only the demo print carries supports and a fragile feature. */
  supports: PrintSupport[];
  fragile: { label: string; center: Vec3; note: string } | null;
};

// Demo print: a small wall bracket with a lip (overhang, needs supports) and a thin hook (delicate).
// Support layout is a first guess; replace it with the real slicer layout when the screenshot arrives.
export const DEMO_SUPPORTS: PrintSupport[] = [
  { id: 's1', order: 1, touchesFragile: false, pos: { x: -2.2, y: 2.6, z: 1.4 },
    howTo: 'Snap off the left lip support with pliers, pulling down' },
  { id: 's2', order: 2, touchesFragile: false, pos: { x: 2.2, y: 2.6, z: 1.4 },
    howTo: 'Snap off the right lip support with pliers, pulling down' },
  { id: 's3', order: 3, touchesFragile: false, pos: { x: 1.2, y: 2.6, z: 1.9 }, // clear of the hook tip
    howTo: 'Cut the front lip support at the base with flush cutters' },
  { id: 's4', order: 4, touchesFragile: false, pos: { x: -1.2, y: 2.3, z: 0.7 }, // under the lip gusset
    howTo: 'Peel the support under the lip gusset away from the back plate' },
  { id: 's5', order: 5, touchesFragile: true, pos: { x: -0.5, y: 1.2, z: 1.6 },
    howTo: 'Cut at the base with flush cutters, twist away from the hook' },
  { id: 's6', order: 6, touchesFragile: true, pos: { x: 0.5, y: 1.2, z: 1.6 },
    howTo: 'Hold the hook, then cut the last support at its base' },
];

export const PRINTS: PrintModel[] = [
  {
    id: 'bracket', name: 'Wall bracket', sizeMm: { w: 60, h: 72, d: 28 }, printTime: '1 h 40 min',
    isDemo: true, supports: DEMO_SUPPORTS,
    fragile: { label: 'hook', center: { x: 0, y: 1.6, z: 1.8 }, note: 'Careful: thin hook' },
  },
  {
    id: 'vase', name: 'Small vase', sizeMm: { w: 55, h: 80, d: 55 }, printTime: '2 h 10 min',
    isDemo: false, supports: [], fragile: null,
  },
  {
    id: 'stand', name: 'Phone stand', sizeMm: { w: 70, h: 85, d: 75 }, printTime: '2 h 30 min',
    isDemo: false, supports: [], fragile: null,
  },
];

export function getPrint(id: string): PrintModel | null {
  return PRINTS.find(p => p.id === id) ?? null;
}

export function demoPrint(): PrintModel {
  return PRINTS.find(p => p.isDemo) as PrintModel;
}

/** "60 × 72 × 28 mm" at the given scale (1 = true size). */
export function sizeLabel(p: PrintModel, scale = 1): string {
  const f = (n: number) => (Math.round(n * scale * 10) / 10).toString();
  return `${f(p.sizeMm.w)} × ${f(p.sizeMm.h)} × ${f(p.sizeMm.d)} mm`;
}

export function scaleLabel(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
