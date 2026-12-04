// PLA tree (organic) supports for the Support Test part: an authored data list, and the shape each
// entry turns into. Pure TypeScript. Print-local cm (see core/part.ts).
// Each tree: a round footprint on the build plate, a light-grey trunk up to a split point, thinner
// branches from the split to magenta contact tips touching the arm's 20 x 20 mm underside.
// The dense group of short branches sits at the pillar junction (the inner corner): its tips touch
// the underside right at the corner and the pillar's visible inner face, so it is the careful step.
import type { Vec3 } from './vec';
import { PART } from './part';

/** Where a branch touches the part: on the underside at (x, z), or on the pillar's inner face at (y, z). */
export type TipSpec = { under: { x: number; z: number } } | { face: { y: number; z: number } };

export type SupportTree = {
  id: string;
  step: number;                   // removal step (1..5) this tree comes off in
  tips: TipSpec[];
  foot: { x: number; z: number }; // footprint centre on the plate
  splitBelowTipsCm?: number;       // trunk splits this far below the lowest tip (default 0.5)
};

export type TreeShape = { id: string; step: number; foot: Vec3; split: Vec3; tips: Vec3[] };

export const FOOTPRINT_RADIUS_CM = 0.2;
export const TRUNK_RADIUS_CM = 0.07;
export const BRANCH_RADIUS_CM = 0.035;
export const TIP_RADIUS_CM = 0.05;

const u = (x: number, z: number): TipSpec => ({ under: { x, z } });
const f = (y: number, z: number): TipSpec => ({ face: { y, z } });

export const SUPPORT_TREES: SupportTree[] = [
  // 1: outer trees at the free edge of the arm (easy to reach, frees up access)
  { id: 't1', step: 1, foot: { x: 1.2, z: -0.6 }, tips: [u(1.3, -0.8), u(1.3, -0.4)] },
  { id: 't2', step: 1, foot: { x: 1.2, z: 0.6 }, tips: [u(1.3, 0.4), u(1.3, 0.8)] },
  // 2-3: the remaining trees, from the free edge toward the pillar
  { id: 't3', step: 2, foot: { x: 0.75, z: -0.6 }, tips: [u(0.75, -0.85), u(0.75, -0.35)] },
  { id: 't4', step: 2, foot: { x: 0.75, z: 0.6 }, tips: [u(0.75, 0.35), u(0.75, 0.85)] },
  { id: 't5', step: 3, foot: { x: 0.25, z: -0.6 }, tips: [u(0.25, -0.85), u(0.25, -0.35)] },
  { id: 't6', step: 3, foot: { x: 0.25, z: 0.6 }, tips: [u(0.25, 0.35), u(0.25, 0.85)] },
  // 4: branches under the middle of the underside (one tree, split low)
  { id: 't7', step: 4, foot: { x: 0.5, z: 0 }, splitBelowTipsCm: 0.9,
    tips: [u(0.2, 0), u(0.8, 0), u(0.5, -0.2), u(0.5, 0.2)] },
  // 5: the dense group of short branches at the pillar junction (touches the visible inner face: careful)
  { id: 't8', step: 5, foot: { x: -0.25, z: -0.75 }, splitBelowTipsCm: 0.25, tips: [u(-0.42, -0.75), f(1.3, -0.75)] },
  { id: 't9', step: 5, foot: { x: -0.25, z: -0.25 }, splitBelowTipsCm: 0.25, tips: [u(-0.42, -0.25), f(1.3, -0.25)] },
  { id: 't10', step: 5, foot: { x: -0.25, z: 0.25 }, splitBelowTipsCm: 0.25, tips: [u(-0.42, 0.25), f(1.3, 0.25)] },
  { id: 't11', step: 5, foot: { x: -0.25, z: 0.75 }, splitBelowTipsCm: 0.25, tips: [u(-0.42, 0.75), f(1.3, 0.75)] },
];

/** The contact point (centre of the tip sphere, which just touches the surface). */
export function tipPoint(t: TipSpec): Vec3 {
  if ('under' in t) return { x: t.under.x, y: PART.undersideY - TIP_RADIUS_CM, z: t.under.z };
  return { x: PART.arm.minX + TIP_RADIUS_CM, y: t.face.y, z: t.face.z };
}

export function treeShape(t: SupportTree): TreeShape {
  const tips = t.tips.map(tipPoint);
  const lowest = Math.min(...tips.map(p => p.y));
  const splitY = Math.max(0.2, lowest - (t.splitBelowTipsCm ?? 0.5));
  return { id: t.id, step: t.step, foot: { x: t.foot.x, y: 0, z: t.foot.z }, split: { x: t.foot.x, y: splitY, z: t.foot.z }, tips };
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

const STEP_HOW_TO: Record<number, string> = { 1: HOW_TO_TWIST, 2: HOW_TO_TWIST, 3: HOW_TO_TWIST, 4: HOW_TO_SNIP, 5: HOW_TO_CAREFUL };
const STEP_TITLE: Record<number, string> = {
  1: 'Outer trees at the free edge',
  2: 'Next trees toward the pillar',
  3: 'Last trees before the pillar',
  4: 'Branches under the middle',
  5: 'Dense group at the pillar junction',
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
