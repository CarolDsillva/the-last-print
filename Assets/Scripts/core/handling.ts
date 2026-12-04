// Print handling rules: slider value <-> scale, snapping to 100%. Pure TypeScript.
export const SCALE_MIN = 0.5;
export const SCALE_MAX = 1.5;
export const SNAP_TO_TRUE_SIZE = 0.01; // within ±1 % of 100 % snaps to 100 % (keeps 101-103 % reachable)

/** Slider value 0..1 -> scale 0.5..1.5, whole percent, snapping to 1.0 near true size. */
export function sliderToScale(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  const pct = Math.round((SCALE_MIN + c * (SCALE_MAX - SCALE_MIN)) * 100);
  const s = pct / 100;
  return Math.abs(s - 1) <= SNAP_TO_TRUE_SIZE + 1e-9 ? 1 : s;
}

/** Inverse of sliderToScale (unsnapped). */
export function scaleToSlider(scale: number): number {
  const c = (scale - SCALE_MIN) / (SCALE_MAX - SCALE_MIN);
  return Math.max(0, Math.min(1, c));
}
