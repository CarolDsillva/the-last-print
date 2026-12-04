// LastPrintPrintUI - passive view that travels with the active print (on the authored PrintUI object).
// Shows: the assistant line just above the print (always), the size label just under it, and a
//   controls column beside it (Turn 90°, scale slider + %, Remove supports; Back / Done in support
//   mode) plus Clear next to the assistant line. Built from UIKit Button / Slider / FlexLayout.
// Emits: onTurn, onScale(sliderValue 0..1), onScaleReleased, onRemoveSupports, onBack, onDone, onClear.
// Must not: hold domain state or decide anything; LastPrintMain pushes everything it shows.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { Slider } from 'UIKit.lspkg/Scripts/Components/Slider/Slider';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { FlexLayout } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout';
import { FlexItem } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem';
import { FlexDirection, FlexJustify, FlexAlign } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, TINT_PRIMARY, TINT_SECONDARY, TINT_CHIP_LIT } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT } from './LastPrintTextUI';

const LOG = '[LastPrint] printUI:';

export type PrintUIMode = { printOut: boolean; isDemo: boolean; supportsMode: boolean; measurements: number };

@component
export class LastPrintPrintUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Print UI – assistant line, size, controls</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('The ActivePrint object this UI follows (position only, stays facing the user)')
  follow: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Assistant line width (cm)')
  @widget(new SliderWidget(16, 50, 1))
  assistantWidthCm: number = 26;

  @input
  @hint('Gap between the print and the controls column (cm)')
  @widget(new SliderWidget(1, 10, 0.5))
  columnGapCm: number = 2.5;

  @input
  @hint('Button width x height (cm)')
  buttonSizeCm: vec2 = new vec2(9, 2.6);

  @input('vec4', '{1, 1, 1, 1}')
  @hint('Assistant line colour')
  @widget(new ColorWidget())
  assistantColor: vec4 = new vec4(1, 1, 1, 1);

  @input('vec4', '{0.88, 0.92, 0.97, 1}')
  @hint('Size and scale label colour')
  @widget(new ColorWidget())
  labelColor: vec4 = new vec4(0.88, 0.92, 0.97, 1);
  @ui.group_end

  private readonly turnEvent = new Event<void>();
  readonly onTurn: PublicApi<void> = this.turnEvent.publicApi();
  private readonly scaleEvent = new Event<number>();
  readonly onScale: PublicApi<number> = this.scaleEvent.publicApi();
  private readonly scaleReleasedEvent = new Event<void>();
  readonly onScaleReleased: PublicApi<void> = this.scaleReleasedEvent.publicApi();
  private readonly removeSupportsEvent = new Event<void>();
  readonly onRemoveSupports: PublicApi<void> = this.removeSupportsEvent.publicApi();
  private readonly backEvent = new Event<void>();
  readonly onBack: PublicApi<void> = this.backEvent.publicApi();
  private readonly doneEvent = new Event<void>();
  readonly onDone: PublicApi<void> = this.doneEvent.publicApi();
  private readonly clearEvent = new Event<void>();
  readonly onClear: PublicApi<void> = this.clearEvent.publicApi();

  private assistantText!: Text;
  private sizeText!: Text;
  private scaleText!: Text;
  private assistantRoot!: SceneObject;
  private sizeRoot!: SceneObject;
  private column!: SceneObject;
  private columnLayout!: FlexLayout;
  private clearRoot!: SceneObject;
  private slider!: Slider;
  private rows: Record<string, SceneObject> = {};
  private suppressSlider = false;
  private halfH = 4;
  private columnX = -8;
  private assistantY = 6.5;
  private lastText = '';

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => this.track());
  }

  // ---------- public API (pushed by LastPrintMain) ----------

  setAssistant(text: string): void {
    this.assistantText.text = text;
    if (text !== this.lastText) print(`${LOG} assistant="${text}"`);
    this.lastText = text;
  }

  setSizeText(text: string): void { this.sizeText.text = text; }
  setScaleText(text: string): void { this.scaleText.text = text; }

  /** Moves the slider knob without echoing onScale. */
  setSliderValue(v: number): void {
    this.suppressSlider = true;
    this.slider.updateCurrentValue(v, false);
    this.suppressSlider = false;
  }

  /** Where things sit around the print (root-local cm): label below, line above, column beside. */
  setLayout(halfHeightCm: number, halfWidthCm: number, assistantY: number, side: number = -1): void {
    this.halfH = halfHeightCm;
    this.assistantY = assistantY;
    this.columnX = (side < 0 ? -1 : 1) * (halfWidthCm + this.columnGapCm + this.buttonSizeCm.x / 2);
    this.place();
  }

  setMode(m: PrintUIMode): void {
    const show = (key: string, on: boolean) => { if (this.rows[key]) this.rows[key].enabled = on; };
    this.sizeRoot.enabled = m.printOut && !m.supportsMode;
    this.column.enabled = m.printOut;
    show('turn', m.printOut && !m.supportsMode);
    show('scale', m.printOut && !m.supportsMode);
    show('remove', m.printOut && m.isDemo && !m.supportsMode);
    show('back', m.supportsMode);
    show('done', m.supportsMode);
    this.clearRoot.enabled = m.measurements > 0 && !m.supportsMode;
    this.columnLayout.refreshChildren();
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.assistantRoot = createChildSceneObjectWithParentLayer('AssistantLine', root);
    this.assistantText = makeLabel(this.assistantRoot, 'AssistantText', this.assistantWidthCm, 2.2, this.assistantColor);
    this.sizeRoot = createChildSceneObjectWithParentLayer('SizeLabel', root);
    this.sizeText = makeLabel(this.sizeRoot, 'SizeText', 16, 1.4, this.labelColor);

    this.clearRoot = createChildSceneObjectWithParentLayer('ClearButton', root);
    this.makeButton(this.clearRoot, 'Clear', TINT_SECONDARY, new vec2(6, 2.2), () => this.clearEvent.invoke());

    this.column = createChildSceneObjectWithParentLayer('Controls', root);
    const w = this.buttonSizeCm.x;
    this.columnLayout = this.column.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    this.columnLayout.direction = FlexDirection.Column;
    this.columnLayout.width = w;
    this.columnLayout.height = 16;
    this.columnLayout.justifyContent = FlexJustify.Center;
    this.columnLayout.alignItems = FlexAlign.Center;
    this.columnLayout.rowGap = 0.8;

    this.rows.turn = this.row('TurnRow', this.buttonSizeCm.y);
    this.makeButton(this.child(this.rows.turn, 'TurnButton'), 'Turn 90°', TINT_PRIMARY, this.buttonSizeCm,
      () => this.turnEvent.invoke());

    this.rows.scale = this.row('ScaleRow', 4.2);
    const scaleCol = this.rows.scale.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    scaleCol.direction = FlexDirection.Column;
    scaleCol.alignItems = FlexAlign.Center;
    scaleCol.justifyContent = FlexJustify.Center;
    scaleCol.rowGap = 0.3;
    const pctObj = this.child(this.rows.scale, 'ScaleLabel');
    const pctItem = pctObj.createComponent(FlexItem.getTypeName()) as FlexItem;
    pctItem.overrideWidth = w;
    pctItem.overrideHeight = 1.4;
    this.scaleText = makeLabel(pctObj, 'ScaleText', w, 1.4, this.labelColor);
    const sliderObj = this.child(this.rows.scale, 'ScaleSlider');
    const sItem = sliderObj.createComponent(FlexItem.getTypeName()) as FlexItem;
    sItem.overrideWidth = w;
    sItem.overrideHeight = 2.2;
    this.slider = sliderObj.createComponent(Slider.getTypeName()) as Slider;
    this.slider.size = new vec3(w, 2.2, 1);
    this.slider.initialize();
    this.slider.currentValue = 0.5;
    this.slider.onValueChange.add((v: number) => { if (!this.suppressSlider) this.scaleEvent.invoke(v); });
    this.slider.onTriggerUp.add(() => this.scaleReleasedEvent.invoke());
    scaleCol.refreshChildren();

    this.rows.remove = this.row('RemoveRow', this.buttonSizeCm.y);
    this.makeButton(this.child(this.rows.remove, 'RemoveSupportsButton'), 'Remove supports', TINT_CHIP_LIT,
      this.buttonSizeCm, () => this.removeSupportsEvent.invoke());
    this.rows.back = this.row('BackRow', this.buttonSizeCm.y);
    this.makeButton(this.child(this.rows.back, 'BackButton'), 'Back', TINT_SECONDARY, this.buttonSizeCm,
      () => this.backEvent.invoke());
    this.rows.done = this.row('DoneRow', this.buttonSizeCm.y);
    this.makeButton(this.child(this.rows.done, 'DoneButton'), 'Done', TINT_PRIMARY, this.buttonSizeCm,
      () => this.doneEvent.invoke());
    this.columnLayout.refreshChildren();

    this.setMode({ printOut: false, isDemo: false, supportsMode: false, measurements: 0 });
    this.place();
  }

  private row(name: string, h: number): SceneObject {
    const r = createChildSceneObjectWithParentLayer(name, this.column);
    const item = r.createComponent(FlexItem.getTypeName()) as FlexItem;
    item.overrideWidth = this.buttonSizeCm.x;
    item.overrideHeight = h;
    item.flexShrink = 0;
    return r;
  }

  private child(parent: SceneObject, name: string): SceneObject {
    return createChildSceneObjectWithParentLayer(name, parent);
  }

  private makeButton(obj: SceneObject, label: string, tint: typeof TINT_PRIMARY, size: vec2, onTap: () => void): Button {
    const b = obj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Capsule', style: 'Primary' });
    b.size = new vec3(size.x, size.y, 1);
    b.initialize();
    tintButton(b, tint);
    lightContent(addContentToElement(obj, { text: label, textSize: 40 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  private place(): void {
    this.assistantRoot.getTransform().setLocalPosition(new vec3(0, this.assistantY, 0.5));
    this.sizeRoot.getTransform().setLocalPosition(new vec3(0, -this.halfH - 1.6, 0.5));
    this.column.getTransform().setLocalPosition(new vec3(this.columnX, 0, 0.5));
    this.clearRoot.getTransform().setLocalPosition(new vec3(this.assistantWidthCm / 2 + 3.5, this.assistantY, 0.5));
  }

  private track(): void {
    if (!this.follow || !this.follow.enabled) return;
    this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
  }
}
