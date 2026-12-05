// Distance between two pinched points. Pure TypeScript.
import type { Vec3 } from './vec';

const round1 = (n: number): number => {
  const r = Math.round(n * 10) / 10;
  return r === 0 ? 0 : r; // avoid -0
};

/** Distance between two pinch points (cm, world space) in millimetres, 1 decimal. */
export function measureGapMm(a: Vec3, b: Vec3): number {
  const d = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
  return round1(d * 10);
}
