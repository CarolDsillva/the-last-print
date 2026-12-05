// LastPrintFitUI - passive view for Preview & Fit (on the authored FitUI object).
// Shows: the assistant line along the top; beside the model a column with the size badge
//   ("True size · 100%" green / "Zoomed 240% · not true size" amber), a clearly labelled
//   True size button, Clear (once something is measured) and a small Home button. Built from
//   UIKit Button / FlexLayout; groups ease in, never pop.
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
import { lightContent, tintButton, ButtonTint, TINT_PRIMARY, TINT_SECONDARY } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT, VERDICT_COLORS } from './LastPrintTextUI';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';

const LOG = '[LastPrint] fitUI:';

export type FitUIMode = { badgeText: string; badgeColor: string; measurements: number };

@component
export class LastPrintFitUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Fit UI – assistant line, size badge, True size, Home</span>')
  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Where the side column sits, relative to this object (cm)')
  columnOffsetCm: vec2 = new vec2(15, 1);

  @input
  @hint('Height of the assistant line above this object (cm)')
  @widget(new SliderWidget(2, 20, 0.5))
  assistantYCm: number = 10;

  @input
  @hint('Assistant line width (cm)')
  @widget(new SliderWidget(16, 50, 1))
  assistantWidthCm: number = 30;

  @input
  @hint('Side-column button width x height (cm)')
  buttonCm: vec2 = new vec2(7.5, 2.6);

  @input('vec4', '{0.75, 0.92, 1, 0.12}')
  @hint('Badge glass fill (light, low opacity)')
  @widget(new ColorWidget())
  glassColor: vec4 = new vec4(0.75, 0.92, 1, 0.12);
  @ui.group_end

  private readonly trueSizeEvent = new Event<void>();
  readonly onTrueSize: PublicApi<void> = this.trueSizeEvent.publicApi();
  private readonly clearEvent = new Event<void>();
  readonly onClear: PublicApi<void> = this.clearEvent.publicApi();
  private readonly homeEvent = new Event<void>();
  readonly onHome: PublicApi<void> = this.homeEvent.publicApi();

  private tween = new Tweener();
  private assistantText!: Text;
  private badgeText!: Text;
  private badgeGlass!: RoundedRectangle;
  private column!: SceneObject;
  private assistantRoot!: SceneObject;
  private clearObj!: SceneObject;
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
    this.badgeGlass.borderColor = new vec4(c.r, c.g, c.b, 0.9);
    if (m.badgeText !== this.lastBadge) print(`${LOG} badge="${m.badgeText}"`);
    this.lastBadge = m.badgeText;
    this.clearObj.enabled = m.measurements > 0;
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.assistantRoot = createChildSceneObjectWithParentLayer('FitAssistantLine', root);
    this.assistantRoot.getTransform().setLocalPosition(new vec3(0, this.assistantYCm, 0));
    this.assistantText = makeLabel(this.assistantRoot, 'FitAssistantText', this.assistantWidthCm, 2.0, LIGHT_TEXT, 'center', 40);

    this.column = createChildSceneObjectWithParentLayer('FitColumn', root);
    this.column.getTransform().setLocalPosition(new vec3(this.columnOffsetCm.x, this.columnOffsetCm.y, 0));
    const bs = this.buttonCm;

    // the badge: a glass chip with the state in green / amber
    const badge = createChildSceneObjectWithParentLayer('SizeBadge', this.column);
    badge.getTransform().setLocalPosition(new vec3(0, 3 * (bs.y + 0.7), 0));
    const glassObj = createChildSceneObjectWithParentLayer('BadgeGlass', badge);
    glassObj.getTransform().setLocalPosition(new vec3(0, 0, -0.1));
    this.badgeGlass = glassObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle;
    this.badgeGlass.size = new vec2(bs.x + 3.5, bs.y + 0.4);
    this.badgeGlass.cornerRadius = (bs.y + 0.4) / 2;
    const g = this.glassColor;
    const fill = new vec4(g.r * g.a, g.g * g.a, g.b * g.a, g.a);
    this.badgeGlass.gradient = false;
    this.badgeGlass.backgroundColor = fill;
    this.badgeGlass.initialize();
    this.badgeGlass.gradient = false;
    this.badgeGlass.backgroundColor = fill;
    this.badgeGlass.border = true;
    this.badgeGlass.borderSize = 0.1;
    this.badgeText = makeLabel(badge, 'SizeBadgeText', bs.x + 2.5, bs.y - 0.6, VERDICT_COLORS.green, 'center', 34);

    const colObj = createChildSceneObjectWithParentLayer('FitButtons', this.column);
    colObj.getTransform().setLocalPosition(new vec3(0, bs.y + 0.7, 0));
    const col = colObj.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    col.direction = FlexDirection.Column;
    col.width = bs.x;
    col.height = 3 * bs.y + 2 * 0.7;
    col.justifyContent = FlexJustify.Start;
    col.alignItems = FlexAlign.Center;
    col.rowGap = 0.7;
    this.makeButton(createChildSceneObjectWithParentLayer('TrueSizeButton', this.item(colObj, 'TrueSizeRow', bs)),
      'True size', TINT_PRIMARY, bs, () => this.trueSizeEvent.invoke());
    this.clearObj = createChildSceneObjectWithParentLayer('FitClearButton', this.item(colObj, 'FitClearRow', bs));
    this.makeButton(this.clearObj, 'Clear', TINT_SECONDARY, bs, () => this.clearEvent.invoke());
    const homeSize = new vec2(bs.x * 0.7, bs.y);
    this.makeButton(createChildSceneObjectWithParentLayer('FitHomeButton', this.item(colObj, 'FitHomeRow', homeSize)),
      'Home', TINT_SECONDARY, homeSize, () => this.homeEvent.invoke());
    col.refreshChildren();
    this.clearObj.enabled = false;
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
    lightContent(addContentToElement(obj, { text: label, textSize: 38 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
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
