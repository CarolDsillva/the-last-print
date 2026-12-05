// The Last Print - code-authored geometry for the one print (the Support Test part, built from the
// exact triangles of exports/support_test.stl), its PLA tree supports, the centre snap ring and the
// pliers. Plain module (no component). Units: cm, print-local (x right, y up from the build plate,
// z toward the viewer). Geometry comes from core/part.ts and core/trees.ts, which the tests check.
import { Geo, RGBA } from './meshKit';
import { partMesh } from '../core/part';
import type { TreeShape } from '../core/trees';
import { FOOTPRINT_RADIUS_CM, TRUNK_RADIUS_CM, BRANCH_RADIUS_CM, TIP_RADIUS_CM } from '../core/trees';
import type { Vec3 } from '../core/vec';

const PART_MESH = partMesh();
const arr = (p: Vec3): number[] => [p.x, p.y, p.z];
// Drawn a little thicker than the data (1.5x trunks/branches, 1.6x tips) so a 0.7 mm trunk still reads
// as a line through the glasses; positions, heights and contact points are exactly the data.
const SHOW_THICK = 1.5;
const SHOW_TIP = 1.6;

/** The part itself. `inflateCm` > 0 pushes each face out a little (the thin light outline). */
export function drawPart(inflateCm = 0): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    if (inflateCm === 0) {
      g.mesh(PART_MESH.positions, PART_MESH.normals, PART_MESH.indices, c);
      return;
    }
    const p = PART_MESH.positions.map((v, i) => v + PART_MESH.normals[i] * inflateCm);
    g.mesh(p, PART_MESH.normals, PART_MESH.indices, c);
  };
}

/** One tree: round footprint on the plate, trunk to the split, thinner branches up to the tips. */
export function drawTreeBody(t: TreeShape): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    g.cylinder([t.foot.x, 0, t.foot.z], [t.foot.x, 0.04, t.foot.z], FOOTPRINT_RADIUS_CM, 16, c);
    g.cylinder(arr(t.foot), arr(t.split), TRUNK_RADIUS_CM * SHOW_THICK, 10, c);
    for (const tip of t.tips) {
      // stop just under the tip sphere so the magenta tip reads as the contact
      const d = { x: tip.x - t.split.x, y: tip.y - t.split.y, z: tip.z - t.split.z };
      const len = Math.hypot(d.x, d.y, d.z) || 1;
      const k = Math.max(0, (len - TIP_RADIUS_CM) / len);
      g.cylinder(arr(t.split), [t.split.x + d.x * k, t.split.y + d.y * k, t.split.z + d.z * k], BRANCH_RADIUS_CM * SHOW_THICK, 8, c);
    }
  };
}

/** Magenta contact tips of one tree. */
export function drawTreeTips(t: TreeShape): (g: Geo, c: RGBA) => void {
  return (g, c) => { for (const p of t.tips) g.sphere(p.x, p.y, p.z, TIP_RADIUS_CM * SHOW_TIP, 6, 10, c); };
}

/** Glowing dots (contact points layer, and the marks left after a tree comes off). */
export function drawDots(points: Vec3[], radiusCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => { for (const p of points) g.sphere(p.x, p.y, p.z, radiusCm, 6, 10, c); };
}

/** Faint build plate under the print. */
export function drawPlate(minX: number, maxX: number, depth: number): (g: Geo, c: RGBA) => void {
  return (g, c) => g.boxMinMax(minX, -0.05, -depth / 2, maxX, 0, depth / 2, c);
}

/** Soft ring facing the viewer (axis +z), centred at the origin. */
export function drawRing(radiusCm: number, thicknessCm: number, seg = 48): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      g.cylinder([Math.cos(a0) * radiusCm, Math.sin(a0) * radiusCm, 0], [Math.cos(a1) * radiusCm, Math.sin(a1) * radiusCm, 0],
        thicknessCm / 2, 6, c);
    }
  };
}

/** A small pliers: jaws meet at the origin, handles reach out along +x (about 2.3 cm, to suit the part). */
export function drawPliers(g: Geo, c: RGBA): void {
  const k = 0.5;
  const p = (x: number, y: number) => [x * k, y * k, 0];
  g.cylinder(p(0, 0.12), p(0.9, 0.18), 0.09 * k, 8, c);    // upper jaw
  g.cylinder(p(0, -0.12), p(0.9, -0.18), 0.09 * k, 8, c);  // lower jaw
  g.sphere(1.0 * k, 0, 0, 0.22 * k, 8, 12, c);              // pivot
  g.cylinder(p(1.0, 0.1), p(4.6, 0.75), 0.13 * k, 8, c);    // upper handle
  g.cylinder(p(1.0, -0.1), p(4.6, -0.75), 0.13 * k, 8, c);  // lower handle
}
