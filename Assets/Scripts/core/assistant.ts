// The one assistant line: always the obvious next step. Pure TypeScript.
export type AssistantState = {
  printOut: boolean;          // a print has been pulled from the shelf
  isDemo: boolean;            // the print out is the demo print (has supports)
  pinsPlaced: 0 | 1 | 2;      // pinch points of the measurement in progress
  measurements: number;       // pinned measurements
  supportsMode: boolean;
  step: number;               // 1-based current support step, 0 when done
  totalSteps: number;
  stepHowTo: string;
  fragileLabel: string;
};

export const FINISH_MESSAGE = (label: string) => `All supports off · ${label} intact. Sand the marks at the base.`;

export function assistantLine(s: AssistantState): string {
  if (s.supportsMode) {
    if (s.step === 0) return FINISH_MESSAGE(s.fragileLabel);
    return `Step ${s.step} of ${s.totalSteps}: ${s.stepHowTo}`;
  }
  if (!s.printOut) return 'Pinch a print from the shelf';
  if (s.pinsPlaced === 1) return 'Pinch the second point';
  if (s.measurements === 0) return 'Place the print, then pinch two points to check a spot';
  return s.isDemo
    ? 'Check another spot, or pinch Remove supports once it is printed'
    : 'Pinch two more points to check another spot';
}
