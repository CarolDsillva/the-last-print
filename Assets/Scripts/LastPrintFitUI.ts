// LastPrintFitUI - passive view for Preview & Fit (on the authored FitUI object).
// Shows: the assistant line under the scene, and beside the model ONE glass column (light
//   RoundedRectangle glass, same recipe as the guide's step card) holding, at one width and one
//   spacing: the size badge pill ("True size · 100%" green / "Zoomed 240% · not true size" amber),
//   a clearly labelled True size button, Clear (dimmed until something is measured) and Home.
//   Built from UIKit Button / RoundedRectangle / FlexLayout; it eases in, never pops.
// Emits: onTrueSize, onClear, onHome.
// Must not: hold state or decide anything; LastPrintFitMain pushes what it shows.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { RoundedRectangle } from 'UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { FlexLayout } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout';
import { FlexItem } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem';
import { FlexDirection, FlexJustify, FlexAlign } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, ButtonTint, TINT_PRIMARY, TINT_SECONDARY, TINT_VIEW } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT, VERDICT_COLORS } from './LastPrintTextUI';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';

const LOG = '[LastPrint] fitUI:';
const ROWS = 4; // badge, True size, Clear, Home

export type FitUIMode = { badgeText: string; badgeColor: string; measurements: number };

@component
export class LastPrintFitUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Fit UI – assistant line, size badge, True size, Clear, Home</span>')
  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Where the glass column sits, relative to this object (cm)')
  columnOffsetCm: vec2 = new vec2(12.5, 2);

  @input
  @hint('Height of the assistant line relative to this object (cm)')
  @widget(new SliderWidget(-20, 20, 0.5))
  assistantYCm: number = -13;

  @input
  @hint('Assistant line width (cm)')
  @widget(new SliderWidget(16, 50, 1))
  assistantWidthCm: number = 28;

  @input
  @hint('Width x height of every row in the column (cm)')
  rowCm: vec2 = new vec2(8.6, 2.5);

  @input
  @hint('Gap between rows and the glass padding (cm)')
  @widget(new SliderWidget(0.2, 1.5, 0.05))
  gapCm: number = 0.6;

  @input('vec4', '{0.75, 0.92, 1, 0.12}')
  @hint('Glass fill (light, low opacity)')
  @widget(new ColorWidget())
  glassColor: vec4 = new vec4(0.75, 0.92, 1, 0.12);

  @input
  @hint('The "Print it → Support guide" link under the column (cm)')
  printItSizeCm: vec2 = new vec2(10.4, 2.3);
  @ui.group_end

  private readonly trueSizeEvent = new Event<void>();
  readonly onTrueSize: PublicApi<void> = this.trueSizeEvent.publicApi();
  private readonly clearEvent = new Event<void>();
  readonly onClear: PublicApi<void> = this.clearEvent.publicApi();
  private readonly homeEvent = new Event<void>();
  readonly onHome: PublicApi<void> = this.homeEvent.publicApi();
  private readonly printItEvent = new Event<void>();
  /** After a green fit: go and print it, i.e. on to the Support Removal Guide. */
  readonly onPrintIt: PublicApi<void> = this.printItEvent.publicApi();
  private printItRoot!: SceneObject;
  private printItOn = false;

  private tween = new Tweener();
  private assistantText!: Text;
  private badgeText!: Text;
  private badgePill!: RoundedRectangle;
  private column!: SceneObject;
  private assistantRoot!: SceneObject;
  private clearButton!: Button;
  private lastAssistant = '';
  private lastBadge = '';

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => this.tween.update());
    this.createEvent('OnEnableEvent').bind(() => this.easeIn());
  }

  // ---------- public API ----------

  setAssistant(text: string): void {
    this.assistantText.text = text;
    if (text !== this.lastAssistant) print(`${LOG} assistant="${text}"`);
    this.lastAssistant = text;
  }

  setMode(m: FitUIMode): void {
    this.badgeText.text = m.badgeText;
    const c = VERDICT_COLORS[m.badgeColor] || LIGHT_TEXT;
    this.badgeText.textFill.color = c;
    this.badgePill.borderColor = new vec4(c.r, c.g, c.b, 0.95);
    this.badgePill.backgroundColor = new vec4(c.r * 0.16, c.g * 0.16, c.b * 0.16, 0.16);
    if (m.badgeText !== this.lastBadge) print(`${LOG} badge="${m.badgeText}"`);
    this.lastBadge = m.badgeText;
    this.clearButton.inactive = m.measurements === 0;
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.assistantRoot = createChildSceneObjectWithParentLayer('FitAssistantLine', root);
    this.assistantRoot.getTransform().setLocalPosition(new vec3(0, this.assistantYCm, 0));
    this.assistantText = makeLabel(this.assistantRoot, 'FitAssistantText', this.assistantWidthCm, 3.6, LIGHT_TEXT, 'center', 40);
    this.assistantText.horizontalOverflow = HorizontalOverflow.Wrap; // two short lines, never past the view edge

    const r = this.rowCm;
    const g = this.gapCm;
    const innerH = ROWS * r.y + (ROWS - 1) * g;
    this.column = createChildSceneObjectWithParentLayer('FitColumn', root);
    this.column.getTransform().setLocalPosition(new vec3(this.columnOffsetCm.x, this.columnOffsetCm.y, 0));

    // the glass the column sits on
    const glassObj = createChildSceneObjectWithParentLayer('FitColumnGlass', this.column);
    glassObj.getTransform().setLocalPosition(new vec3(0, 0, -0.2));
    const glass = this.glass(glassObj, new vec2(r.x + 2 * g + 0.4, innerH + 2 * g + 0.4), 1.2, this.glassColor);
    glass.border = true;
    glass.borderSize = 0.08;
    glass.borderColor = new vec4(0.55, 0.95, 1, 0.7);

    const colObj = createChildSceneObjectWithParentLayer('FitButtons', this.column);
    const col = colObj.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    col.direction = FlexDirection.Column;
    col.width = r.x;
    col.height = innerH;
    col.justifyContent = FlexJustify.Start;
    col.alignItems = FlexAlign.Center;
    col.rowGap = g;

    // row 1: the badge, a pill the same size as the buttons
    const badge = createChildSceneObjectWithParentLayer('SizeBadge', this.item(colObj, 'SizeBadgeRow'));
    const pillObj = createChildSceneObjectWithParentLayer('BadgePill', badge);
    pillObj.getTransform().setLocalPosition(new vec3(0, 0, -0.05));
    this.badgePill = this.glass(pillObj, r, r.y / 2, new vec4(0.5, 1, 0.6, 0.16));
    this.badgePill.border = true;
    this.badgePill.borderSize = 0.1;
    this.badgeText = makeLabel(badge, 'SizeBadgeText', r.x - 0.6, r.y - 0.7, VERDICT_COLORS.green, 'center', 30);

    this.makeButton(createChildSceneObjectWithParentLayer('TrueSizeButton', this.item(colObj, 'TrueSizeRow')),
      'True size', TINT_PRIMARY, () => this.trueSizeEvent.invoke());
    this.clearButton = this.makeButton(createChildSceneObjectWithParentLayer('FitClearButton', this.item(colObj, 'FitClearRow')),
      'Clear', TINT_SECONDARY, () => this.clearEvent.invoke());
    this.makeButton(createChildSceneObjectWithParentLayer('FitHomeButton', this.item(colObj, 'FitHomeRow')),
      'Home', TINT_SECONDARY, () => this.homeEvent.invoke());
    col.refreshChildren();
    this.clearButton.inactive = true;

    // under the column: the link to the guide, only after a green verdict (setPrintIt)
    this.printItRoot = createChildSceneObjectWithParentLayer('PrintItButton', this.column);
    this.printItRoot.getTransform().setLocalPosition(new vec3(0, -(innerH / 2 + g + 0.4 + this.printItSizeCm.y / 2 + 0.5), 0));
    const pb = this.printItRoot.createComponent(Button.getTypeName()) as Button;
    pb.setVariant({ theme: 'System3', shape: 'Capsule', style: 'Primary' });
    pb.size = new vec3(this.printItSizeCm.x, this.printItSizeCm.y, 1);
    pb.initialize();
    tintButton(pb, TINT_VIEW);
    lightContent(addContentToElement(this.printItRoot, { text: 'Print it → Support guide', textSize: 30 }), LIGHT_TEXT);
    pb.onTriggerUp.add(() => {
      if (!this.printItOn) return;
      print(`${LOG} tap PrintItButton`);
      this.printItEvent.invoke();
    });
    this.printItRoot.enabled = false;
  }

  /** Shows the "Print it → Support guide" link (after a green verdict) or hides it. */
  setPrintIt(on: boolean): void {
    if (on === this.printItOn) return;
    this.printItOn = on;
    this.printItRoot.enabled = on;
    if (on) {
      const t = this.printItRoot.getTransform();
      this.tween.run('printIt', EASE_MS, k => { const s = lerp(0.7, 1, k); t.setLocalScale(new vec3(s, s, s)); });
    }
    print(`${LOG} print-it link ${on ? 'shown' : 'hidden'}`);
  }

  /** Light glass: premultiplied fill (RoundedRectangle ignores fill alpha otherwise). */
  private glass(obj: SceneObject, size: vec2, corner: number, c: vec4): RoundedRectangle {
    const rr = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    rr.size = size;
    rr.cornerRadius = corner;
    const fill = new vec4(c.r * c.a, c.g * c.a, c.b * c.a, c.a);
    rr.gradient = false;
    rr.backgroundColor = fill;
    rr.initialize();
    rr.gradient = false;
    rr.backgroundColor = fill;
    return rr;
  }

  private item(parent: SceneObject, name: string): SceneObject {
    const o = createChildSceneObjectWithParentLayer(name, parent);
    const it = o.createComponent(FlexItem.getTypeName()) as FlexItem;
    it.overrideWidth = this.rowCm.x;
    it.overrideHeight = this.rowCm.y;
    it.flexShrink = 0;
    return o;
  }

  private makeButton(obj: SceneObject, label: string, tint: ButtonTint, onTap: () => void): Button {
    const b = obj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Capsule', style: 'Primary' });
    b.size = new vec3(this.rowCm.x, this.rowCm.y, 1);
    b.initialize();
    tintButton(b, tint);
    lightContent(addContentToElement(obj, { text: label, textSize: 36 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      if (b.inactive) return;
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  /** Column and line ease in (scale 0.85 -> 1) whenever the mode opens. */
  private easeIn(): void {
    const a = this.column.getTransform();
    const b = this.assistantRoot.getTransform();
    this.tween.run('in', EASE_MS, k => {
      const s = lerp(0.85, 1, k);
      a.setLocalScale(new vec3(s, s, s));
      b.setLocalScale(new vec3(s, s, s));
      const c = this.assistantText.textFill.color;
      this.assistantText.textFill.color = new vec4(c.r, c.g, c.b, k);
    });
  }
}
