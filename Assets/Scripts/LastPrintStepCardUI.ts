// LastPrintStepCardUI - the removal guide's one thin glass card, beside the print on the right
// (on the authored StepCard object; follows the print). Shows "Step N of 6" (or the intro / finish
// title), a progress bar, one how-to line, and Done · Replay · Back. The careful step's title turns
// amber. Done softly pulses: it is what to act on next. Built from UIKit RoundedRectangle,
// ProgressBar, Button and FlexLayout.
// Emits: onDone, onReplay, onBack.
// Must not: hold guide state; LastPrintMain pushes a GuideCard (core/guide.ts) into setCard().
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
import type { GuideCard } from './core/guide';

const LOG = '[LastPrint] card:';

@component
export class LastPrintStepCardUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Step card – the removal guide, beside the print</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('The Print object this card follows')
  follow: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Card width x height (cm)')
  cardSizeCm: vec2 = new vec2(13, 11);

  @input
  @hint('Gap between the print and the card (cm)')
  @widget(new SliderWidget(0.5, 8, 0.5))
  gapCm: number = 1.5;

  @input('vec4', '{0.75, 0.92, 1, 0.12}')
  @hint('Glass fill (light, low opacity: the display is additive)')
  @widget(new ColorWidget())
  glassColor: vec4 = new vec4(0.75, 0.92, 1, 0.12);

  @input('vec4', '{0.55, 0.95, 1, 0.85}')
  @hint('Glass edge (cyan)')
  @widget(new ColorWidget())
  edgeColor: vec4 = new vec4(0.55, 0.95, 1, 0.85);

  @input('vec4', '{1, 0.78, 0.35, 1}')
  @hint('Title colour on the careful step')
  @widget(new ColorWidget())
  carefulColor: vec4 = new vec4(1, 0.78, 0.35, 1);
  @ui.group_end

  private readonly doneEvent = new Event<void>();
  readonly onDone: PublicApi<void> = this.doneEvent.publicApi();
  private readonly replayEvent = new Event<void>();
  readonly onReplay: PublicApi<void> = this.replayEvent.publicApi();
  private readonly backEvent = new Event<void>();
  readonly onBack: PublicApi<void> = this.backEvent.publicApi();

  private tween = new Tweener();
  private card!: SceneObject;
  private title!: Text;
  private body!: Text;
  private progress!: ProgressBar;
  private rows: Record<string, SceneObject> = {};
  private buttons: Record<string, SceneObject> = {};
  private doneObj!: SceneObject;
  private shown = 0;
  private halfX = 4.3;
  private lastTitle = '';

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => this.late());
  }

  // ---------- public API ----------

  setCard(c: GuideCard): void {
    this.title.text = c.title;
    this.title.textFill.color = c.careful ? this.carefulColor : LIGHT_TEXT;
    this.body.text = c.text;
    this.progress.currentValue = c.progress;
    // toggle the buttons, not their layout rows, so the row keeps its slots
    this.buttons.done.enabled = c.canDone;
    this.buttons.replay.enabled = c.canReplay;
    this.buttons.back.enabled = c.canBack;
    if (c.title !== this.lastTitle) print(`${LOG} "${c.title}" — ${c.text}`);
    this.lastTitle = c.title;
  }

  /** Fades the card in or out (eased), never pops. */
  show(on: boolean): void {
    const target = on ? 1 : 0;
    if (this.shown === target) return;
    this.shown = target;
    this.card.enabled = true;
    const t = this.card.getTransform();
    this.tween.run('show', EASE_MS, k => {
      const s = lerp(on ? 0.6 : 1, on ? 1 : 0.6, k);
      t.setLocalScale(new vec3(s, s, s));
    }, () => { this.card.enabled = on; });
  }

  /** Half width of the print as shown (cm): the card sits just to its right. */
  setLayout(halfX: number): void {
    this.halfX = halfX;
    this.card.getTransform().setLocalPosition(new vec3(this.halfX + this.gapCm + this.cardSizeCm.x / 2, 0, 0.5));
  }

  /** Right edge of the card relative to the print (cm), for a print stage of half width halfX. */
  rightEdgeCm(halfX: number): number {
    return halfX + this.gapCm + this.cardSizeCm.x;
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.card = createChildSceneObjectWithParentLayer('Card', root);
    const w = this.cardSizeCm.x;
    const h = this.cardSizeCm.y;

    const glassObj = createChildSceneObjectWithParentLayer('Glass', this.card);
    glassObj.getTransform().setLocalPosition(new vec3(0, 0, -0.1));
    const glass = glassObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    glass.size = new vec2(w, h);
    glass.cornerRadius = 0.9;
    // the fill ignores alpha (additive look): premultiply so a low-alpha glass stays see-through
    const g = this.glassColor;
    const fill = new vec4(g.r * g.a, g.g * g.a, g.b * g.a, g.a);
    glass.gradient = false;
    glass.backgroundColor = fill;
    glass.initialize();
    glass.gradient = false;
    glass.backgroundColor = fill;
    glass.border = true;
    glass.borderSize = 0.08;
    glass.borderColor = this.edgeColor;

    const titleObj = createChildSceneObjectWithParentLayer('TitleLine', this.card);
    titleObj.getTransform().setLocalPosition(new vec3(0, h / 2 - 1.5, 0));
    this.title = makeLabel(titleObj, 'StepTitle', w - 1.4, 1.8, LIGHT_TEXT, 'left', 42);

    const barObj = createChildSceneObjectWithParentLayer('StepProgress', this.card);
    barObj.getTransform().setLocalPosition(new vec3(0, h / 2 - 3.0, 0));
    this.progress = barObj.createComponent(ProgressBar.getTypeName()) as ProgressBar;
    this.progress.size = new vec3(w - 1.4, 0.3, 0.2);
    this.progress.currentValue = 0;

    const bodyObj = createChildSceneObjectWithParentLayer('HowToLine', this.card);
    bodyObj.getTransform().setLocalPosition(new vec3(0, -0.2, 0));
    this.body = makeLabel(bodyObj, 'StepText', w - 1.4, 4.8, LIGHT_TEXT, 'left', 31);
    this.body.sizeToFit = false;
    this.body.horizontalOverflow = HorizontalOverflow.Wrap;
    this.body.verticalAlignment = VerticalAlignment.Top;

    const rowObj = createChildSceneObjectWithParentLayer('Buttons', this.card);
    rowObj.getTransform().setLocalPosition(new vec3(0, -h / 2 + 1.7, 0));
    const row = rowObj.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    const bs = new vec2(3.8, 2.4);
    row.direction = FlexDirection.Row;
    row.width = w - 1.2;
    row.height = bs.y;
    row.justifyContent = FlexJustify.Center;
    row.alignItems = FlexAlign.Center;
    row.columnGap = 0.3;
    this.rows.back = this.item(rowObj, 'BackRow', bs);
    this.buttons.back = createChildSceneObjectWithParentLayer('BackButton', this.rows.back);
    this.makeButton(this.buttons.back, 'Back', TINT_SECONDARY, bs, () => this.backEvent.invoke());
    this.rows.replay = this.item(rowObj, 'ReplayRow', bs);
    this.buttons.replay = createChildSceneObjectWithParentLayer('ReplayButton', this.rows.replay);
    this.makeButton(this.buttons.replay, 'Replay', TINT_SECONDARY, bs, () => this.replayEvent.invoke());
    this.rows.done = this.item(rowObj, 'DoneRow', bs);
    this.doneObj = createChildSceneObjectWithParentLayer('DoneButton', this.rows.done);
    this.buttons.done = this.doneObj;
    this.makeButton(this.doneObj, 'Done', TINT_PRIMARY, bs, () => this.doneEvent.invoke());
    row.refreshChildren();

    this.card.enabled = false;
    this.setLayout(this.halfX);
  }

  private item(parent: SceneObject, name: string, size: vec2): SceneObject {
    const r = createChildSceneObjectWithParentLayer(name, parent);
    const it = r.createComponent(FlexItem.getTypeName()) as FlexItem;
    it.overrideWidth = size.x;
    it.overrideHeight = size.y;
    it.flexShrink = 0;
    return r;
  }

  private makeButton(obj: SceneObject, label: string, tint: ButtonTint, size: vec2, onTap: () => void): Button {
    const b = obj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Capsule', style: 'Primary' });
    b.size = new vec3(size.x, size.y, 1);
    b.initialize();
    tintButton(b, tint);
    lightContent(addContentToElement(obj, { text: label, textSize: 30 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  private late(): void {
    this.tween.update();
    if (this.follow && this.follow.enabled) {
      this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
    }
    // a soft glow pulse on what to act on next (Done)
    if (this.doneObj && this.doneObj.enabled) {
      const p = 1 + 0.04 * Math.sin(getTime() * Math.PI * 2 * 0.8);
      this.doneObj.getTransform().setLocalScale(new vec3(p, p, 1));
    }
  }
}
