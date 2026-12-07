// The Last Print - shared LEAF steps: home screen, Preview & Fit (v4) and the removal guide (v3).
// Taps and drags go through LEAF's DefaultLeafInteractor; state is read from the rendered text
// (AssistantText, StepTitle, StepText, Length/Verdict) and the Print / Scaler / Tree_* transforms.
import { DefaultLeafInteractor } from 'Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor';
import { findInteractablesByName } from 'Leaf.lspkg/Interactors/InteractableUtils';
import { findSceneObjectByName, sleep } from 'Leaf.lspkg/Utils/common/Utils';
import { TargetingMode } from 'InteractionKit.lspkg/Core/Interactor/Interactor';

/** Longer than LastPrintMain.pressSettleSecs (0.9 s), so each press counts. */
export const SETTLE_MS = 1100;

/** What the last pullToCentre saw of the scan moment (v5 A). */
export const scanSeen = { recognised: false, note: '' };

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
    // like a hand pinching the object itself (direct): it keeps its offset and moves by perUpdate a frame
    const prev = this.targetingMode;
    this.targetingMode = TargetingMode.Direct;
    try {
      await this.drag(target, perUpdate, durationMs);
    } finally {
      this.targetingMode = prev;
    }
    await sleep(SETTLE_MS);
  }

  /**
   * Repeats a direct drag (up to `tries` times) until `done()` holds. The simulated hand moves by
   * perUpdate each frame, so one drag covers less ground when the editor runs slowly (several
   * previews open); repeating keeps the check about the behaviour, not the frame rate.
   */
  async dragUntil(name: string, perUpdate: vec3, durationMs: number, done: () => boolean, tries = 5): Promise<void> {
    for (let i = 0; i < tries && !done(); i++) await this.dragBy(name, perUpdate, durationMs);
  }

  /** From the home screen into the Support Removal Guide (the v3 scenarios start here). */
  async enterGuide(): Promise<void> {
    await this.tap('GuideCard');
    await sleep(500);
  }

  /** From the home screen into Preview & Fit. */
  async enterFit(): Promise<void> {
    await this.tap('FitCard');
    await sleep(500);
  }

  /** Grabs the small print and pulls it toward the centre ring in short drags until it snaps. */
  async pullToCentre(): Promise<void> {
    const zone = obj('SnapZone').getTransform().getWorldPosition();
    for (let i = 0; i < 10; i++) {
      const p = obj('Print').getTransform().getWorldPosition();
      const rest = zone.sub(p);
      if (rest.length < 4) break;
      await this.dragBy('Print', rest.uniformScale(1 / 25), 300);
    }
    // the last release inside the ring snaps it; the grow takes about 0.6 s, then the simulated scan
    // (under 3 s) auto-continues: wait for it, noting "Print recognised" and the on-screen note
    await sleep(800);
    scanSeen.recognised = false;
    scanSeen.note = '';
    for (let i = 0; i < 40; i++) {
      const scan = findSceneObjectByName('Scan');
      if (scan && scan.enabled) {
        if (textOf('ScanStatus') === 'Print recognised') scanSeen.recognised = true;
        scanSeen.note = textOf('ScanNote');
      } else if (i > 2) break;
      await sleep(100);
    }
    await sleep(300);
  }
}

export function obj(name: string): SceneObject {
  const so = findSceneObjectByName(name);
  if (!so) throw new Error(`${name} not found`);
  return so;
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

/** The print's shown scale (the Scaler child carries it; the grab root stays unit scale). */
export function printScale(): number {
  return obj('Scaler').getTransform().getLocalScale().x;
}

/** Is any RenderMeshVisual on `name` (or its first child) drawing? */
export function visible(name: string): boolean {
  const so = findSceneObjectByName(name);
  if (!so || !so.isEnabledInHierarchy) return false;
  const rmv = so.getComponent('Component.RenderMeshVisual') as RenderMeshVisual;
  return !!rmv && rmv.enabled;
}

export async function waitForLens(): Promise<void> {
  // LastPrintMain wires everything in OnStart; give the lens and IK a moment
  await sleep(1500);
}

/** The RenderMeshVisual on the child `child` of `parent` (e.g. Tree_t1 / Trunk). */
export function partVisual(parent: string, child: string): RenderMeshVisual | null {
  const p = findSceneObjectByName(parent);
  if (!p) return null;
  for (let i = 0; i < p.getChildrenCount(); i++) {
    const c = p.getChild(i);
    if (c.name === child) return c.getComponent('Component.RenderMeshVisual') as RenderMeshVisual;
  }
  return null;
}

export function partShown(parent: string, child: string): boolean {
  const v = partVisual(parent, child);
  return !!v && v.enabled && v.getSceneObject().isEnabledInHierarchy;
}

export function colorOf(parent: string, child: string): vec4 {
  const v = partVisual(parent, child);
  if (!v) throw new Error(`${parent}/${child} has no visual`);
  return v.mainMaterial.mainPass.baseColor as vec4;
}

/** Preview & Fit: shown size relative to true size (ShelfScaler carries true scale x zoom). */
export function shelfZoom(): number {
  return obj('ShelfScaler').getTransform().getLocalScale().x / 0.1;
}

export function fitAssistant(): string {
  return textOf('FitAssistantText');
}

export function badge(): string {
  return textOf('SizeBadgeText');
}

export function enabledInHierarchy(name: string): boolean {
  const so = findSceneObjectByName(name);
  return !!so && so.isEnabledInHierarchy;
}

/** Guide: the View toggle's label (the layer being shown). */
export function viewLabel(): string {
  const so = findSceneObjectByName('ViewButton');
  if (!so) return '';
  const find = (o: SceneObject): string | null => {
    const t = o.getComponent('Component.Text') as Text;
    if (t) return t.text;
    for (let i = 0; i < o.getChildrenCount(); i++) { const r = find(o.getChild(i)); if (r !== null) return r; }
    return null;
  };
  return find(so) || '';
}
