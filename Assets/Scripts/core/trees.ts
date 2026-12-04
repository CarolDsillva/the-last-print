// PLA tree (organic) supports for the tube: an authored data list (first guess, to be updated from
// the learner's slicer screenshot), and the shape each entry turns into. Pure TypeScript.
// Each tree: a round footprint on the build plate, a light-grey trunk up to a split point, thinner
// branches from the split to magenta contact tips on the tube's underside. Print-local cm.
import type { Vec3 } from './vec';
import { undersideAt, lowCapAt, TUBE } from './tube';

/** Where a branch touches the tube: on the underside at arc angle `deg`, or on the low-end cap. */
export type TipSpec = { under: number; phi?: number } | { cap: number; frac: number };

export type SupportTree = {
  id: string;
  step: number;                   // removal step (1..6) this tree comes off in
  tips: TipSpec[];
  foot?: { x: number; z: number }; // footprint centre; default: under the tips
  splitBelowTipsCm?: number;       // trunk splits this far below the lowest tip (default 1.0)
};

export type TreeShape = { id: string; step: number; foot: Vec3; split: Vec3; tips: Vec3[] };

export const FOOTPRINT_RADIUS_CM = 0.35;
export const TRUNK_RADIUS_CM = 0.12;
export const BRANCH_RADIUS_CM = 0.06;
export const TIP_RADIUS_CM = 0.09;

export const SUPPORT_TREES: SupportTree[] = [
  // 1: outer trees on the high end (easy to reach, frees up access)
  { id: 't1', step: 1, tips: [{ under: 22, phi: -35 }, { under: 30, phi: -35 }], foot: { x: 3.1, z: -0.45 } },
  { id: 't2', step: 1, tips: [{ under: 22, phi: 35 }, { under: 30, phi: 35 }], foot: { x: 3.1, z: 0.45 } },
  // 2-4: the remaining trees, from the high end toward the low end
  { id: 't3', step: 2, tips: [{ under: 44, phi: -30 }, { under: 44, phi: 30 }, { under: 54 }] },
  { id: 't4', step: 3, tips: [{ under: 122, phi: -30 }, { under: 122, phi: 30 }, { under: 132 }] },
  { id: 't5', step: 4, tips: [{ under: 148, phi: -30 }, { under: 148, phi: 30 }, { under: 158 }] },
  // 5: branches under the underside of the curve (one tall tree under the top)
  { id: 't6', step: 5, tips: [{ under: 72 }, { under: 90, phi: -35 }, { under: 90, phi: 35 }, { under: 108 }],
    splitBelowTipsCm: 1.6 },
  // 6: the dense group of short branches under the low end (touches a visible surface: careful)
  { id: 't7', step: 6, tips: [{ cap: 0, frac: 0.6 }], splitBelowTipsCm: 0.35 },
  { id: 't8', step: 6, tips: [{ cap: 90, frac: 0.6 }], splitBelowTipsCm: 0.35 },
  { id: 't9', step: 6, tips: [{ cap: 180, frac: 0.6 }], splitBelowTipsCm: 0.35 },
  { id: 't10', step: 6, tips: [{ cap: 270, frac: 0.6 }], splitBelowTipsCm: 0.35 },
  { id: 't11', step: 6, tips: [{ cap: 0, frac: 0 }, { under: 178 }], splitBelowTipsCm: 0.35 },
];

export function tipPoint(t: TipSpec): Vec3 {
  return 'cap' in t ? lowCapAt(t.cap, t.frac) : undersideAt(t.under, t.phi ?? 0);
}

export function treeShape(t: SupportTree): TreeShape {
  const tips = t.tips.map(tipPoint);
  const fx = t.foot ? t.foot.x : tips.reduce((s, p) => s + p.x, 0) / tips.length;
  const fz = t.foot ? t.foot.z : tips.reduce((s, p) => s + p.z, 0) / tips.length;
  const lowest = Math.min(...tips.map(p => p.y));
  const splitY = Math.max(0.2, lowest - (t.splitBelowTipsCm ?? 1.0));
  return { id: t.id, step: t.step, foot: { x: fx, y: 0, z: fz }, split: { x: fx, y: splitY, z: fz }, tips };
}

export function treeShapes(trees: SupportTree[] = SUPPORT_TREES): TreeShape[] {
  return trees.map(treeShape);
}

/** Every contact point (for the Contact points layer). */
export function contactPoints(trees: SupportTree[] = SUPPORT_TREES): { id: string; p: Vec3 }[] {
  return trees.flatMap(t => t.tips.map(tip => ({ id: t.id, p: tipPoint(tip) })));
}

// ---- the removal guide's steps ----

export type RemovalStep = { n: number; title: string; howTo: string; careful: boolean; trees: string[] };

export const HOW_TO_TWIST = "Grip the trunk low with pliers and twist. Don't pull straight up.";
export const HOW_TO_SNIP = 'Snip stubborn tips with flush cutters, close to the print.';
export const HOW_TO_CAREFUL = 'Go slowly here. Support the print with your other hand.';
export const PRE_STEP_TEXT = 'Let the print cool fully first: PLA supports come off cleaner cold.';
export const FINISH_TEXT = 'All supports off. Clean the marks with a deburring tool or 220-grit sandpaper. ' +
  'A quick pass with a heat gun removes white stress marks.';

const STEP_HOW_TO: Record<number, string> = { 1: HOW_TO_TWIST, 2: HOW_TO_TWIST, 3: HOW_TO_TWIST, 4: HOW_TO_TWIST, 5: HOW_TO_SNIP, 6: HOW_TO_CAREFUL };
const STEP_TITLE: Record<number, string> = {
  1: 'Outer trees on the high end',
  2: 'Next tree toward the low end',
  3: 'Next tree toward the low end',
  4: 'Last tree before the low end',
  5: 'Branches under the curve',
  6: 'Dense group under the low end',
};

export function removalSteps(trees: SupportTree[] = SUPPORT_TREES): RemovalStep[] {
  const ns = Array.from(new Set(trees.map(t => t.step))).sort((a, b) => a - b);
  const last = ns[ns.length - 1];
  return ns.map(n => ({
    n,
    title: STEP_TITLE[n] ?? `Step ${n}`,
    howTo: STEP_HOW_TO[n] ?? HOW_TO_TWIST,
    careful: n === last,
    trees: trees.filter(t => t.step === n).map(t => t.id),
  }));
}

/** The tube radius, re-exported for geometry consumers. */
export const TUBE_RADIUS_CM = TUBE.radiusCm;
