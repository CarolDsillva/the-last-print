// LastPrintLeafSteps - shared LEAF steps for The Last Print scenarios (test-only code).
// Taps and drags go through LEAF's DefaultLeafInteractor; state is read from the rendered text
// (AssistantText, SizeText, ScaleText, MeasureLabel1/Verdict) and the ActivePrint transform.
import { DefaultLeafInteractor } from 'Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor';
import { findInteractablesByName } from 'Leaf.lspkg/Interactors/InteractableUtils';
import { findSceneObjectByName, sleep } from 'Leaf.lspkg/Utils/common/Utils';

/** Longer than LastPrintMain.pressSettleSecs (0.6 s), so each press counts. */
export const SETTLE_MS = 800;

export class LastPrintLeafSteps extends DefaultLeafInteractor {
  constructor() {
    super('LastPrintLeafInteractor');
  }

  async tap(name: string): Promise<void> {
    const target = findInteractablesByName(name, undefined, true)[0];
    if (!target) throw new Error(`Interactable "${name}" not found or not enabled`);
    await this.trigger(target);
    await sleep(SETTLE_MS);
  }

  async dragBy(name: string, perUpdate: vec3, durationMs: number): Promise<void> {
    const target = findInteractablesByName(name, undefined, true)[0];
    if (!target) throw new Error(`Interactable "${name}" not found or not enabled`);
    await this.drag(target, perUpdate, durationMs);
    await sleep(SETTLE_MS);
  }

  /** Brings the demo bracket out and checks the two spot edges (62.0 mm gap). */
  async bracketAndMeasure(): Promise<void> {
    await this.tap('ShelfItem_bracket');
    await this.tap('SpotEdgeLeft');
    await this.tap('SpotEdgeRight');
  }
}

export function textOf(name: string): string {
  const so = findSceneObjectByName(name);
  if (!so) return '';
  const t = so.getComponent('Component.Text') as Text;
  return t ? t.text : '';
}

export function assistant(): string {
  return textOf('AssistantText');
}

export function activePrint(): SceneObject {
  const so = findSceneObjectByName('ActivePrint');
  if (!so) throw new Error('ActivePrint not found');
  return so;
}

export async function waitForLens(): Promise<void> {
  // LastPrintMain wires everything in OnStart; give the lens and IK a moment
  await sleep(1500);
}
