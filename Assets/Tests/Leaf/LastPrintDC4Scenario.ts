// DC4: every removal step plays its animation; Done, Replay and Back work; the finish message shows.
import { Scenario } from 'Leaf.lspkg/Scenarios/scenario/Scenario';
import { expect } from 'Leaf.lspkg/Utils/common/Expect';
import { sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { LastPrintLeafSteps, obj, partShown, printScale, textOf, waitForLens } from './LastPrintLeafSteps';
import { removalSteps, FINISH_TEXT, PRE_STEP_TEXT, HOW_TO_CAREFUL } from '../../Scripts/core/trees';
import { PRACTICE_NOTE } from '../../Scripts/LastPrintMain';
import { LastPrintPartController } from '../../Scripts/LastPrintPartController';

@component
export class LastPrintDC4Scenario extends Scenario {
  /** The step lights up, then the pliers grip, twist and lift the tree away (~0.6 s + 1.5 s). */
  private async watchAnimation(tree: string): Promise<void> {
    await sleep(600);   // lead-in (0.6 s) minus the tap settle already waited
    let lifted = 0;
    for (let i = 0; i < 12; i++) {
      lifted = Math.max(lifted, obj('Tree_' + tree).getTransform().getLocalPosition().y);
      await sleep(120);
    }
    expect(lifted).toBeGreaterThan(0.3);
    await sleep(500);
    expect(partShown('Tree_' + tree, 'Trunk')).toBe(false);
  }

  async run(): Promise<void> {
    await waitForLens();
    await new LastPrintLeafSteps().enterGuide(); // v4: the lens opens on the home screen
    const steps = new LastPrintLeafSteps();
    await steps.pullToCentre();
    expect(textOf('StepTitle')).toBe('Before you start');
    expect(textOf('StepText')).toBe(PRE_STEP_TEXT);
    expect(textOf('PracticeNote')).toBe(PRACTICE_NOTE); // v5 E: first entry says what the part is

    const plan = removalSteps();
    expect(plan.length).toBe(5);

    // step 1, then Back to the intro, then forward again
    await steps.tap('DoneButton');
    expect(textOf('StepTitle')).toBe('Step 1 of 5');
    expect(textOf('PracticeNote')).toBe('');
    // the steps show at 3x so the trees and pliers read; the View toggle stays under the part
    await sleep(400);
    expect(printScale()).toBeCloseTo(3, 2);
    expect(obj('ViewRow').enabled).toBe(true);
    await this.watchAnimation(plan[0].trees[0]);
    await steps.tap('BackButton');
    expect(textOf('StepTitle')).toBe('Before you start');
    expect(partShown('Tree_' + plan[0].trees[0], 'Trunk')).toBe(true);
    await steps.tap('DoneButton');

    for (let n = 1; n <= 5; n++) {
      const s = plan[n - 1];
      expect(textOf('StepTitle')).toBe(`Step ${n} of 5${s.careful ? ' · careful' : ''}`);
      expect(textOf('StepText')).toBe(s.howTo);
      await this.watchAnimation(s.trees[0]);
      if (n === 2) {
        // Replay shows it again without moving on
        await steps.tap('ReplayButton');
        expect(textOf('StepTitle')).toBe('Step 2 of 5');
        await this.watchAnimation(s.trees[0]);
      }
      await steps.tap('DoneButton');
    }
    expect(plan[4].howTo).toBe(HOW_TO_CAREFUL);
    expect(textOf('StepTitle')).toBe('All supports off');
    // v5: the headline says "All supports off" once; the label beside the part carries the cleanup text
    expect(textOf('StepText')).toBe(FINISH_TEXT.replace(/^All supports off\.\s*/, ''));
    expect(textOf('AssistantText').indexOf('All supports off') < 0).toBe(true);
    for (const s of plan) for (const id of s.trees) expect(partShown('Tree_' + id, 'Trunk')).toBe(false);
    // v5 D: the contact marks light up as a sanding map, the cleanup label's leader points at them
    const partCtl = obj("Print").getComponent(LastPrintPartController.getTypeName()) as LastPrintPartController;
    expect(partCtl.isSandingMap()).toBe(true);
    expect(obj('Leader').isEnabledInHierarchy).toBe(true);
    // the finish's Done goes back to the start of the guide
    await steps.tap('DoneButton');
    expect(textOf('StepTitle')).toBe('Before you start');
    expect(partShown('Tree_' + plan[0].trees[0], 'Trunk')).toBe(true);
    expect(partCtl.isSandingMap()).toBe(false);
  }
}
