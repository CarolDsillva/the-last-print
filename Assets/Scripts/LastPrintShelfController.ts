// LastPrintShelfController - on the authored Shelf SceneObject.
// Owns: the small floating shelf with the three prints at reduced size, one big pinch target per
//   print (collider then Interactable), hover highlight, and the "pinched a print" event.
// @inputs: item scale, spacing, colours. Names under the items are drawn by LastPrintShelfUI.
// Must not: decide what happens when a print is pinched (LastPrintMain does).
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Interactable } from 'InteractionKit.lspkg/Components/Interaction/Interactable/Interactable';
import { MeshPart, RGBA, Geo } from './meshes/meshKit';
import { drawBracketBody, drawBracketHook, drawVase, drawStand } from './meshes/printMeshes';
import { PRINTS, PrintModel } from './core/prints';

const LOG = '[LastPrint] shelf:';

export type ShelfItemInfo = { id: string; name: string; localPos: vec3; heightCm: number };

/** Draw function for a print's full shape (used on the shelf and by the active print). */
export function drawPrint(id: string): ((g: Geo, c: RGBA) => void)[] {
  switch (id) {
    case 'bracket': return [drawBracketBody, drawBracketHook];
    case 'vase': return [drawVase];
    default: return [drawStand];
  }
}

/** Offset from a print's base-centre origin to its bounding-box centre, in cm. */
export function printCentreCm(p: PrintModel): vec3 {
  // bracket: origin is the base centre of the back face, depth runs out from the wall (+z)
  const z = p.id === 'bracket' ? p.sizeMm.d / 20 : 0;
  return new vec3(0, p.sizeMm.h / 20, z);
}

@component
export class LastPrintShelfController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Shelf – the three prints</span>')
  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Size of the prints on the shelf (1 = true size)')
  @widget(new SliderWidget(0.2, 1, 0.05))
  itemScale: number = 0.4;

  @input
  @hint('Distance between prints on the shelf (cm)')
  @widget(new SliderWidget(4, 16, 0.5))
  spacingCm: number = 8;

  @input('vec4', '{0.92, 0.96, 1, 0.6}')
  @hint('Print colour on the shelf')
  @widget(new ColorWidget())
  printColor: vec4 = new vec4(0.92, 0.96, 1, 0.6);

  @input('vec4', '{1, 1, 1, 0.95}')
  @hint('Print colour while aimed at')
  @widget(new ColorWidget())
  hoverColor: vec4 = new vec4(1, 1, 1, 0.95);

  @input('vec4', '{0.9, 0.9, 0.92, 0.35}')
  @hint('Shelf board colour')
  @widget(new ColorWidget())
  boardColor: vec4 = new vec4(0.9, 0.9, 0.92, 0.35);
  @ui.group_end

  private readonly pickEvent = new Event<string>();
  readonly onPick: PublicApi<string> = this.pickEvent.publicApi();

  private material: Material | null = null;
  private items: ShelfItemInfo[] = [];
  private parts: Record<string, MeshPart[]> = {};

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    const so = this.getSceneObject();
    const n = PRINTS.length;
    const width = this.spacingCm * n;
    const board = new MeshPart(so, 'ShelfBoard', this.material, [this.boardColor.r, this.boardColor.g, this.boardColor.b, 1],
      (g, c) => g.boxMinMax(-width / 2, -0.6, -3, width / 2, 0, 3, c));
    board.setAlpha(this.boardColor.a);
    PRINTS.forEach((p, i) => this.buildItem(p, (i - (n - 1) / 2) * this.spacingCm));
    print(`${LOG} ${n} prints at ${Math.round(this.itemScale * 100)}%`);
  }

  itemInfo(): ShelfItemInfo[] {
    return this.items.slice();
  }

  /** Shows or hides the whole shelf (with its labels); hidden while supports come off. */
  setVisible(on: boolean): void {
    this.getSceneObject().enabled = on;
  }

  /** Marks the print that is out (dimmed on the shelf). */
  setOut(id: string | null): void {
    for (const p of PRINTS) this.tint(p.id, false, p.id === id ? 0.25 : this.printColor.a);
  }

  private buildItem(p: PrintModel, x: number): void {
    const s = this.itemScale;
    const item = global.scene.createSceneObject('ShelfItem_' + p.id);
    item.setParent(this.getSceneObject());
    const h = (p.sizeMm.h / 10) * s;
    item.getTransform().setLocalPosition(new vec3(x, h / 2, 0));
    // collider first (big target: at least 6 cm), then Interactable
    const col = item.createComponent('Physics.ColliderComponent') as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = new vec3(Math.max(6, (p.sizeMm.w / 10) * s + 2), Math.max(6, h + 2), Math.max(5, (p.sizeMm.d / 10) * s + 2));
    col.shape = box;
    col.fitVisual = false;
    const it = item.createComponent(Interactable.getTypeName()) as Interactable;
    it.onHoverEnter.add(() => this.tint(p.id, true));
    it.onHoverExit.add(() => this.tint(p.id, false));
    it.onTriggerStart.add(() => {
      print(`${LOG} pinched ${p.id}`);
      this.pickEvent.invoke(p.id);
    });
    // visual: a scaled wrapper (no collider on it) holding the print at its base-centre origin
    const mini = global.scene.createSceneObject('Mini_' + p.id);
    mini.setParent(item);
    const mt = mini.getTransform();
    const ctr = printCentreCm(p);
    mt.setLocalPosition(new vec3(-ctr.x * s, -h / 2, -ctr.z * s));
    mt.setLocalScale(new vec3(s, s, s));
    const c = this.printColor;
    this.parts[p.id] = drawPrint(p.id).map((d, k) => {
      const part = new MeshPart(mini, 'Part' + k, this.material, [c.r, c.g, c.b, 1], d);
      part.setAlpha(c.a);
      return part;
    });
    this.items.push({ id: p.id, name: p.name, localPos: new vec3(x, 0, 0), heightCm: h });
  }

  private tint(id: string, hover: boolean, alpha?: number): void {
    const c = hover ? this.hoverColor : this.printColor;
    for (const part of this.parts[id] || []) {
      part.setColor([c.r, c.g, c.b, 1]);
      part.setAlpha(alpha !== undefined ? alpha : c.a);
    }
  }
}
