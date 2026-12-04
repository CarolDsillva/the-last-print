// The Last Print - code-authored geometry for the wall-panel spot stand-in and the measure marks.
// Plain module (no component). Units: cm. Draw functions append to a Geo.
import { Geo, RGBA } from './meshKit';

/** Wall-panel stand-in. Panel-local: x right, y up, z out of the wall toward the user. */
export type PanelLayout = {
  widthCm: number;
  heightCm: number;
  gapCm: number;       // spot width between the two uprights (25.0 mm default)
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

