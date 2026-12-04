// The one assistant line above the print: always the obvious next step. Pure TypeScript.
import type { GuidePhase } from './guide';

export type AssistantState = {
  placed: boolean;        // the print has been pulled into the centre and grown to true size
  pinsPlaced: 0 | 1;      // first edge of a fit-check pinched
  guide: GuidePhase;
  careful: boolean;       // the current step is the careful one
};

export const HINT_PULL = 'Grab the print and pull it to the centre.';
export const LINE_INTRO = 'True size, supports and all. Read the card, then pinch Done.';
export const LINE_STEP = 'Watch the pliers, do the same on your print, then pinch Done.';
export const LINE_CAREFUL = 'Careful step: go slowly, then pinch Done.';
export const LINE_SECOND_EDGE = 'Pinch the second edge of the gap.';
export const LINE_FINISHED = 'All supports off. Nicely done.';

export function assistantLine(s: AssistantState): string {
  if (!s.placed) return HINT_PULL;
  if (s.pinsPlaced === 1) return LINE_SECOND_EDGE;
  if (s.guide === 'intro') return LINE_INTRO;
  if (s.guide === 'finished') return LINE_FINISHED;
  return s.careful ? LINE_CAREFUL : LINE_STEP;
}
