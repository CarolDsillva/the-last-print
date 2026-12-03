// Guided support removal: walks supports in their authored safe order.
import type { Support } from './twin';

export class SupportSequence {
  private readonly ordered: Support[];
  private index = 0; // number of supports removed so far
  private readonly fragileLabel: string;

  constructor(supports: Support[], fragileLabel = 'hook') {
    this.ordered = [...supports].sort((a, b) => a.order - b.order);
    this.fragileLabel = fragileLabel;
  }

  current(): Support | null {
    return this.index < this.ordered.length ? this.ordered[this.index] : null;
  }

  removed(): string[] {
    return this.ordered.slice(0, this.index).map(s => s.id);
  }

  /** Marks the current support removed and returns the new current one (null when done). */
  next(): Support | null {
    if (!this.isDone()) this.index++;
    return this.current();
  }

  /** Un-removes the last removed support and returns it as current. */
  back(): Support | null {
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
