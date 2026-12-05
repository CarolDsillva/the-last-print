// The removal guide as a training scenario: a short "before you start" card, then the authored
// steps in their safe order, then the finish. Pure TypeScript.
//   Done   -> next (intro -> step 1 -> ... -> step N -> finished)
//   Back   -> restores the previous step (its trees come back); from step 1 back to the intro
//   Replay -> plays the current step's animation again (counted, so views can react)
import type { RemovalStep } from './trees';
import { removalSteps, PRE_STEP_TEXT, FINISH_TEXT } from './trees';

export type GuidePhase = 'intro' | 'step' | 'finished';

export type GuideCard = {
  phase: GuidePhase;
  title: string;          // "Before you start" | "Step N of M" | "All supports off"
  text: string;           // one how-to line (or the intro / finish text)
  progress: number;       // 0..1
  careful: boolean;
  canDone: boolean;
  canReplay: boolean;
  canBack: boolean;
};

export class SupportSequence {
  private readonly steps: RemovalStep[];
  private index = -1;       // -1 intro, 0..n-1 steps, n finished
  private replays = 0;

  constructor(steps: RemovalStep[] = removalSteps()) {
    this.steps = [...steps].sort((a, b) => a.n - b.n);
  }

  total(): number { return this.steps.length; }
  phase(): GuidePhase { return this.index < 0 ? 'intro' : this.index >= this.steps.length ? 'finished' : 'step'; }

  /** 1-based number of the current step, 0 outside the steps. */
  stepNumber(): number { return this.phase() === 'step' ? this.index + 1 : 0; }

  current(): RemovalStep | null { return this.phase() === 'step' ? this.steps[this.index] : null; }
  isDone(): boolean { return this.phase() === 'finished'; }
  replayCount(): number { return this.replays; }

  /** Trees of the current step (the ones that glow and pulse). */
  currentTrees(): string[] { const c = this.current(); return c ? c.trees.slice() : []; }

  /** Trees already taken off (every step before the current one; all of them when finished). */
  removedTrees(): string[] {
    const upto = Math.max(0, Math.min(this.index, this.steps.length));
    return this.steps.slice(0, upto).flatMap(s => s.trees);
  }

  done(): GuidePhase {
    if (this.index < this.steps.length) this.index++;
    this.replays = 0;
    return this.phase();
  }

  back(): GuidePhase {
    if (this.index > -1) this.index--;
    this.replays = 0;
    return this.phase();
  }

  /** Only a step has an animation to replay. Returns whether it replays. */
  replay(): boolean {
    if (this.phase() !== 'step') return false;
    this.replays++;
    return true;
  }

  reset(): void { this.index = -1; this.replays = 0; }

  card(): GuideCard {
    const n = this.steps.length;
    const ph = this.phase();
    if (ph === 'intro') {
      return { phase: ph, title: 'Before you start', text: PRE_STEP_TEXT, progress: 0, careful: false,
        canDone: true, canReplay: false, canBack: false };
    }
    if (ph === 'finished') {
      return { phase: ph, title: 'All supports off', text: FINISH_TEXT, progress: 1, careful: false,
        canDone: false, canReplay: false, canBack: true };
    }
    const s = this.steps[this.index];
    return { phase: ph, title: `Step ${this.index + 1} of ${n}${s.careful ? ' · careful' : ''}`, text: s.howTo,
      progress: (this.index + 1) / n, careful: s.careful, canDone: true, canReplay: true, canBack: true };
  }
}
