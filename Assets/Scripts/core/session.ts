// The print-assistant session for the one print (the Support Test part): pulled to the centre or not, its rotation,
// zoom and visible layer, the fit-check measurements, and the removal guide.
// Pure TypeScript; the Lens scripts are thin adapters over it.
import type { Vec3 } from './vec';
import type { PrintFit, Quat } from './printFit';
import { checkFit, quatAxisAngle, quatMul } from './printFit';
import { measureGapMm } from './fit';
import { SupportSequence } from './guide';
import { assistantLine } from './assistant';
import { partSizeMm } from './part';

export type Layer = 'print' | 'supports' | 'contacts';
export type PinnedMeasure = { a: Vec3; b: Vec3 };
export type MeasureLabel = { lengthText: string; verdictText: string; color: PrintFit['color'] };

export const START_SCALE = 0.35;
export const ZOOM_SCALE = 3;
const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };
const UP: Vec3 = { x: 0, y: 1, z: 0 };

export class PrintSession {
  private placed = false;
  private rot: Quat = IDENTITY;
  private zoomed = false;
  private layer: Layer = 'supports';
  private pins: 0 | 1 = 0;
  private measures: PinnedMeasure[] = [];
  readonly guide = new SupportSequence();
  readonly sizeMm = partSizeMm();

  isPlaced(): boolean { return this.placed; }

  /** Pulled into the centre zone: true size, guide at its intro card. Returns false if already placed. */
  snap(): boolean {
    if (this.placed) return false;
    this.placed = true;
    this.guide.reset();
    return true;
  }

  /** Display scale: small at the side, true size once placed, 3x while zoomed. */
  displayScale(): number { return !this.placed ? START_SCALE : this.zoomed ? ZOOM_SCALE : 1; }

  getRotation(): Quat { return this.rot; }
  setRotation(q: Quat): void { this.rot = q; }

  /** Quarter turn about world up (the Turn button). */
  turn90(): Quat {
    this.rot = quatMul(quatAxisAngle(UP, 90), this.rot);
    return this.rot;
  }

  isZoomed(): boolean { return this.zoomed; }
  /** Zoom 3x for a closer look, or back to true size. Only once placed. */
  toggleZoom(): boolean {
    if (this.placed) this.zoomed = !this.zoomed;
    return this.zoomed;
  }

  getLayer(): Layer { return this.layer; }
  setLayer(l: Layer): void { this.layer = l; }

  setPins(n: 0 | 1): void { this.pins = n; }
  addMeasurement(a: Vec3, b: Vec3, max = 6): number {
    this.measures.push({ a, b });
    while (this.measures.length > max) this.measures.shift();
    this.pins = 0;
    return this.measures.length;
  }
  clearMeasurements(): void { this.measures = []; this.pins = 0; }
  measurements(): PinnedMeasure[] { return this.measures.slice(); }

  /** Verdict along one measurement, using the print's rotation and TRUE size (zoom never counts). */
  label(m: PinnedMeasure): MeasureLabel {
    const lengthText = `${measureGapMm(m.a, m.b).toFixed(1)} mm`;
    const f = checkFit(this.sizeMm, this.rot, 1, m.a, m.b);
    return { lengthText, verdictText: f.text, color: f.color };
  }

  assistant(): string {
    const c = this.guide.current();
    return assistantLine({ placed: this.placed, pinsPlaced: this.pins, guide: this.guide.phase(), careful: !!c && c.careful });
  }
}
