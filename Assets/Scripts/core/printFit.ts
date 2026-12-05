// Fit check: how wide is the print along a measured line, and does it fit?
// Pure TypeScript: no Lens Studio APIs. Quaternions are {x,y,z,w}, unit length.
import type { Vec3 } from './vec';
import { measureGapMm } from './fit';

export type Quat = { x: number; y: number; z: number; w: number };
export type SizeMm = { w: number; h: number; d: number };
export type FitColor = 'green' | 'amber' | 'red' | 'none';
export type PrintFit = { color: FitColor; printMm: number; spareMm: number; text: string };

export const TIGHT_UNDER_MM = 0.5;
const MIN_GAP_MM = 2;
const MAX_GAP_MM = 1000;

const r1 = (n: number): number => { const r = Math.round(n * 10) / 10; return r === 0 ? 0 : r; };
const f1 = (n: number): string => r1(n).toFixed(1);

export function rotate(q: Quat, v: Vec3): Vec3 {
  // v' = v + 2w(q×v) + 2(q×(q×v))
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

export function quatAxisAngle(axis: Vec3, deg: number): Quat {
  const len = Math.hypot(axis.x, axis.y, axis.z) || 1;
  const h = (deg * Math.PI) / 360;
  const s = Math.sin(h) / len;
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(h) };
}

export function quatMul(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

/** Width of the print's bounding box measured along direction `dir` (world), in mm. */
export function printExtentAlongMm(size: SizeMm, rot: Quat, scale: number, dir: Vec3): number {
  const len = Math.hypot(dir.x, dir.y, dir.z);
  if (len === 0) return 0;
  const u = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
  const ax = rotate(rot, { x: 1, y: 0, z: 0 });
  const ay = rotate(rot, { x: 0, y: 1, z: 0 });
  const az = rotate(rot, { x: 0, y: 0, z: 1 });
  const dot = (a: Vec3) => Math.abs(a.x * u.x + a.y * u.y + a.z * u.z);
  return r1(scale * (size.w * dot(ax) + size.h * dot(ay) + size.d * dot(az)));
}

const WORLD_UP: Vec3 = { x: 0, y: 1, z: 0 };

/** Verdict for the print measured between two pinched points a, b (world cm). */
/** allowTurn: suggest a quarter turn when it would fit (off for parts that only make sense one way up, like a wall shelf). */
export function checkFit(size: SizeMm, rot: Quat, scale: number, a: Vec3, b: Vec3, allowTurn = true): PrintFit {
  const gapMm = measureGapMm(a, b);
  const dir = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const printMm = printExtentAlongMm(size, rot, scale, dir);
  if (gapMm < MIN_GAP_MM || gapMm > MAX_GAP_MM) {
    return { color: 'none', printMm, spareMm: 0, text: 'Measure again' };
  }
  const spare = r1(gapMm - printMm);
  if (spare >= TIGHT_UNDER_MM) {
    return { color: 'green', printMm, spareMm: spare, text: `Print is ${f1(printMm)} mm here · fits, ${f1(spare)} mm spare` };
  }
  if (spare >= 0) {
    return { color: 'amber', printMm, spareMm: spare, text: `Tight: ${f1(spare)} mm spare` };
  }
  // Too wide: suggest a quarter turn about world up if that fits, and the largest whole % that fits.
  const turned = printExtentAlongMm(size, quatMul(quatAxisAngle(WORLD_UP, 90), rot), scale, dir);
  const pct = Math.floor((scale * gapMm * 100) / printMm);
  const fixes = allowTurn && turned <= gapMm ? `turn it 90° or scale to ${pct}%` : `scale to ${pct}%`;
  return { color: 'red', printMm, spareMm: spare, text: `${f1(-spare)} mm too wide · ${fixes}` };
}
