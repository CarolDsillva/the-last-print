// Guided support removal: walks supports in their authored safe order.
type Ordered = { id: string; order: number };

export class SupportSequence<T extends Ordered = Ordered> {
  private readonly ordered: T[];
  private index = 0; // number of supports removed so far
  private readonly fragileLabel: string;

  constructor(supports: T[], fragileLabel = 'hook') {
    this.ordered = [...supports].sort((a, b) => a.order - b.order);
    this.fragileLabel = fragileLabel;
  }

  current(): T | null {
    return this.index < this.ordered.length ? this.ordered[this.index] : null;
  }

  removed(): string[] {
    return this.ordered.slice(0, this.index).map(s => s.id);
  }

  /** Marks the current support removed and returns the new current one (null when done). */
  next(): T | null {
    if (!this.isDone()) this.index++;
    return this.current();
  }

  /** Un-removes the last removed support and returns it as current. */
  back(): T | null {
    if (this.index > 0) this.index--;
    return this.current();
  }

  isDone(): boolean {
    return this.index >= this.ordered.length;
  }

  summary(): string {
    return `${this.index} supports removed · ${this.fragileLabel} untouched`;
  }
}

/** 1-based number of the current step, 0 when every support is off. */
export function stepNumber(seq: SupportSequence): number {
  return seq.isDone() ? 0 : seq.removed().length + 1;
}
