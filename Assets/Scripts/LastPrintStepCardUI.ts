// LastPrintStepCardUI - the removal guide's guidance, on the part rather than in a panel (on the
// authored StepCard object; follows the print, stays facing the user). Two pieces:
//   - a slim glass strip just under the part: "Step N of 5" (or "Before you start" / the finish
//     headline, once), a thin progress bar, then Back · Replay · Done. It dims while the pliers
//     animation plays and comes back when it ends; Done softly pulses (what to act on next);
//   - the how-to line as a light label beside the glowing tree(s) of the current step, with a thin
//     leader line to the trunk. The careful step marks the label itself (an amber "Careful" tag).
//     Before the steps and at the finish the label sits beside the part with no leader.
//   Built from UIKit RoundedRectangle, ProgressBar, Button and FlexLayout; the leader is a MeshPart.
// Emits: onDone, onReplay, onBack.
// Must not: hold guide state; LastPrintMain pushes a GuideCard (core/guide.ts) and the anchors.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { ProgressBar } from 'UIKit.lspkg/Scripts/Components/ProgressBar/ProgressBar';
import { RoundedRectangle } from 'UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { FlexLayout } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout';
import { FlexItem } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem';
import { FlexDirection, FlexJustify, FlexAlign } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, ButtonTint, TINT_PRIMARY, TINT_SECONDARY } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT } from './LastPrintTextUI';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';
import { MeshPart } from './meshes/meshKit';
import { drawBox } from './meshes/fitMeshes';
import type { GuideCard } from './core/guide';

const LOG = '[LastPrint] card:';

@component
export class LastPrintStepCardUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Guide strip + how-to label – the removal guide, on the part</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('The Print object this follows')
  follow: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Strip width x height (cm)')
  stripSizeCm: vec2 = new vec2(16, 5.4);

  @input
  @hint('Gap between the part and the strip / label (cm)')
  @widget(new SliderWidget(0.5, 6, 0.25))
  gapCm: number = 1.2;

  @input
  @hint('How-to label width (cm)')
  @widget(new SliderWidget(6, 16, 0.5))
  labelWidthCm: number = 9.5;

  @input('vec4', '{0.75, 0.92, 1, 0.12}')
  @hint('Glass fill (light, low opacity: the display is additive)')
  @widget(new ColorWidget())
  glassColor: vec4 = new vec4(0.75, 0.92, 1, 0.12);

  @input('vec4', '{0.55, 0.95, 1, 0.85}')
  @hint('Glass edge and leader line (cyan)')
  @widget(new ColorWidget())
  edgeColor: vec4 = new vec4(0.55, 0.95, 1, 0.85);

  @input('vec4', '{1, 0.78, 0.35, 1}')
  @hint('The careful step: tag and title colour')
  @widget(new ColorWidget())
  carefulColor: vec4 = new vec4(1, 0.78, 0.35, 1);

  @input
  @hint('Strip opacity while the pliers animation plays')
  @widget(new SliderWidget(0.1, 1, 0.05))
  dimmedOpacity: number = 0.35;
  @ui.group_end

  private readonly doneEvent = new Event<void>();
  readonly onDone: PublicApi<void> = this.doneEvent.publicApi();
  private readonly replayEvent = new Event<void>();
  readonly onReplay: PublicApi<void> = this.replayEvent.publicApi();
  private readonly backEvent = new Event<void>();
  readonly onBack: PublicApi<void> = this.backEvent.publicApi();

  private tween = new Tweener();
  private strip!: SceneObject;
  private note!: Text;
  private glass!: RoundedRectangle;
  private title!: Text;
  private progress!: ProgressBar;
  private buttons: Record<string, SceneObject> = {};
  private doneObj!: SceneObject;
  private howRoot!: SceneObject;
  private howText!: Text;
  private carefulTag!: Text;
  private leaderRoot!: SceneObject;
  private leader!: MeshPart;
  private shown = 0;
  private half = new vec3(4.3, 2.8, 2);
  private anchor: vec3 | null = null;  // world point the leader points at (a trunk), or null
  private careful = false;
  private dim = 1;                      // 1 = full, dimmedOpacity while the pliers play
  private dimTarget = 1;
  private lastTitle = '';

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => this.late());
  }

  // ---------- public API ----------

  /** The card to show; `body` overrides the how-to text (the finish shows only its cleanup line). */
  setCard(c: GuideCard, body?: string): void {
    this.title.text = c.title;
    this.title.textFill.color = c.careful ? this.carefulColor : LIGHT_TEXT;
    this.howText.text = body !== undefined ? body : c.text;
    this.careful = c.careful;
    this.carefulTag.getSceneObject().enabled = c.careful;
    this.progress.currentValue = c.progress;
    // toggle the buttons, not their layout slots, so the row keeps its places. At the finish Done
    // stays: it takes you back to the start of the guide.
    this.buttons.done.enabled = c.canDone || c.phase === 'finished';
    this.buttons.replay.enabled = c.canReplay;
    this.buttons.back.enabled = c.canBack;
    if (c.title !== this.lastTitle) print(`${LOG} "${c.title}" — ${this.howText.text}`);
    this.lastTitle = c.title;
  }

  /** The trunk the how-to label points at (world), or null for a label beside the part. */
  setAnchor(world: vec3 | null): void {
    this.anchor = world;
  }

  /** Dims the strip while the pliers animation plays; it eases back when it ends. */
  setDimmed(on: boolean): void {
    this.dimTarget = on ? this.dimmedOpacity : 1;
  }

  /** Fades the strip and label in or out (eased), never pops. */
  /** A one-line note under the strip ('' hides it). */
  setNote(text: string): void {
    if (this.note && this.note.text !== text) this.note.text = text;
  }

  show(on: boolean): void {
    const target = on ? 1 : 0;
    if (this.shown === target) return;
    this.shown = target;
    for (const so of [this.strip, this.howRoot]) so.enabled = true;
    const a = this.strip.getTransform();
    const b = this.howRoot.getTransform();
    this.tween.run('show', EASE_MS, k => {
      const s = lerp(on ? 0.6 : 1, on ? 1 : 0.6, k);
      a.setLocalScale(new vec3(s, s, s));
      b.setLocalScale(new vec3(s, s, s));
    }, () => { this.strip.enabled = on; this.howRoot.enabled = on; });
  }

  /** Half size of the print stage as shown (cm): the strip sits under it, the label to its left. */
  setLayout(half: vec3): void {
    this.half = half;
    this.strip.getTransform().setLocalPosition(new vec3(0, -(half.y + this.gapCm + this.stripSizeCm.y / 2), 0.5));
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    // the strip (named "Card" for continuity with earlier scenes and tests)
    this.strip = createChildSceneObjectWithParentLayer('Card', root);
    const w = this.stripSizeCm.x;
    const h = this.stripSizeCm.y;
    const noteObj = createChildSceneObjectWithParentLayer('PracticeNoteLine', this.strip);
    noteObj.getTransform().setLocalPosition(new vec3(0, -(h / 2 + 0.75), 0));
    this.note = makeLabel(noteObj, 'PracticeNote', w, 1.0, new vec4(0.8, 0.95, 1, 0.9), 'center', 24);
    const glassObj = createChildSceneObjectWithParentLayer('Glass', this.strip);
    glassObj.getTransform().setLocalPosition(new vec3(0, 0, -0.1));
    this.glass = glassObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.glass.size = new vec2(w, h);
    this.glass.cornerRadius = 0.9;
    this.glass.gradient = false;
    this.glass.backgroundColor = this.fill(1);
    this.glass.initialize();
    this.glass.gradient = false;
    this.glass.backgroundColor = this.fill(1);
    this.glass.border = true;
    this.glass.borderSize = 0.07;
    this.glass.borderColor = this.edgeColor;

    const titleObj = createChildSceneObjectWithParentLayer('TitleLine', this.strip);
    titleObj.getTransform().setLocalPosition(new vec3(0, h / 2 - 0.95, 0));
    this.title = makeLabel(titleObj, 'StepTitle', w - 1.2, 1.3, LIGHT_TEXT, 'left', 36);

    const barObj = createChildSceneObjectWithParentLayer('StepProgress', this.strip);
    barObj.getTransform().setLocalPosition(new vec3(0, h / 2 - 1.95, 0));
    this.progress = barObj.createComponent(ProgressBar.getTypeName()) as ProgressBar;
    this.progress.size = new vec3(w - 1.2, 0.22, 0.2);
    this.progress.currentValue = 0;

    const rowObj = createChildSceneObjectWithParentLayer('Buttons', this.strip);
    rowObj.getTransform().setLocalPosition(new vec3(0, -h / 2 + 1.55, 0));
    const row = rowObj.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    const small = new vec2(4, 2.3);
    const big = new vec2(5.6, 2.3);
    row.direction = FlexDirection.Row;
    row.width = w - 1;
    row.height = big.y;
    row.justifyContent = FlexJustify.Center;
    row.alignItems = FlexAlign.Center;
    row.columnGap = 0.5;
    this.buttons.back = createChildSceneObjectWithParentLayer('BackButton', this.item(rowObj, 'BackRow', small));
    this.makeButton(this.buttons.back, 'Back', TINT_SECONDARY, small, 28, () => this.backEvent.invoke());
    this.buttons.replay = createChildSceneObjectWithParentLayer('ReplayButton', this.item(rowObj, 'ReplayRow', small));
    this.makeButton(this.buttons.replay, 'Replay', TINT_SECONDARY, small, 28, () => this.replayEvent.invoke());
    this.doneObj = createChildSceneObjectWithParentLayer('DoneButton', this.item(rowObj, 'DoneRow', big));
    this.buttons.done = this.doneObj;
    this.makeButton(this.doneObj, 'Done', TINT_PRIMARY, big, 34, () => this.doneEvent.invoke());
    row.refreshChildren();

    // the how-to label beside the trees, its careful tag, and the leader line to the trunk
    this.howRoot = createChildSceneObjectWithParentLayer('HowToLabel', root);
    const textObj = createChildSceneObjectWithParentLayer('HowToLine', this.howRoot);
    this.howText = makeLabel(textObj, 'StepText', this.labelWidthCm, 5.2, LIGHT_TEXT, 'right', 25);
    this.howText.sizeToFit = false;
    this.howText.horizontalOverflow = HorizontalOverflow.Wrap;
    const tagObj = createChildSceneObjectWithParentLayer('CarefulTagLine', this.howRoot);
    tagObj.getTransform().setLocalPosition(new vec3(0, 2.4, 0));
    this.carefulTag = makeLabel(tagObj, 'CarefulTag', this.labelWidthCm, 1.2, this.carefulColor, 'right', 32);
    this.carefulTag.text = '● Careful';
    this.carefulTag.getSceneObject().enabled = false;
    this.leaderRoot = createChildSceneObjectWithParentLayer('Leader', this.howRoot);
    const mat = requireAsset('../Materials/MeshKitMat.mat') as Material;
    this.leader = new MeshPart(this.leaderRoot, 'LeaderLine', mat, [this.edgeColor.r, this.edgeColor.g, this.edgeColor.b, 1],
      drawBox(0, -0.035, -0.035, 1, 0.035, 0.035));
    this.leader.setAlpha(this.edgeColor.a);

    this.strip.enabled = false;
    this.howRoot.enabled = false;
    this.setLayout(this.half);
  }

  private fill(k: number): vec4 {
    const g = this.glassColor;
    const a = g.a * k;
    return new vec4(g.r * a, g.g * a, g.b * a, a);
  }

  private item(parent: SceneObject, name: string, size: vec2): SceneObject {
    const r = createChildSceneObjectWithParentLayer(name, parent);
    const it = r.createComponent(FlexItem.getTypeName()) as FlexItem;
    it.overrideWidth = size.x;
    it.overrideHeight = size.y;
    it.flexShrink = 0;
    return r;
  }

  private makeButton(obj: SceneObject, label: string, tint: ButtonTint, size: vec2, textSize: number, onTap: () => void): Button {
    const b = obj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Capsule', style: 'Primary' });
    b.size = new vec3(size.x, size.y, 1);
    b.initialize();
    tintButton(b, tint);
    lightContent(addContentToElement(obj, { text: label, textSize }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  /** Label and leader: left of the part, at the trunk's height, the line ending on the trunk. */
  private placeLabel(): void {
    const rootW = this.getTransform().getWorldPosition();
    const edgeX = -(this.half.x + this.gapCm);            // the label's right edge (local)
    const y = this.anchor ? this.anchor.y - rootW.y : 0;
    this.howRoot.getTransform().setLocalPosition(new vec3(edgeX - this.labelWidthCm / 2, y, 0.5));
    if (!this.anchor) { this.leaderRoot.enabled = false; return; }
    this.leaderRoot.enabled = true;
    // the leader runs from just right of the label to the trunk (howRoot-local)
    const start = new vec3(this.labelWidthCm / 2 + 0.3, 0, 0);
    const howW = this.howRoot.getTransform().getWorldPosition();
    const end = this.anchor.sub(howW);
    const d = end.sub(start);
    const len = Math.max(0.01, d.length);
    const t = this.leaderRoot.getTransform();
    t.setLocalPosition(start);
    t.setLocalRotation(quat.rotationFromTo(vec3.right(), d.normalize()));
    this.leader.setExtraScale(new vec3(len, 1, 1));
  }

  private late(): void {
    this.tween.update();
    if (this.follow && this.follow.enabled) {
      this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
    }
    if (this.howRoot.enabled) this.placeLabel();
    // dim while the pliers play (eased both ways)
    if (Math.abs(this.dim - this.dimTarget) > 0.005) {
      this.dim += (this.dimTarget - this.dim) * Math.min(1, getDeltaTime() * 8);
      this.glass.backgroundColor = this.fill(this.dim);
      const c = this.title.textFill.color;
      this.title.textFill.color = new vec4(c.r, c.g, c.b, this.dim);
      const s = lerp(0.94, 1, (this.dim - this.dimmedOpacity) / Math.max(0.01, 1 - this.dimmedOpacity));
      if (!this.tween.isRunning('show')) this.strip.getTransform().setLocalScale(new vec3(s, s, s));
    }
    // a soft pulse on what to act on next (Done), only when the strip is not dimmed
    if (this.doneObj && this.doneObj.enabled) {
      const p = this.dimTarget < 1 ? 1 : 1 + 0.04 * Math.sin(getTime() * Math.PI * 2 * 0.8);
      this.doneObj.getTransform().setLocalScale(new vec3(p, p, 1));
    }
  }
}
