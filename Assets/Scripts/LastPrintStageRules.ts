// The Last Print - stage-strip rules. PURE TypeScript: no Lens Studio APIs (node-tested in
// tests/core/stageRules.test.ts). Maps the core LoopState plus Preview-local facts (verdict kind,
// supports done, tag chosen) to what the stage strip shows, and parses voice transcripts.
// Owns: StripAction/StripModel/HookState/VoiceCommand types, stripModel(), hookStateFor(),
// parseVoiceCommand(), transitionLog(). Must not: import Lens globals or mutate LoopState.
import type { LoopState, Stage, Tag } from './core/loop';
import type { FitKind } from './core/fit';

export type StripAction = 'adjustToFit' | 'printIt' | 'continue' | 'done' | 'makeV2' | 'resetLoop';
export type HookState = 'neutral' | 'tight' | 'fits' | 'loose' | 'fragile';
export type VoiceCommand = 'next' | 'back' | 'tooTight' | 'tooLoose' | 'misaligned';

export type StripContext = {
  verdictKind: FitKind | null; // Preview-local, null until two edge points are measured
  supportsDone: boolean;
  tagChosen: boolean;
};

export type StripModel = {
  litStage: Stage;
  primary: StripAction | null;
  primaryEnabled: boolean;
  secondary: StripAction | null;
  backVisible: boolean;
  note: string;
};

export const SIMULATED_NOTE = 'Simulated detection';

export const TAG_LABELS: Record<Tag, string> = {
  tooTight: 'too tight',
  tooLoose: 'too loose',
  misaligned: 'misaligned',
};

export const STOP_PRINT_STATUS = 'Print stopped - fix the bed, then Continue';

/** True for the untouched start state: v0, Preview, no learned offset, no tags. */
export function isFreshState(s: LoopState): boolean {
  return s.version === 'v0' && s.stage === 'preview' && s.learnedOffsetMm === 0 && s.tags.length === 0;
}

export function stripModel(s: LoopState, ctx: StripContext): StripModel {
  const resetIfDirty: StripAction | null = isFreshState(s) ? null : 'resetLoop';
  switch (s.stage) {
    case 'preview': {
      const k = ctx.verdictKind;
      const measured = k !== null && k !== 'remeasure';
      if (s.version === 'v0' && k === 'tight') {
        return { litStage: 'preview', primary: 'adjustToFit', primaryEnabled: true, secondary: resetIfDirty,
          backVisible: false, note: `${SIMULATED_NOTE} · too tight: adjust to fit` };
      }
      return { litStage: 'preview', primary: 'printIt', primaryEnabled: measured, secondary: resetIfDirty,
        backVisible: false,
        note: measured ? `${SIMULATED_NOTE} · ready to print` : `${SIMULATED_NOTE} · pinch two points on the desk edge` };
    }
    case 'firstLayer':
      return { litStage: 'firstLayer', primary: 'continue', primaryEnabled: true, secondary: null,
        backVisible: false, note: `${SIMULATED_NOTE} · corner lifting` };
    case 'supports':
      return { litStage: 'supports', primary: 'done', primaryEnabled: ctx.supportsDone, secondary: null,
        backVisible: true,
        note: ctx.supportsDone ? `${SIMULATED_NOTE} · all supports removed` : `${SIMULATED_NOTE} · pinch the pulsing marker` };
    case 'fitTest':
    default:
      return { litStage: 'fitTest', primary: 'makeV2', primaryEnabled: ctx.tagChosen, secondary: 'resetLoop',
        backVisible: false,
        note: ctx.tagChosen ? `${SIMULATED_NOTE} · make the next version` : `${SIMULATED_NOTE} · pinch the hook opening` };
  }
}

/** Hook tint for a Preview verdict; null / remeasure leaves the hook neutral. */
export function hookStateFor(kind: FitKind | null): HookState {
  if (kind === 'tight' || kind === 'fits' || kind === 'loose') return kind;
  return 'neutral';
}

/** Keyword match on a (possibly partial) transcript. Longest phrases are checked first. */
export function parseVoiceCommand(text: string): VoiceCommand | null {
  const t = ` ${(text || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
  if (t.trim() === '') return null;
  if (t.includes(' too tight ') || t.includes(' tight ')) return 'tooTight';
  if (t.includes(' too loose ') || t.includes(' loose ')) return 'tooLoose';
  if (t.includes(' misaligned ') || t.includes(' mis aligned ') || t.includes(' misalign ')) return 'misaligned';
  if (t.includes(' next ')) return 'next';
  if (t.includes(' back ')) return 'back';
  return null;
}

/** The line LEAF scenarios assert on after every transition. */
export function transitionLog(s: LoopState): string {
  return `[LastPrint] stage=${s.stage} version=${s.version} offset=${s.learnedOffsetMm}`;
}
