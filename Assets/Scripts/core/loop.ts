// The closed loop: one twin moves through four stages; fit-test tags teach it this printer's tolerance.
import { getTwin, nextVersion, type VersionId } from './twin';

export type Stage = 'preview' | 'firstLayer' | 'supports' | 'fitTest';
export type Tag = 'tooTight' | 'tooLoose' | 'misaligned';
export type TagRecord = { interfaceId: string; tag: Tag; version: string };
export type LoopState = { version: VersionId; stage: Stage; learnedOffsetMm: number; tags: TagRecord[] };
export interface KV { get(key: string): string | null; set(key: string, val: string): void }

const KEY = 'tlp.state';
const STAGES: Stage[] = ['preview', 'firstLayer', 'supports', 'fitTest'];
const STEP_MM = 0.3;

const fresh = (): LoopState => ({ version: 'v0', stage: 'preview', learnedOffsetMm: 0, tags: [] });
const round1 = (n: number): number => Math.round(n * 10) / 10 || 0;

function load(store: KV): LoopState {
  const raw = store.get(KEY);
  if (!raw) return fresh();
  try {
    const s = JSON.parse(raw) as LoopState;
    const valid = ['v0', 'v1', 'v2'].includes(s.version) && STAGES.includes(s.stage)
      && typeof s.learnedOffsetMm === 'number' && Array.isArray(s.tags);
    return valid ? s : fresh();
  } catch {
    return fresh();
  }
}

export class Loop {
  private s: LoopState;
  private readonly store: KV;

  constructor(store: KV) {
    this.store = store;
    this.s = load(store);
  }

  state(): LoopState {
    return { ...this.s, tags: [...this.s.tags] };
  }

  advance(): LoopState {
    const i = STAGES.indexOf(this.s.stage);
    if (i < STAGES.length - 1) this.s.stage = STAGES[i + 1];
    return this.save();
  }

  /** In Preview, swap the too-tight v0 for the adjusted v1. */
  adjustToFit(): LoopState {
    if (this.s.stage === 'preview' && this.s.version === 'v0') this.s.version = 'v1';
    return this.save();
  }

  tag(interfaceId: string, t: Tag): { suggestion: string; state: LoopState } {
    this.s.tags.push({ interfaceId, tag: t, version: this.s.version });
    const feature = getTwin(this.s.version).interfaces.find(f => f.id === interfaceId);
    let suggestion = 'Check alignment: no size change';
    if (t !== 'misaligned' && feature?.kind === 'opening') {
      const sign = t === 'tooTight' ? 1 : -1;
      this.s.learnedOffsetMm = round1(this.s.learnedOffsetMm + sign * STEP_MM);
      suggestion = `${feature.label} ${sign > 0 ? '+' : '-'}${STEP_MM} mm (learned for this printer)`;
    }
    return { suggestion, state: this.save() };
  }

  /** Close the loop: the next version of the twin goes back to Preview. */
  makeNext(): LoopState {
    this.s.version = nextVersion(this.s.version) ?? this.s.version;
    this.s.stage = 'preview';
    return this.save();
  }

  reset(): LoopState {
    this.s = fresh();
    return this.save();
  }

  private save(): LoopState {
    this.store.set(KEY, JSON.stringify(this.s));
    return this.state();
  }
}
