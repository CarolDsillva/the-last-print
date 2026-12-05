// LastPrintTween - tiny eased-motion helper (plain module, not a component). Owners call update()
// from their UpdateEvent. Every move, grow and fade in the Lens goes through here so nothing pops.
export const EASE_MS = 300;

export function easeInOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

type Tween = { key: string; start: number; dur: number; step: (k: number) => void; done?: () => void };

export class Tweener {
  private items: Tween[] = [];

  /** Starts (or replaces, by key) a tween of `durMs`; `step` gets the eased 0..1 progress. */
  run(key: string, durMs: number, step: (k: number) => void, done?: () => void): void {
    this.items = this.items.filter(t => t.key !== key);
    if (durMs <= 0) { step(1); if (done) done(); return; }
    this.items.push({ key, start: getTime(), dur: durMs / 1000, step, done });
    step(0);
  }

  isRunning(key: string): boolean { return this.items.some(t => t.key === key); }

  cancel(key: string): void { this.items = this.items.filter(t => t.key !== key); }

  update(): void {
    if (!this.items.length) return;
    const now = getTime();
    const finished: Tween[] = [];
    for (const t of this.items.slice()) {
      const k = (now - t.start) / t.dur;
      t.step(easeInOut(k));
      if (k >= 1) finished.push(t);
    }
    this.items = this.items.filter(t => finished.indexOf(t) < 0);
    for (const t of finished) if (t.done) t.done();
  }
}

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
