// Measure assist: snap a pinched point onto a nearby authored edge (the stand-in spot's sides).
// Pure TypeScript. Points are panel-local cm (x right, y up), edges are vertical lines x = e
// spanning [yMin, yMax].
import type { Vec3 } from './vec';

export type EdgeLine = { x: number; yMin: number; yMax: number };

export function snapToEdge(p: Vec3, edges: EdgeLine[], radiusCm: number): { p: Vec3; snapped: boolean } {
  let best: EdgeLine | null = null;
  let bestD = radiusCm;
  for (const e of edges) {
    if (p.y < e.yMin - radiusCm || p.y > e.yMax + radiusCm) continue;
    const d = Math.abs(p.x - e.x);
    if (d <= bestD) { bestD = d; best = e; }
  }
  if (!best) return { p, snapped: false };
  const y = Math.max(best.yMin, Math.min(best.yMax, p.y));
  return { p: { x: best.x, y, z: p.z }, snapped: true };
}

/** Second point of a pair: keep it level with the first when the user clearly meant a horizontal line. */
export function levelWith(a: Vec3, b: Vec3, toleranceCm: number): Vec3 {
  return Math.abs(b.y - a.y) <= toleranceCm ? { x: b.x, y: a.y, z: b.z } : b;
}
