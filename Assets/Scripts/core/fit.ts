// Fit verdict: does the hook opening fit the measured real-world gap?
import type { Vec3 } from './twin';

export type FitKind = 'tight' | 'fits' | 'loose' | 'remeasure';
export type FitVerdict = { kind: FitKind; diffMm: number; text: string };

const MIN_GAP_MM = 2;
const MAX_GAP_MM = 200;
const MAX_SNUG_CLEARANCE_MM = 1.0;

const round1 = (n: number): number => {
  const r = Math.round(n * 10) / 10;
  return r === 0 ? 0 : r; // avoid -0
};
const mm = (n: number): string => `${n.toFixed(1)} mm`;

/** Distance between two pinch points (cm, world space) in millimetres, 1 decimal. */
export function measureGapMm(a: Vec3, b: Vec3): number {
  const d = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
  return round1(d * 10);
}

/** learnedOffsetMm: how much smaller this printer prints openings than designed. */
export function fitVerdict(openingMm: number, gapMm: number, learnedOffsetMm = 0): FitVerdict {
  if (gapMm < MIN_GAP_MM || gapMm > MAX_GAP_MM) {
    return { kind: 'remeasure', diffMm: 0, text: 'Measure again' };
  }
  const diff = round1(openingMm - learnedOffsetMm - gapMm);
  const head = `Opening ${mm(openingMm)} · edge ${mm(gapMm)} · `;
  if (diff < 0) return { kind: 'tight', diffMm: diff, text: `${head}${mm(-diff)} too tight` };
  if (diff <= MAX_SNUG_CLEARANCE_MM) return { kind: 'fits', diffMm: diff, text: `${head}fits` };
  return { kind: 'loose', diffMm: diff, text: `${head}${mm(diff)} too loose` };
}
