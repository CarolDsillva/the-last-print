// The Last Print - code-authored geometry for the shelf prints, the printed-part stand-in and the
// wall-panel stand-in. Plain module (no component). Units: cm. Draw functions append to a Geo.
// Bracket boxes come from core/bracket.ts (the same layout as tools/genDemoStl.mjs).
import { Geo, RGBA } from './meshKit';
import { bracketBoxesCm, supportColumnCm } from '../core/bracket';
import type { Vec3 } from '../core/vec';

/** Bracket body (everything but the hook), print-local: origin = base centre of the back face. */
export function drawBracketBody(g: Geo, c: RGBA): void {
  for (const b of bracketBoxesCm()) {
    if (b.part !== 'body') continue;
    g.boxMinMax(b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2], c);
  }
}

/** The thin hook (the fragile feature). */
export function drawBracketHook(g: Geo, c: RGBA): void {
  for (const b of bracketBoxesCm()) {
    if (b.part !== 'hook') continue;
    g.boxMinMax(b.min[0], b.min[1], b.min[2], b.max[0], b.max[1], b.max[2], c);
  }
}

/** One support column standing on the build plate. */
export function drawSupport(pos: Vec3, widthCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    const s = supportColumnCm(pos, widthCm);
    g.boxMinMax(s.min[0], s.min[1], s.min[2], s.max[0], s.max[1], s.max[2], c);
  };
}

/** Surface of revolution around +Y. profile = [radius, y] from bottom to top. Bottom capped, top open. */
export function lathe(g: Geo, profile: [number, number][], seg: number, c: RGBA): void {
  const base = g.v.length / 10;
  for (let k = 0; k < profile.length; k++) {
    const [r, y] = profile[k];
    const prev = profile[Math.max(0, k - 1)];
    const next = profile[Math.min(profile.length - 1, k + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1] || 1e-6;
    // outward normal of the profile in (radial, y): (dy, -dr) normalised
    const nl = Math.hypot(dy, dr) || 1;
    const nr = dy / nl;
    const ny = -dr / nl;
    for (let o = 0; o <= seg; o++) {
      const a = (o / seg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      g.v.push(r * ca, y, r * sa, nr * ca, ny, nr * sa, ...c);
    }
  }
  const row = seg + 1;
  for (let k = 0; k < profile.length - 1; k++) {
    for (let o = 0; o < seg; o++) {
      const ko = base + k * row + o;
      const k1o = ko + row;
      // (up) x (d-theta) points outward: see derivation in the build notes
      g.i.push(ko, k1o, ko + 1, ko + 1, k1o, k1o + 1);
    }
  }
  // bottom cap, normal -Y: (centre, rim o, rim o+1) is CCW seen from below
  const ci = g.v.length / 10;
  const [, y0] = profile[0];
  g.v.push(0, y0, 0, 0, -1, 0, ...c);
  const rimBase = g.v.length / 10;
  for (let o = 0; o <= seg; o++) {
    const a = (o / seg) * Math.PI * 2;
    g.v.push(profile[0][0] * Math.cos(a), y0, profile[0][0] * Math.sin(a), 0, -1, 0, ...c);
  }
  for (let o = 0; o < seg; o++) g.i.push(ci, rimBase + o, rimBase + o + 1);
}

/** Small vase, 55 x 80 x 55 mm. Origin at base centre. */
export function drawVase(g: Geo, c: RGBA): void {
  lathe(g, [
    [1.9, 0], [2.45, 0.8], [2.75, 2.4], [2.6, 4.2], [1.9, 5.8], [1.55, 6.8], [1.7, 7.6], [2.0, 8.0],
  ], 32, c);
}

/** Phone stand, 70 x 85 x 75 mm: base plate, back rest, front lip. Origin at base centre. */
export function drawStand(g: Geo, c: RGBA): void {
  g.boxMinMax(-3.5, 0, -3.75, 3.5, 0.6, 3.75, c);   // base plate 70 x 6 x 75
  g.boxMinMax(-3.5, 0.6, -3.75, 3.5, 8.5, -2.95, c); // back rest 85 tall
  g.boxMinMax(-3.5, 0.6, 2.95, 3.5, 2.1, 3.75, c);   // front lip
  g.boxMinMax(-0.6, 0.6, -2.95, 0.6, 4.0, -1.2, c);  // brace
}

/** Wall-panel stand-in. Panel-local: x right, y up, z out of the wall toward the user. */
export type PanelLayout = {
  widthCm: number;
  heightCm: number;
  gapCm: number;       // spot width between the two uprights (62.0 mm default)
  shelfTopY: number;   // top of the small shelf
  uprightHeightCm: number;
  uprightWidthCm: number;
  depthCm: number;     // how far the shelf and uprights stand out of the wall
};

export function drawPanelBoard(L: PanelLayout): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    g.boxMinMax(-L.widthCm / 2, -L.heightCm / 2, -0.4, L.widthCm / 2, L.heightCm / 2, 0, c);
  };
}

export function drawPanelShelf(L: PanelLayout): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    const half = L.gapCm / 2;
    const sw = half + L.uprightWidthCm + 6;
    g.boxMinMax(-sw, L.shelfTopY - 0.8, 0, sw, L.shelfTopY, L.depthCm, c); // the small shelf
    g.boxMinMax(-half - L.uprightWidthCm, L.shelfTopY, 0, -half, L.shelfTopY + L.uprightHeightCm, L.depthCm, c);
    g.boxMinMax(half, L.shelfTopY, 0, half + L.uprightWidthCm, L.shelfTopY + L.uprightHeightCm, L.depthCm, c);
  };
}

/** Thin bright strips on the two inner edges of the spot, so it is clear where to pinch. */
export function drawPanelEdgeMarks(L: PanelLayout): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    const half = L.gapCm / 2;
    const t = 0.15;
    const y0 = L.shelfTopY;
    const y1 = L.shelfTopY + L.uprightHeightCm;
    g.boxMinMax(-half - t, y0, L.depthCm, -half, y1, L.depthCm + 0.05, c);
    g.boxMinMax(half, y0, L.depthCm, half + t, y1, L.depthCm + 0.05, c);
  };
}

/** Measure dot. */
export function drawDot(diameterCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => g.sphere(0, 0, 0, diameterCm / 2, 10, 16, c);
}

/** Unit line along +X from 0 to 1 (scaled in X by the owner), square section. */
export function drawUnitLine(thicknessCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    const h = thicknessCm / 2;
    g.boxMinMax(0, -h, -h, 1, h, h, c);
  };
}

/** Leader line from the origin along +Y of length 1 (scaled by the owner). */
export function drawUnitLeader(thicknessCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    const h = thicknessCm / 2;
    g.boxMinMax(-h, 0, -h, h, 1, h, c);
  };
}
