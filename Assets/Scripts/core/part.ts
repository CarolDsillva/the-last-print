// The one print: the learner's 'Support Test' part (exports/support_test.stl, unchanged), as data.
// A 9 mm pillar with a 20 mm arm cantilevered off its top: the arm's 20 x 20 mm underside is the
// overhang the tree supports hold up. Pure TypeScript.
// STL space: mm, Z up, sitting on a slicer plate offset (x 75.5..104.5, y 80..100, z 0..20).
// Print-local Lens space: cm, origin at the base centre, x right, y up (= STL z), z toward the
// viewer (= -STL y). (X, Y, Z) -> (X, Z, -Y) is a proper rotation, so winding and normals hold.
import type { Vec3 } from './vec';

/** The 20 triangles exactly as in the STL (mm, plate coordinates), 9 numbers each. */
export const PART_STL_TRIANGLES: number[][] = [
  [104.5, 100, 20, 75.5, 100, 20, 104.5, 80, 20],
  [104.5, 80, 14.85, 84.5, 80, 14.85, 84.5, 100, 14.85],
  [104.5, 80, 14.85, 84.5, 100, 14.85, 104.5, 100, 14.85],
  [104.5, 80, 20, 104.5, 80, 14.85, 104.5, 100, 14.85],
  [104.5, 80, 20, 104.5, 100, 14.85, 104.5, 100, 20],
  [104.5, 80, 20, 84.5, 80, 14.85, 104.5, 80, 14.85],
  [75.5, 100, 20, 104.5, 100, 20, 84.5, 100, 14.85],
  [104.5, 100, 14.85, 84.5, 100, 14.85, 104.5, 100, 20],
  [84.5, 80, 14.85, 84.5, 80, 0, 84.5, 100, 0],
  [84.5, 80, 14.85, 84.5, 100, 0, 84.5, 100, 14.85],
  [75.5, 100, 20, 75.5, 100, 0, 75.5, 80, 0],
  [75.5, 100, 20, 75.5, 80, 0, 75.5, 80, 20],
  [75.5, 100, 20, 75.5, 80, 20, 104.5, 80, 20],
  [84.5, 80, 0, 84.5, 80, 14.85, 75.5, 80, 0],
  [75.5, 80, 20, 75.5, 80, 0, 84.5, 80, 14.85],
  [75.5, 80, 20, 84.5, 80, 14.85, 104.5, 80, 20],
  [84.5, 80, 0, 75.5, 80, 0, 75.5, 100, 0],
  [84.5, 80, 0, 75.5, 100, 0, 84.5, 100, 0],
  [84.5, 100, 0, 75.5, 100, 0, 84.5, 100, 14.85],
  [75.5, 100, 20, 84.5, 100, 14.85, 75.5, 100, 0],
];

export const STL_CENTRE = { x: 90, y: 90 };

export function stlToLensCm(x: number, y: number, z: number): Vec3 {
  return { x: (x - STL_CENTRE.x) / 10, y: z / 10, z: -(y - STL_CENTRE.y) / 10 + 0 };
}

/** Part geometry in Lens cm (cm, print-local). */
export const PART = {
  pillar: { minX: -1.45, maxX: -0.55 },
  arm: { minX: -0.55, maxX: 1.45 },
  undersideY: 1.485,
  topY: 2.0,
  halfDepth: 1.0,
};

/** Flat-shaded indexed mesh (each triangle has its own vertices and face normal). */
export function partMesh(): { positions: number[]; normals: number[]; indices: number[] } {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const t of PART_STL_TRIANGLES) {
    const p = [0, 1, 2].map(k => stlToLensCm(t[k * 3], t[k * 3 + 1], t[k * 3 + 2]));
    const u = { x: p[1].x - p[0].x, y: p[1].y - p[0].y, z: p[1].z - p[0].z };
    const v = { x: p[2].x - p[0].x, y: p[2].y - p[0].y, z: p[2].z - p[0].z };
    const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    for (const q of p) {
      indices.push(positions.length / 3);
      positions.push(q.x, q.y, q.z);
      normals.push(n.x / l, n.y / l, n.z / l);
    }
  }
  return { positions, normals, indices };
}

export function partBoundsCm(): { min: Vec3; max: Vec3 } {
  const m = partMesh().positions;
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let i = 0; i < m.length; i += 3) {
    min.x = Math.min(min.x, m[i]); min.y = Math.min(min.y, m[i + 1]); min.z = Math.min(min.z, m[i + 2]);
    max.x = Math.max(max.x, m[i]); max.y = Math.max(max.y, m[i + 1]); max.z = Math.max(max.z, m[i + 2]);
  }
  return { min, max };
}

/** True size (mm): width x height x depth, upright, as the Lens shows it. */
export function partSizeMm(): { w: number; h: number; d: number } {
  const b = partBoundsCm();
  const r = (v: number) => Math.round(v * 100) / 10;
  return { w: r(b.max.x - b.min.x), h: r(b.max.y - b.min.y), d: r(b.max.z - b.min.z) };
}
