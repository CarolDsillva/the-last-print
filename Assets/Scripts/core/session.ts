// The print-assistant session: which print is out, its rotation and scale, pinned measurements,
// and the guided support removal. Pure TypeScript; the Lens scripts are thin adapters over it.
import type { Vec3 } from './vec';
import type { PrintModel, PrintSupport } from './prints';
import { getPrint, sizeLabel, scaleLabel } from './prints';
import type { PrintFit, Quat } from './printFit';
import { checkFit, quatAxisAngle, quatMul } from './printFit';
import { measureGapMm } from './fit';
import { SupportSequence, stepNumber } from './supports';
import type { AssistantState } from './assistant';
import { assistantLine } from './assistant';

export type PinnedMeasure = { a: Vec3; b: Vec3 };
export type MeasureLabel = { lengthText: string; verdictText: string; color: PrintFit['color'] };

const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };
const UP: Vec3 = { x: 0, y: 1, z: 0 };

export class PrintSession {
  private print: PrintModel | null = null;
  private scale = 1;
  private rot: Quat = IDENTITY;
  private pins: 0 | 1 = 0;
  private measures: PinnedMeasure[] = [];
  private seq: SupportSequence<PrintSupport> | null = null;

  /** Bring a print out of the shelf at true size, upright. Leaves support mode. */
  pick(id: string): PrintModel | null {
    const p = getPrint(id);
    if (!p) return null;
    this.print = p;
    this.scale = 1;
    this.rot = IDENTITY;
    this.seq = null;
    return p;
  }

  current(): PrintModel | null { return this.print; }
  getScale(): number { return this.scale; }
  getRotation(): Quat { return this.rot; }
  isSupportsMode(): boolean { return this.seq !== null; }

  setScale(s: number): void { this.scale = s; }
  setRotation(q: Quat): void { this.rot = q; }

  /** Quarter turn about world up (the Turn 90° button). Returns the new rotation. */
  turn90(): Quat {
    this.rot = quatMul(quatAxisAngle(UP, 90), this.rot);
    return this.rot;
  }

  sizeText(): string { return this.print ? sizeLabel(this.print, this.scale) : ''; }
  scaleText(): string { return scaleLabel(this.scale); }

  setPins(n: 0 | 1): void { this.pins = n; }
  addMeasurement(a: Vec3, b: Vec3, max = 6): number {
    this.measures.push({ a, b });
    while (this.measures.length > max) this.measures.shift();
    this.pins = 0;
    return this.measures.length;
  }
  clearMeasurements(): void { this.measures = []; this.pins = 0; }
  measurements(): PinnedMeasure[] { return this.measures.slice(); }

  /** Label for one measurement: its length and, with a print out, the fit verdict along it. */
  label(m: PinnedMeasure): MeasureLabel {
    const lengthText = `${measureGapMm(m.a, m.b).toFixed(1)} mm`;
    if (!this.print) return { lengthText, verdictText: 'Bring out a print to check it', color: 'none' };
    const f = checkFit(this.print.sizeMm, this.rot, this.scale, m.a, m.b);
    return { lengthText, verdictText: f.text, color: f.color };
  }

  // ---- supports ----
  canRemoveSupports(): boolean { return !!this.print && this.print.isDemo && this.seq === null; }

  startSupports(): PrintSupport | null {
    if (!this.print || !this.print.isDemo) return null;
    this.scale = 1;
    this.rot = IDENTITY; // the printed-part stand-in is shown upright
    this.seq = new SupportSequence(this.print.supports, this.print.fragile ? this.print.fragile.label : 'part');
    return this.seq.current();
  }
  removeCurrent(): PrintSupport | null { return this.seq ? this.seq.next() : null; }
  back(): PrintSupport | null { return this.seq ? this.seq.back() : null; }
  endSupports(): void { this.seq = null; }
  currentSupport(): PrintSupport | null { return this.seq ? this.seq.current() : null; }
  removedSupports(): string[] { return this.seq ? this.seq.removed() : []; }
  step(): number { return this.seq ? stepNumber(this.seq) : 0; }
  supportsDone(): boolean { return !!this.seq && this.seq.isDone(); }

  assistantState(): AssistantState {
    const cur = this.currentSupport();
    return {
      printOut: !!this.print,
      isDemo: !!this.print && this.print.isDemo,
      pinsPlaced: this.pins,
      measurements: this.measures.length,
      supportsMode: this.seq !== null,
      step: this.step(),
      totalSteps: this.print ? this.print.supports.length : 0,
      stepHowTo: cur ? cur.howTo : '',
      fragileLabel: this.print && this.print.fragile ? this.print.fragile.label : 'part',
    };
  }

  assistant(): string { return assistantLine(this.assistantState()); }
}
