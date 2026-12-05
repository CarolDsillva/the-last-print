// LastPrintPrintUI - passive view that travels with the print (on the authored PrintUI object).
// Shows: the assistant line just above the print (always); once the print is placed, one row of
//   big targets under the guide strip: a cyan View toggle that cycles Print -> Supports -> Contact
//   points (its label is the layer you are looking at; it glows brighter for a moment after a change),
//   a small zoom icon (3× / 1:1) and Home. Home also shows before the pull, under the centre ring.
//   Groups fade in, never pop. Built from UIKit Button / FlexLayout.
// Emits: onLayer(next layer), onZoom, onHome.
// Must not: hold domain state or decide anything; LastPrintMain pushes everything it shows.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { FlexLayout } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout';
import { FlexItem } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem';
import { FlexDirection, FlexJustify, FlexAlign } from 'UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, ButtonTint, TINT_SECONDARY, TINT_VIEW, TINT_VIEW_LIT } from './LastPrintUIStyle';
import { makeLabel } from './LastPrintTextUI';
import { Tweener, EASE_MS, lerp } from './LastPrintTween';
import type { Layer } from './core/session';

const LOG = '[LastPrint] printUI:';

export type PrintUIMode = { placed: boolean; zoomed: boolean; layer: Layer };

const ORDER: Layer[] = ['print', 'supports', 'contacts'];
const LABEL: Record<string, string> = { print: 'View: Print', supports: 'View: Supports', contacts: 'View: Contact points' };

@component
export class LastPrintPrintUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Print UI – assistant line, View toggle, zoom icon, Home</span>')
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
  assistantWidthCm: number = 20;

  @input
  @hint('How far below the print the View row sits (cm, below the guide strip)')
  @widget(new SliderWidget(2, 20, 0.5))
  rowDropCm: number = 9.5;

  @input
  @hint('View toggle width x height (cm)')
  viewButtonCm: vec2 = new vec2(10, 2.8);

  @input('vec4', '{1, 1, 1, 1}')
  @hint('Assistant line colour')
  @widget(new ColorWidget())
  assistantColor: vec4 = new vec4(1, 1, 1, 1);
  @ui.group_end

  private readonly layerEvent = new Event<Layer>();
  /** The next layer in the cycle Print -> Supports -> Contact points. */
  readonly onLayer: PublicApi<Layer> = this.layerEvent.publicApi();
  private readonly zoomEvent = new Event<void>();
  readonly onZoom: PublicApi<void> = this.zoomEvent.publicApi();
  private readonly homeEvent = new Event<void>();
  /** The Home button (LastPrintApp goes back to the home screen). */
  readonly onHome: PublicApi<void> = this.homeEvent.publicApi();

  private tween = new Tweener();
  private assistantText!: Text;
  private assistantRoot!: SceneObject;
  private viewRow!: SceneObject;
  private homeRoot!: SceneObject;
  private homeRowSlot!: SceneObject;
  private viewButton!: Button;
  private contents: { [name: string]: any } = {};
  private shown = 0;
  private half = new vec3(4.3, 2.8, 2);
  private rowW = 0;
  private lastText = '';
  private layer: Layer = 'supports';
  private lastZoomed = false;
  private following = false;
  private litUntil = -1;

  onAwake(): void {
    this.build();
    this.createEvent('LateUpdateEvent').bind(() => { this.tween.update(); this.track(); this.glow(); });
  }

  // ---------- public API (pushed by LastPrintMain) ----------

  setAssistant(text: string): void {
    this.assistantText.text = text;
    this.assistantRoot.enabled = text.length > 0;
    if (text !== this.lastText) print(`${LOG} assistant="${text}"`);
    this.lastText = text;
  }

  /** Half size of the print stage as shown (cm). */
  setLayout(half: vec3): void {
    this.half = half;
    this.place();
  }

  setMode(m: PrintUIMode): void {
    // before the pull the hint stays over the centre ring (where the print should go); after, it rides with the print
    if (this.following !== m.placed) { this.following = m.placed; this.place(); }
    this.fade(m.placed);
    if (m.layer !== this.layer) {
      this.layer = m.layer;
      this.litUntil = getTime() + 0.6; // a brighter cyan glow for a moment: the view changed
      tintButton(this.viewButton, TINT_VIEW_LIT);
    }
    this.setText('ViewButton', LABEL[m.layer]);
    if (m.zoomed !== this.lastZoomed) {
      this.setText('ZoomButton', m.zoomed ? '1:1' : '3×');
      this.lastZoomed = m.zoomed;
    }
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    this.assistantRoot = createChildSceneObjectWithParentLayer('AssistantLine', root);
    // over the part, at most assistantWidthCm wide: wraps to two lines rather than running past the display edge
    this.assistantText = makeLabel(this.assistantRoot, 'AssistantText', this.assistantWidthCm, 3.0, this.assistantColor, 'center', 40);
    this.assistantText.sizeToFit = false;
    this.assistantText.horizontalOverflow = HorizontalOverflow.Wrap;

    this.viewRow = createChildSceneObjectWithParentLayer('ViewRow', root);
    const row = this.viewRow.createComponent(FlexLayout.getTypeName()) as FlexLayout;
    row.direction = FlexDirection.Row;
    const v = this.viewButtonCm;
    const zoom = new vec2(3.4, v.y);
    const home = new vec2(5.2, v.y);
    const gap = 0.8;
    this.rowW = v.x + zoom.x + home.x + 2 * gap;
    row.width = this.rowW;
    row.height = v.y;
    row.justifyContent = FlexJustify.Center;
    row.alignItems = FlexAlign.Center;
    row.columnGap = gap;
    const viewObj = createChildSceneObjectWithParentLayer('ViewButton', this.item(this.viewRow, 'ViewSlot', v));
    this.viewButton = this.makeButton(viewObj, LABEL.supports, TINT_VIEW, v, () => {
      const next = ORDER[(ORDER.indexOf(this.layer) + 1) % ORDER.length];
      this.layerEvent.invoke(next);
    });
    const zoomObj = createChildSceneObjectWithParentLayer('ZoomButton', this.item(this.viewRow, 'ZoomSlot', zoom));
    this.makeButton(zoomObj, '3×', TINT_SECONDARY, zoom, () => this.zoomEvent.invoke());
    this.homeRowSlot = this.item(this.viewRow, 'HomeSlot', home);
    row.refreshChildren();

    // Home: one button that sits in the row once placed, and under the centre ring before the pull
    this.homeRoot = createChildSceneObjectWithParentLayer('HomeButton', root);
    this.makeButton(this.homeRoot, 'Home', TINT_SECONDARY, home, () => this.homeEvent.invoke());

    this.viewRow.enabled = false;
    this.place();
  }

  /** Button labels go through UIKit ElementContent (its Text is built later, on initialise). */
  private setText(name: string, text: string): void {
    const c = this.contents[name];
    if (c && c.text !== text) c.text = text;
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
    this.contents[obj.name] = lightContent(addContentToElement(obj, { text: label, textSize: 36 }), new vec4(1, 1, 1, 1));
    b.onTriggerUp.add(() => {
      print(`${LOG} tap ${obj.name}`);
      onTap();
    });
    return b;
  }

  /** The View row eases in (scale + enable), so nothing pops. */
  private fade(on: boolean): void {
    const target = on ? 1 : 0;
    if (this.shown === target) return;
    this.shown = target;
    const so = this.viewRow;
    so.enabled = true;
    const t = so.getTransform();
    this.tween.run('row', EASE_MS, k => {
      const s = lerp(on ? 0.6 : 1, on ? 1 : 0.6, k);
      t.setLocalScale(new vec3(s, s, s));
    }, () => { so.enabled = on; });
  }

  private glow(): void {
    if (this.litUntil > 0 && getTime() > this.litUntil) {
      this.litUntil = -1;
      tintButton(this.viewButton, TINT_VIEW);
    }
  }

  private place(): void {
    const h = this.half;
    this.assistantRoot.getTransform().setLocalPosition(this.following ? new vec3(0, h.y + 2.6, 0.5) : new vec3(0, 8, 0.5));
    const rowY = -(h.y + this.rowDropCm);
    this.viewRow.getTransform().setLocalPosition(new vec3(0, rowY, 0.5));
    // Home rides in the row's last slot once placed; under the centre ring before the pull
    if (this.following) {
      this.homeRoot.setParent(this.homeRowSlot);
      this.homeRoot.getTransform().setLocalPosition(vec3.zero());
    } else {
      this.homeRoot.setParent(this.getSceneObject());
      this.homeRoot.getTransform().setLocalPosition(new vec3(0, -9, 0.5));
    }
  }

  private track(): void {
    if (!this.following || !this.follow || !this.follow.enabled) return;
    this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
  }
}
