// fitMeshes - geometry for Preview & Fit and the home screen: the rotation ring (an ellipse in the
// view plane), the zoom handle, the desk stand-in, and the mini Support Test part for its home card.
// Pure geometry on Geo; no scene access.
import { Geo, RGBA } from './meshKit';
import { drawPart, drawTreeBody, drawTreeTips, drawPlate } from './partMeshes';
import { treeShapes } from '../core/trees';

/** Point on an ellipse (x radius rx, y radius ry) at angle a, in the XY plane. */
export function ellipsePoint(rx: number, ry: number, a: number): [number, number, number] {
  return [Math.cos(a) * rx, Math.sin(a) * ry, 0];
}

/** A thin elliptical ring facing the user (XY plane), tube diameter `thicknessCm`. */
export function drawEllipseRing(rx: number, ry: number, thicknessCm: number, seg = 64): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      g.cylinder(ellipsePoint(rx, ry, a0), ellipsePoint(rx, ry, a1), thicknessCm / 2, 6, c);
    }
  };
}

/** Small arrow heads on the ring at the left and right, hinting "drag me sideways". */
export function drawRingArrows(rx: number, ry: number, sizeCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    for (const side of [-1, 1]) {
      for (const dir of [-1, 1]) {
        // a short chevron along the ring tangent, just outside it
        const a = side > 0 ? 0 : Math.PI;
        const [x, y] = ellipsePoint(rx + sizeCm * 0.9, ry + sizeCm * 0.9, a + dir * 0.18);
        const tip = [x, y + dir * sizeCm * 0.6, 0];
        g.cylinder([x - sizeCm * 0.35, y, 0], tip, sizeCm * 0.09, 6, c);
        g.cylinder([x + sizeCm * 0.35, y, 0], tip, sizeCm * 0.09, 6, c);
      }
    }
  };
}

/** The zoom handle: a knob with a diagonal grip line (drag up-right to grow, down-left to shrink). */
export function drawZoomHandle(radiusCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    g.sphere(0, 0, 0, radiusCm, 10, 16, c);
    const d = radiusCm * 1.9;
    g.cylinder([-d * 0.7, -d * 0.7, 0], [d * 0.7, d * 0.7, 0], radiusCm * 0.14, 6, c);
    // arrow heads at both ends
    for (const s of [-1, 1]) {
      const tip = [s * d * 0.7, s * d * 0.7, 0];
      g.cylinder(tip, [s * d * 0.7 - s * d * 0.35, s * d * 0.7, 0], radiusCm * 0.12, 6, c);
      g.cylinder(tip, [s * d * 0.7, s * d * 0.7 - s * d * 0.35, 0], radiusCm * 0.12, 6, c);
    }
  };
}

/** The desk stand-in: a thin slab whose top face is at y = 0. */
export function drawDesk(widthCm: number, depthCm: number, thicknessCm: number): (g: Geo, c: RGBA) => void {
  return (g, c) => g.boxMinMax(-widthCm / 2, -thicknessCm, -depthCm / 2, widthCm / 2, 0, depthCm / 2, c);
}

/** The Support Test part alone (for the home card). */
export function drawMiniPart(): (g: Geo, c: RGBA) => void {
  return (g, c) => { drawPart()(g, c); drawPlate(-1.9, 1.9, 2.8)(g, c); };
}

/** All its tree trunks and branches in one mesh (home card). */
export function drawMiniTrunks(): (g: Geo, c: RGBA) => void {
  return (g, c) => { for (const s of treeShapes()) drawTreeBody(s)(g, c); };
}

/** All its tree tips in one mesh (home card). */
export function drawMiniTips(): (g: Geo, c: RGBA) => void {
  return (g, c) => { for (const s of treeShapes()) drawTreeTips(s)(g, c); };
}

/** A thin elliptical ring lying flat (XZ plane), x radius rx, z radius rz: the turntable ring. */
export function drawFlatRing(rx: number, rz: number, thicknessCm: number, seg = 72): (g: Geo, c: RGBA) => void {
  return (g, c) => {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      g.cylinder([Math.cos(a0) * rx, 0, Math.sin(a0) * rz], [Math.cos(a1) * rx, 0, Math.sin(a1) * rz], thicknessCm / 2, 6, c);
    }
  };
}

/** A unit disc lying flat (radius 1, 1 mm thick); scale it per axis for an ellipse. */
export function drawUnitDisc(): (g: Geo, c: RGBA) => void {
  return (g, c) => g.cylinder([0, 0, 0], [0, 0.01, 0], 1, 48, c);
}

/** A box from min to max corner (cm). */
export function drawBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): (g: Geo, c: RGBA) => void {
  return (g, c) => g.boxMinMax(x0, y0, z0, x1, y1, z1, c);
}
