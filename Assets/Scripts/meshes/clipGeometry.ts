// The Last Print - parametric desk-edge cable clip geometry, in twin-local cm
// (same frame as Assets/Scripts/core/clipData.ts: origin at clip base centre, +Y up).
//
// Side profile (looking along -X):        +Y
//    top jaw (hook)  ____________          |
//                   |____________|  _      |   cable loop on the +Z face
//    hook mouth ->   opening gap  || (o)   |   hook mouth opens toward -Z
//    (desk goes here)_____________||_      |
//    bottom jaw / base |__________________|   -Z <------> +Z
//
// Hook opening (gap between the jaws) = nominalMm / 10 cm: v0 1.80, v1 2.00, v2 2.03.
// With 0.5 cm jaws the total height is gap + 1.0 (3.0 cm for v1).
import { Geo, RGBA } from './meshKit';

export const CLIP = {
  halfW: 2.5, // x extent +-2.5 (5 cm wide)
  zMin: -1.25, // hook mouth side
  zMax: 1.25, // cable-loop side
  jaw: 0.5, // jaw thickness
  spineZ0: 0.05, // spine inner face (touches the desk front face when mounted)
  spineZ1: 0.45,
  loop: { cy: 1.3, cz: 0.85, rOut: 0.4, rIn: 0.25, hx: 1.2 },
  face: 0.015, // hook inner face plate thickness
};

export function gapCm(openingMm: number): number {
  return openingMm / 10;
}

export function clipHeight(openingMm: number): number {
  return gapCm(openingMm) + 2 * CLIP.jaw;
}

/** Bottom jaw/base + spine + cable loop (everything except the top hook jaw). */
export function drawClipBody(g: Geo, openingMm: number, c: RGBA): void {
  const h = clipHeight(openingMm);
  g.boxMinMax(-CLIP.halfW, 0, CLIP.zMin, CLIP.halfW, CLIP.jaw, CLIP.zMax, c); // base / bottom jaw
  g.boxMinMax(-CLIP.halfW, CLIP.jaw, CLIP.spineZ0, CLIP.halfW, h, CLIP.spineZ1, c); // spine
  const L = CLIP.loop;
  g.ringX(0, L.cy, L.cz, L.rOut, L.rIn, L.hx, 28, c); // cable loop
}

/** Top jaw - the thin, fragile hook (clipData FRAGILE 'hook' ~ {0,2.6,-0.4}). */
export function drawHookJaw(g: Geo, openingMm: number, c: RGBA): void {
  const h = clipHeight(openingMm);
  g.boxMinMax(-CLIP.halfW, h - CLIP.jaw, CLIP.zMin, CLIP.halfW, h, CLIP.spineZ0, c);
}

/** Hook inner faces (the surfaces that grip the desk edge): recolorable red/green/white. */
export function drawHookFaces(g: Geo, openingMm: number, c: RGBA): void {
  const gap = gapCm(openingMm);
  const y0 = CLIP.jaw;
  const y1 = CLIP.jaw + gap;
  const f = CLIP.face;
  g.boxMinMax(-CLIP.halfW, y0, CLIP.zMin, CLIP.halfW, y0 + f, CLIP.spineZ0, c); // bottom jaw top face
  g.boxMinMax(-CLIP.halfW, y1 - f, CLIP.zMin, CLIP.halfW, y1, CLIP.spineZ0, c); // top jaw underside
  g.boxMinMax(-CLIP.halfW, y0 + f, CLIP.spineZ0 - f, CLIP.halfW, y1 - f, CLIP.spineZ0, c); // spine inner face
}

/**
 * Height of a print-support column standing on the base top (y = jaw) at (x, z):
 * up to the hook jaw underside inside the mouth, or up to the cable-loop underside.
 */
export function supportHeightAt(x: number, z: number, openingMm: number): number {
  const L = CLIP.loop;
  if (z < CLIP.spineZ0) return gapCm(openingMm);
  const dz = z - L.cz;
  if (Math.abs(x) <= L.hx && Math.abs(dz) < L.rOut) {
    const under = L.cy - Math.sqrt(L.rOut * L.rOut - dz * dz);
    return Math.max(0.1, under - CLIP.jaw);
  }
  return 0.4;
}
