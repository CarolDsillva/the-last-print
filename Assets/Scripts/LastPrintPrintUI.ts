// LastPrintPrintUI - passive view that travels with the print (on the authored PrintUI object).
// Shows: the assistant line just above the print (always); once the print is placed, the layer
//   switch (Print · Supports · Contact points) in a column on the left and the one-hand fallbacks
//   (Turn 90°, Zoom 3x, Clear for the fit check) in a row under it. Groups fade in, never pop.
//   Built from UIKit Button / FlexLayout.
// Emits: onLayer(layer), onTurn, onZoom, onClear, onHome (small Home button under the controls).
// Must not: hold domain state or decide anything; LastPrintMain pushes everything it shows.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { FlexLayout } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout';
import { FlexItem } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem';
import { FlexDirection, FlexJustify, FlexAlign } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, ButtonTint, TINT_PRIMARY, TINT_SECONDARY, TINT_CHIP_IDLE, TINT_CHIP_LIT } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT } from './LastPrintTextUI';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';
import type { Layer } from './core/session';

const LOG = '[LastPrint] printUI:';

export type PrintUIMode = { placed: boolean; zoomed: boolean; layer: Layer; measurements: number };

const LAYERS: { key: Layer; label: string; name: string; width: number }[] = [
  { key: 'print', label: 'Print', name: 'LayerPrintButton', width: 5.2 },
  { key: 'supports', label: 'Supports', name: 'LayerSupportsButton', width: 6.6 },
  { key: 'contacts', label: 'Contact points', name: 'LayerContactsButton', width: 8.6 },
];

@component
export class LastPrintPrintUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Print UI – assistant line, layer switch, Turn / Zoom</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('The Print object this UI follows (position only, stays facing the user)')
  follow: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Assistant line width (cm)')
  @widget(new SliderWidget(16, 50, 1))
  assistantWidthCm: number = 24;

  @input
  @hint('Gap between the print and the controls (cm)')
  @widget(new SliderWidget(0.5, 8, 0.5))
  gapCm: number = 1.5;

  @input
  @hint('Layer button height (cm); widths fit each label')
  @widget(new SliderWidget(1.6, 4, 0.1))
  layerButtonHeightCm: number = 2.4;

  @input('vec4', '{1, 1, 1, 1}')
  @hint('Assistant line colour')
  @widget(new ColorWidget())
  assistantColor: vec4 = new vec4(1, 1, 1, 1);
  @ui.group_end

  private readonly layerEvent = new Event<Layer>();
  readonly onLayer: PublicApi<Layer> = this.layerEvent.publicApi();
  private readonly turnEvent = new Event<void>();
  readonly onTurn: PublicApi<void> = this.turnEvent.publicApi();
  private readonly zoomEvent = new Event<void>();
  readonly onZoom: PublicApi<void> = this.zoomEvent.publicApi();
  private readonly clearEvent = new Event<void>();
  readonly onClear: PublicApi<void> = this.clearEvent.publicApi();
  private readonly homeEvent = new Event<void>();
  /** The small Home button (LastPrintApp goes back to the home screen). */
  readonly onHome: PublicApi<void> = this.homeEvent.publicApi();

  private tween = new Tweener();
  private assistantText!: Text;
  private assistantRoot!: SceneObject;
  private layerColumn!: SceneObject;
  private toolRow!: SceneObject;
  private clearRoot!: SceneObject;
  private homeRoot!: SceneObject;
  private zoomButton!: Button;
  private zoomLabel: any = null;
  private layerButtons: Record<string, Button> = {};
  private shown: Record<string, number> = { layers: 0, tools: 0 };
  private half = new vec3(4.3, 2.8, 2);
  private rightCm = 19;      // right edge of the whole composition (the step card), relative to the print
  private layerRowW = 0;
  private toolRowW = 0;
  private lastText = '';
  private lastLayer: Layer | null = null;
  private lastZoomed = false;
  private following = false;

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => { this.tween.update(); this.track(); });
  }

  // ---------- public API (pushed by LastPrintMain) ----------

  setAssistant(text: string): void {
    this.assistantText.text = text;
    if (text !== this.lastText) print(`${LOG} assistant="${text}"`);
    this.lastText = text;
  }

  /** Half size of the print stage as shown (cm), and the right edge of the composition (the step card). */
  setLayout(half: vec3, rightCm?: number): void {
    this.half = half;
    if (rightCm !== undefined) this.rightCm = rightCm;
    this.place();
  }

  setMode(m: PrintUIMode): void {
    // before the pull the hint stays over the centre ring (where the print should go); after, it rides with the print
    if (this.following !== m.placed) { this.following = m.placed; this.place(); }
    // the controls only exist once the print is at the centre; the layer switch stays, zoomed or not
    this.fade('layers', m.placed, this.layerColumn);
    this.fade('tools', m.placed, this.toolRow);
    this.clearRoot.enabled = m.placed && m.measurements > 0;
    if (m.layer !== this.lastLayer) {
      for (const l of LAYERS) tintButton(this.layerButtons[l.key], l.key === m.layer ? TINT_CHIP_LIT : TINT_CHIP_IDLE);
      this.lastLayer = m.layer;
    }
    if (!this.zoomLabel) this.zoomLabel = this.findText(this.zoomButton.getSceneObject());
    if (m.zoomed !== this.lastZoomed && this.zoomLabel) {
      this.zoomLabel.text = m.zoomed ? 'True size' : 'Zoom 3×';
      this.lastZoomed = m.zoomed;
    }
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.assistantRoot = createChildSceneObjectWithParentLayer('AssistantLine', root);
    this.assistantText = makeLabel(this.assistantRoot, 'AssistantText', this.assistantWidthCm, 2.2, this.assistantColor);

    this.layerColumn = createChildSceneObjectWithParentLayer('LayerSwitch', root);
    const col = this.layerColumn.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    // a row under the print (Print · Supports · Contact points), left-aligned with it
    col.direction = FlexDirection.Row;
    const gap = 0.6;
    this.layerRowW = LAYERS.reduce((a, l) => a + l.width, 0) + gap * (LAYERS.length - 1);
    col.width = this.layerRowW;
    col.height = this.layerButtonHeightCm;
    col.justifyContent = FlexJustify.Center;
    col.alignItems = FlexAlign.Center;
    col.columnGap = gap;
    for (const l of LAYERS) {
      const size = new vec2(l.width, this.layerButtonHeightCm);
      const row = this.item(this.layerColumn, l.name.replace('Button', 'Row'), size);
      this.layerButtons[l.key] = this.makeButton(createChildSceneObjectWithParentLayer(l.name, row), l.label,
        TINT_CHIP_IDLE, size, () => this.layerEvent.invoke(l.key));
    }
    col.refreshChildren();

    this.toolRow = createChildSceneObjectWithParentLayer('ToolRow', root);
    const row = this.toolRow.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    row.direction = FlexDirection.Row;
    const tool = new vec2(6.4, 2.4);
    this.toolRowW = 3 * tool.x + 2 * 0.7;
    row.width = this.toolRowW;
    row.height = tool.y;
    row.justifyContent = FlexJustify.Center;
    row.alignItems = FlexAlign.Center;
    row.columnGap = 0.7;
    this.makeButton(createChildSceneObjectWithParentLayer('TurnButton', this.item(this.toolRow, 'TurnRow', tool)), 'Turn 90°',
      TINT_PRIMARY, tool, () => this.turnEvent.invoke());
    const zoomObj = createChildSceneObjectWithParentLayer('ZoomButton', this.item(this.toolRow, 'ZoomRow', tool));
    this.zoomButton = this.makeButton(zoomObj, 'Zoom 3×', TINT_PRIMARY, tool, () => this.zoomEvent.invoke());
    const clearRow = this.item(this.toolRow, 'ClearRow', tool);
    this.clearRoot = createChildSceneObjectWithParentLayer('ClearButton', clearRow);
    this.makeButton(this.clearRoot, 'Clear', TINT_SECONDARY, tool, () => this.clearEvent.invoke());
    row.refreshChildren();

    // Home: a small button of its own (always there, even before the pull), under the controls
    this.homeRoot = createChildSceneObjectWithParentLayer('HomeButton', root);
    this.makeButton(this.homeRoot, 'Home', TINT_SECONDARY, new vec2(4.6, 2.2), () => this.homeEvent.invoke());

    this.zoomLabel = this.findText(zoomObj);
    this.layerColumn.enabled = false;
    this.toolRow.enabled = false;
    this.place();
  }

  private findText(so: SceneObject): any {
    const t = so.getComponent('Component.Text');
    if (t) return t;
    for (let i = 0; i < so.getChildrenCount(); i++) {
      const r = this.findText(so.getChild(i));
      if (r) return r;
    }
    return null;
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
    lightContent(addContentToElement(obj, { text: label, textSize: 36 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  /** Fade a group in or out (eased scale + enable), so nothing pops. */
  private fade(key: string, on: boolean, so: SceneObject): void {
    const target = on ? 1 : 0;
    if (this.shown[key] === target && !this.tween.isRunning(key)) return;
    const from = this.shown[key];
    if (from === target) return;
    this.shown[key] = target;
    so.enabled = true;
    const t = so.getTransform();
    this.tween.run(key, EASE_MS, k => {
      const s = lerp(on ? 0.6 : 1, on ? 1 : 0.6, k);
      t.setLocalScale(new vec3(s, s, s));
    }, () => { so.enabled = on; });
  }

  private place(): void {
    const h = this.half;
    // centred over the print + card; before the pull it floats above the centre ring (radius about 6.5 cm),
    // after it rides just above the print. Both rows sit under the print, left-aligned with it, so the whole composition
    // stays narrow enough for the display's field of view.
    const midX = (this.rightCm - h.x) / 2;
    this.assistantRoot.getTransform().setLocalPosition(this.following ? new vec3(midX, h.y + 2.4, 0.5) : new vec3(midX, 8, 0.5));
    const layerY = -(h.y + this.gapCm + this.layerButtonHeightCm / 2);
    this.layerColumn.getTransform().setLocalPosition(new vec3(-h.x + this.layerRowW / 2, layerY, 0.5));
    const toolY = layerY - this.layerButtonHeightCm - 0.7;
    this.toolRow.getTransform().setLocalPosition(new vec3(-h.x + this.toolRowW / 2, toolY, 0.5));
    // under the tool row once placed; under the centre ring before the pull
    this.homeRoot.getTransform().setLocalPosition(this.following
      ? new vec3(-h.x + 2.3, toolY - this.layerButtonHeightCm - 0.6, 0.5)
      : new vec3(0, -9, 0.5));
  }

  private track(): void {
    if (!this.following || !this.follow || !this.follow.enabled) return;
    this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
  }
}
