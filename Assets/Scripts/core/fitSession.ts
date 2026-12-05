// Preview & Fit session: the user's model at any zoom and rotation, the true-size badge, the
// pinch-to-measure fit check (verdicts only at true size) and the assistant line.
// Pure TypeScript; LastPrintFitMain is a thin adapter over it.
import type { FitColor, Quat, SizeMm } from './printFit';
import { checkFit } from './printFit';
import { measureGapMm } from './fit';
import type { Vec3 } from './vec';

export type FitMeasure = { a: Vec3; b: Vec3 };
export type FitLabel = { lengthText: string; verdictText: string; color: FitColor };
export type Badge = { text: string; color: 'green' | 'amber' };

/** Within this of 1.0 counts as true size (a release can leave a hair of scale). */
export const TRUE_SIZE_TOLERANCE = 0.005;
export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 3;

export const FIT_HINT = 'Grab it, turn it with the ring, zoom with the handle. Pinch two edges of a niche to check the fit.';
export const FIT_SECOND_EDGE = 'Pinch the second edge of the niche.';
export const FIT_TAP_TRUE_SIZE = 'Tap True size to check the fit.';
export const FIT_AGAIN = 'Pinch two edges of the other niche to compare.';

export class FitSession {
  private zoom = 1;
  private rot: Quat = { x: 0, y: 0, z: 0, w: 1 };
  private pins: 0 | 1 = 0;
  private measures: FitMeasure[] = [];

  readonly sizeMm: SizeMm;
  constructor(sizeMm: SizeMm) { this.sizeMm = sizeMm; }

  /** Shown scale relative to true size (1 = true size), clamped to [MIN_ZOOM, MAX_ZOOM]. */
  setZoom(z: number): number {
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
    return this.zoom;
  }
  getZoom(): number { return this.zoom; }
  isTrueSize(): boolean { return Math.abs(this.zoom - 1) <= TRUE_SIZE_TOLERANCE; }

  setRotation(q: Quat): void { this.rot = q; }
  getRotation(): Quat { return this.rot; }

  badge(): Badge {
    if (this.isTrueSize()) return { text: 'True size · 100%', color: 'green' };
    return { text: `Zoomed ${Math.round(this.zoom * 100)}% · not true size`, color: 'amber' };
  }

  setPins(n: 0 | 1): void { this.pins = n; }
  addMeasurement(a: Vec3, b: Vec3, max = 4): number {
    this.measures.push({ a, b });
    while (this.measures.length > max) this.measures.shift();
    this.pins = 0;
    return this.measures.length;
  }
  clearMeasurements(): void { this.measures = []; this.pins = 0; }
  measurements(): FitMeasure[] { return this.measures.slice(); }

  /** Length always; a verdict only at true size (a zoomed model would lie about the fit). */
  label(m: FitMeasure): FitLabel {
    const lengthText = `${measureGapMm(m.a, m.b).toFixed(1)} mm`;
    if (!this.isTrueSize()) return { lengthText, verdictText: '', color: 'none' };
    const f = checkFit(this.sizeMm, this.rot, 1, m.a, m.b, false);
    return { lengthText, verdictText: f.text, color: f.color };
  }

  assistant(): string {
    if (!this.isTrueSize()) return FIT_TAP_TRUE_SIZE;
    if (this.pins === 1) return FIT_SECOND_EDGE;
    if (this.measures.length) return FIT_AGAIN;
    return FIT_HINT;
  }
}
