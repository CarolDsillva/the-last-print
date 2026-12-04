// The one print: a curved PLA tube / arch. Pure TypeScript, shared by the Lens (in-lens mesh) and
// tools/genTubeStl.mjs (the printable STL), so both are the same shape.
// Print-local cm: x right, y up (build plate at y = 0), z toward the viewer.
// The centreline is a circular arc in the x/y plane: it starts low on the left (the "low end",
// 1 cm above the plate, nearly vertical), rises over the top and ends higher on the right.
import type { Vec3 } from './vec';

export const TUBE = {
  centre: { x: 0.6, y: 1.9 },   // arc centre (cm)
  arcRadiusCm: 3.0,
  startDeg: 195,                // low end
  endDeg: 20,                   // high end
  radiusCm: 0.7,                // tube radius (diameter 1.4 cm)
};

const rad = (d: number) => (d * Math.PI) / 180;

/** Length of the centreline (cm), about 9 cm. */
export function tubeLengthCm(): number {
  return TUBE.arcRadiusCm * rad(Math.abs(TUBE.startDeg - TUBE.endDeg));
}

/** Arc angle (deg) at u in [0, 1] (0 = low end, 1 = high end). */
export function angleAt(u: number): number {
  return TUBE.startDeg + (TUBE.endDeg - TUBE.startDeg) * u;
}

/** Centreline point at arc angle `deg`. */
export function centreAt(deg: number): Vec3 {
  const a = rad(deg);
  return { x: TUBE.centre.x + TUBE.arcRadiusCm * Math.cos(a), y: TUBE.centre.y + TUBE.arcRadiusCm * Math.sin(a), z: 0 };
}

/** Outward radial unit vector (from the arc centre) at arc angle `deg`. */
export function radialAt(deg: number): Vec3 {
  const a = rad(deg);
  return { x: Math.cos(a), y: Math.sin(a), z: 0 };
}

/** Unit tangent in the direction of travel (low end -> high end, i.e. decreasing angle). */
export function tangentAt(deg: number): Vec3 {
  const a = rad(deg);
  return { x: Math.sin(a), y: -Math.cos(a), z: 0 };
}

/** Surface point of the tube at arc angle `deg`, cross-section angle `phiDeg` in the (radial, z) frame. */
export function surfaceAt(deg: number, phiDeg: number, radiusFrac = 1): Vec3 {
  const c = centreAt(deg);
  const n = radialAt(deg);
  const p = rad(phiDeg);
  const r = TUBE.radiusCm * radiusFrac;
  return { x: c.x + r * Math.cos(p) * n.x, y: c.y + r * Math.cos(p) * n.y, z: r * Math.sin(p) };
}

/**
 * The underside point of the tube at arc angle `deg`, turned `phiDeg` around the tube toward +z
 * (positive) or -z (negative): where a support branch would touch.
 */
export function undersideAt(deg: number, phiDeg = 0): Vec3 {
  // -y projected into the cross-section plane is +-radial: inner side on the upper arc, outer below.
  const s = Math.sin(rad(deg)) > 0 ? 180 : 0;
  return surfaceAt(deg, s + (s === 180 ? -phiDeg : phiDeg));
}

/** A point on the flat low-end cap (it faces the plate). frac 0 = centre, 1 = rim. */
export function lowCapAt(phiDeg: number, frac: number): Vec3 {
  return surfaceAt(TUBE.startDeg, phiDeg, frac);
}

export type TubeMesh = { positions: number[]; normals: number[]; indices: number[] };

/**
 * Closed (watertight) tube mesh: swept rings plus two flat end caps. CCW from outside.
 * `segments` along the arc, `sides` around the tube.
 */
export function tubeMesh(segments = 48, sides = 24): TubeMesh {
  const P: number[] = [];
  const N: number[] = [];
  const I: number[] = [];
  const push = (p: Vec3, n: Vec3) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); return P.length / 3 - 1; };
  // side wall
  const base = P.length / 3;
  for (let s = 0; s <= segments; s++) {
    const deg = angleAt(s / segments);
    const n = radialAt(deg);
    for (let k = 0; k <= sides; k++) {
      const phi = (360 * k) / sides;
      const p = rad(phi);
      push(surfaceAt(deg, phi), { x: Math.cos(p) * n.x, y: Math.cos(p) * n.y, z: Math.sin(p) });
    }
  }
  const row = sides + 1;
  for (let s = 0; s < segments; s++) {
    for (let k = 0; k < sides; k++) {
      const a = base + s * row + k;
      const b = a + row;
      // travel direction t, around direction d: outward normal = d x t ... chosen so the wall faces out
      I.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  // caps
  for (const end of [0, 1]) {
    const deg = angleAt(end);
    const t = tangentAt(deg);
    const nrm = end === 0 ? { x: -t.x, y: -t.y, z: -t.z } : t;
    const c = push(centreAt(deg), nrm);
    const ring: number[] = [];
    for (let k = 0; k < sides; k++) ring.push(push(surfaceAt(deg, (360 * k) / sides), nrm));
    for (let k = 0; k < sides; k++) {
      const a = ring[k];
      const b = ring[(k + 1) % sides];
      if (end === 0) I.push(c, b, a); else I.push(c, a, b);
    }
  }
  return { positions: P, normals: N, indices: I };
}

/** Axis-aligned bounds of the tube (cm). */
export function tubeBoundsCm(): { min: Vec3; max: Vec3 } {
  const m = tubeMesh(96, 32);
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (let i = 0; i < m.positions.length; i += 3) {
    min.x = Math.min(min.x, m.positions[i]); max.x = Math.max(max.x, m.positions[i]);
    min.y = Math.min(min.y, m.positions[i + 1]); max.y = Math.max(max.y, m.positions[i + 1]);
    min.z = Math.min(min.z, m.positions[i + 2]); max.z = Math.max(max.z, m.positions[i + 2]);
  }
  return { min, max };
}

/** Print size (mm, 1 decimal) used by the fit check: w = x, h = y, d = z. */
export function tubeSizeMm(): { w: number; h: number; d: number } {
  const b = tubeBoundsCm();
  const r = (n: number) => Math.round(n * 100) / 10;
  return { w: r(b.max.x - b.min.x), h: r(b.max.y - b.min.y), d: r(b.max.z - b.min.z) };
}
