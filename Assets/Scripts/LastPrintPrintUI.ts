// LastPrintPrintUI - passive view that travels with the print (on the authored PrintUI object).
// Shows: the assistant line just above the print (always); once the print is placed, the layer
//   switch (Print · Supports · Contact points) in a column on the left and the one-hand fallbacks
//   (Turn 90°, Zoom 3x, Clear for the fit check) in a row under it. Groups fade in, never pop.
//   Built from UIKit Button / FlexLayout.
// Emits: onLayer(layer), onTurn, onZoom, onClear.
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

const LAYERS: { key: Layer; label: string; name: string }[] = [
  { key: 'print', label: 'Print', name: 'LayerPrintButton' },
  { key: 'supports', label: 'Supports', name: 'LayerSupportsButton' },
  { key: 'contacts', label: 'Contact points', name: 'LayerContactsButton' },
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
  @hint('Layer button width x height (cm)')
  layerButtonCm: vec2 = new vec2(8, 2.4);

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

  private tween = new Tweener();
  private assistantText!: Text;
  private assistantRoot!: SceneObject;
  private layerColumn!: SceneObject;
  private toolRow!: SceneObject;
  private clearRoot!: SceneObject;
  private zoomButton!: Button;
  private zoomLabel: any = null;
  private layerButtons: Record<string, Button> = {};
  private shown: Record<string, number> = { layers: 0, tools: 0 };
  private half = new vec3(4.3, 2.8, 2);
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

  /** Half size of the print as shown (cm): the UI sits just outside it. */
  setLayout(half: vec3): void {
    this.half = half;
    this.place();
  }

  setMode(m: PrintUIMode): void {
    // before the pull the hint stays over the centre ring (where the print should go); after, it rides with the print
    if (this.following !== m.placed) { this.following = m.placed; this.place(); }
    // the side controls only exist once the print is at the centre; while zoomed they make room
    this.fade('layers', m.placed && !m.zoomed, this.layerColumn);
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
    col.direction = FlexDirection.Column;
    col.width = this.layerButtonCm.x;
    col.height = 3 * this.layerButtonCm.y + 2 * 0.7;
    col.justifyContent = FlexJustify.Center;
    col.alignItems = FlexAlign.Center;
    col.rowGap = 0.7;
    for (const l of LAYERS) {
      const row = this.item(this.layerColumn, l.name.replace('Button', 'Row'), this.layerButtonCm);
      this.layerButtons[l.key] = this.makeButton(createChildSceneObjectWithParentLayer(l.name, row), l.label,
        TINT_CHIP_IDLE, this.layerButtonCm, () => this.layerEvent.invoke(l.key));
    }
    col.refreshChildren();

    this.toolRow = createChildSceneObjectWithParentLayer('ToolRow', root);
    const row = this.toolRow.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    row.direction = FlexDirection.Row;
    const tool = new vec2(6.4, 2.4);
    row.width = 3 * tool.x + 2 * 0.7;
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
    // before the pull it sits above the centre ring (radius about 6.5 cm)
    this.assistantRoot.getTransform().setLocalPosition(new vec3(0, this.following ? h.y + 2.4 : 8, 0.5));
    this.layerColumn.getTransform().setLocalPosition(new vec3(-(h.x + this.gapCm + this.layerButtonCm.x / 2), 0, 0.5));
    this.toolRow.getTransform().setLocalPosition(new vec3(0, -(h.y + this.gapCm + 1.2), 0.5));
  }

  private track(): void {
    if (!this.following || !this.follow || !this.follow.enabled) return;
    this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
  }
}
