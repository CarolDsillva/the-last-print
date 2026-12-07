// LastPrintHomeUI - the home screen (on the authored Home object), shown first.
// Shows: "The Last Print" in light type with "Your 3D printing assistant." under it, and two large
//   glass tiles side by side, angled slightly toward the user. Each tile is a UIKit Button (Rectangle)
//   that glows softly on hover and press, with an accent bar along its top edge, its model turning
//   on a glowing base ring inside the tile, a small accent eyebrow ("BEFORE YOU PRINT" /
//   "AFTER IT PRINTS"), a title and one line: Preview & Fit (the perfume shelf, cyan) and
//   Support Removal Guide (the Support Test part + supports, pink).
//   On hover a tile lifts (1.03), its accent brightens and its model rises and turns faster.
//   A short accent rule sits under the subtitle; a small footer says what is a stand-in.
//   Everything eases and fades in over about 300 ms each time the screen opens.
// Emits: onOpenFit, onOpenGuide.
// Must not: switch modes itself (LastPrintApp does) or hold any state beyond its own animation.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { tintButton, ButtonTint } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT } from './LastPrintTextUI';
import { MeshPart, RGBA } from './meshes/meshKit';
import { drawMiniPart, drawMiniTrunks, drawMiniTips, drawFlatRing, drawUnitDisc, drawBox } from './meshes/fitMeshes';
import { Tweener, lerp } from './LastPrintTween';

const LOG = '[LastPrint] home:';
const rgba = (c: vec4): RGBA => [c.r, c.g, c.b, 1];
const pm = (c: vec4, a: number): vec4 => new vec4(c.r * a, c.g * a, c.b * a, a);

type Card = { root: SceneObject; spin: SceneObject; title: Text; line: Text; eyebrow: Text; accent: vec4;
  fades: { set: (a: number) => void }[]; glow: { set: (a: number) => void }[]; lift: number; hover: boolean; hoverK: number; yaw: number; phase: number; angle: number };

@component
export class LastPrintHomeUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Home – title and the two mode cards</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @hint('The perfume-shelf mesh for the Preview & Fit card')
  shelfMesh: RenderMesh;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Tile width x height (cm)')
  tileSizeCm: vec2 = new vec2(14, 12);

  @input
  @hint('Gap between the two cards (cm)')
  @widget(new SliderWidget(1, 10, 0.5))
  cardGapCm: number = 3;

  @input
  @hint('Model turn speed (degrees per second)')
  @widget(new SliderWidget(0, 90, 1))
  spinDegPerSec: number = 22;

  @input
  @hint('Fade-in duration (ms)')
  @widget(new SliderWidget(100, 1000, 50))
  fadeMs: number = 300;

  @input('vec4', '{0.75, 0.92, 1, 1}')
  @hint('Glass tint of the cards (premultiplied by the opacities below)')
  @widget(new ColorWidget())
  glassColor: vec4 = new vec4(0.75, 0.92, 1, 1);

  @input('vec4', '{0.7, 0.93, 1, 0.6}')
  @hint('Hologram colour of the models')
  @widget(new ColorWidget())
  modelColor: vec4 = new vec4(0.7, 0.93, 1, 0.6);

  @input('vec4', '{0.88, 0.96, 1, 1}')
  @hint('Subtitle and card line colour')
  @widget(new ColorWidget())
  softTextColor: vec4 = new vec4(0.88, 0.96, 1, 1);

  @input('vec4', '{0.45, 0.9, 1, 1}')
  @hint('Accent of the Preview & Fit tile')
  @widget(new ColorWidget())
  fitAccent: vec4 = new vec4(0.45, 0.9, 1, 1);

  @input('vec4', '{1, 0.5, 0.88, 1}')
  @hint('Accent of the Support Removal Guide tile')
  @widget(new ColorWidget())
  guideAccent: vec4 = new vec4(1, 0.5, 0.88, 1);

  @input
  @hint('How far each tile turns toward the user (degrees)')
  @widget(new SliderWidget(0, 25, 1))
  tileAngleDeg: number = 10;
  @ui.group_end

  private readonly fitEvent = new Event<void>();
  readonly onOpenFit: PublicApi<void> = this.fitEvent.publicApi();
  private readonly guideEvent = new Event<void>();
  readonly onOpenGuide: PublicApi<void> = this.guideEvent.publicApi();

  private tween = new Tweener();
  private material: Material | null = null;
  private title!: Text;
  private subtitle!: Text;
  private cards: Card[] = [];
  private footer!: Text;
  private rule: MeshPart | null = null;
  private rule2: MeshPart | null = null;
  private shelfMat: Material | null = null;

  onAwake(): void {
    this.material = requireAsset('../Materials/MeshKitMat.mat') as Material;
    this.build();
    this.createEvent('UpdateEvent').bind(() => this.update());
    this.createEvent('OnEnableEvent').bind(() => this.fadeIn());
    this.fadeIn();
  }

  // ---------- build ----------

  private build(): void {
    const root = this.getSceneObject();
    const titleObj = createChildSceneObjectWithParentLayer('HomeTitleLine', root);
    titleObj.getTransform().setLocalPosition(new vec3(0, 14, 0));
    this.title = makeLabel(titleObj, 'HomeTitle', 34, 3.6, LIGHT_TEXT, 'center', 96);
    this.title.text = 'The Last Print';
    const subObj = createChildSceneObjectWithParentLayer('HomeSubtitleLine', root);
    subObj.getTransform().setLocalPosition(new vec3(0, 10.9, 0));
    this.subtitle = makeLabel(subObj, 'HomeSubtitle', 30, 1.8, this.softTextColor, 'center', 48);
    this.subtitle.text = 'Your 3D printing assistant.';
    // a short glowing rule under the subtitle, half cyan half pink: the two modes
    const ruleObj = createChildSceneObjectWithParentLayer('HomeRule', root);
    ruleObj.getTransform().setLocalPosition(new vec3(0, 9.3, 0));
    const fa = this.fitAccent, ga = this.guideAccent;
    this.rule = new MeshPart(ruleObj, 'HomeRuleFit', this.material, rgba(fa), drawBox(-3, -0.06, -0.03, 0, 0.06, 0.03));
    this.rule2 = new MeshPart(ruleObj, 'HomeRuleGuide', this.material, rgba(ga), drawBox(0, -0.06, -0.03, 3, 0.06, 0.03));
    const footObj = createChildSceneObjectWithParentLayer('HomeFooterLine', root);
    footObj.getTransform().setLocalPosition(new vec3(0, -2 - this.tileSizeCm.y / 2 - 2.2, 0));
    this.footer = makeLabel(footObj, 'HomeFooter', 34, 1.3, this.softTextColor, 'center', 30);
    this.footer.text = 'Stand-ins in preview · the real version recognises your print with the camera.';

    const w = this.tileSizeCm.x;
    const dx = (w + this.cardGapCm) / 2;
    const yaw = (this.tileAngleDeg * Math.PI) / 180;
    this.cards.push(this.makeCard('FitCard', -dx, yaw, this.fitAccent, 'BEFORE YOU PRINT', 'Preview & Fit',
      'See it at real size and check it fits.', () => this.fitEvent.invoke(), spin => this.shelfModel(spin)));
    this.cards.push(this.makeCard('GuideCard', dx, -yaw, this.guideAccent, 'AFTER IT PRINTS', 'Support Removal Guide',
      'Step by step, without breaking your print.', () => this.guideEvent.invoke(), spin => this.partModel(spin)));
  }

  private makeCard(name: string, x: number, yaw: number, accent: vec4, eyebrowText: string, titleText: string,
                   lineText: string, onTap: () => void,
                   model: (spin: SceneObject) => { set: (a: number) => void }[]): Card {
    const w = this.tileSizeCm.x;
    const h = this.tileSizeCm.y;
    const root = createChildSceneObjectWithParentLayer(name + 'Root', this.getSceneObject());
    root.getTransform().setLocalPosition(new vec3(x, -2, 0));
    root.getTransform().setLocalRotation(quat.angleAxis(yaw, vec3.up()));

    // the tile itself is the pinch target: a big UIKit Button in clear glass that glows on hover / press
    const btnObj = createChildSceneObjectWithParentLayer(name, root);
    const b = btnObj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Rectangle', style: 'Primary' });
    b.size = new vec3(w, h, 1);
    b.initialize();
    const g = this.glassColor;
    const tint: ButtonTint = { idle: pm(g, 0.17), hover: pm(g, 0.3), pressed: pm(g, 0.42), inactive: pm(g, 0.1) };
    tintButton(b, tint);
    b.onTriggerUp.add(() => { print(`${LOG} tap ${name}`); onTap(); });
    b.onHoverEnter.add(() => { const c = this.cards.find(k => k.root === root); if (c) c.hover = true; });
    b.onHoverExit.add(() => { const c = this.cards.find(k => k.root === root); if (c) c.hover = false; });

    // accent bar along the top edge
    const ac = rgba(accent);
    const bar = new MeshPart(root, name + 'Accent', this.material, ac,
      drawBox(-w / 2 + 1.2, h / 2 - 0.62, 0.52, w / 2 - 1.2, h / 2 - 0.46, 0.6));

    // the model turns on a glowing base ring in the upper half of the tile, popping out toward the user
    const baseObj = createChildSceneObjectWithParentLayer(name + 'Base', root);
    baseObj.getTransform().setLocalPosition(new vec3(0, 1.5, 2.5));
    baseObj.getTransform().setLocalRotation(quat.fromEulerAngles(0.15, 0, 0));
    const ring = new MeshPart(baseObj, name + 'BaseRing', this.material, ac, drawFlatRing(3.9, 3.9, 0.14));
    const discObj = createChildSceneObjectWithParentLayer(name + 'BaseDiscRoot', baseObj);
    discObj.getTransform().setLocalScale(new vec3(3.9, 1, 3.9));
    const disc = new MeshPart(discObj, name + 'BaseDisc', this.material, ac, drawUnitDisc());

    const spin = createChildSceneObjectWithParentLayer(name + 'Model', root);
    spin.getTransform().setLocalPosition(new vec3(0, 1.6, 2.5));
    spin.getTransform().setLocalRotation(quat.fromEulerAngles(0.15, 0, 0));
    const fades = model(spin);

    // text block in the lower half: eyebrow (accent), title, one line
    const browObj = createChildSceneObjectWithParentLayer(name + 'EyebrowRow', root);
    browObj.getTransform().setLocalPosition(new vec3(0, -1.75, 0.6));
    const eyebrow = makeLabel(browObj, name + 'Eyebrow', w - 3, 1.0, accent, 'center', 28);
    eyebrow.text = eyebrowText;
    const titleObj = createChildSceneObjectWithParentLayer(name + 'TitleLine', root);
    titleObj.getTransform().setLocalPosition(new vec3(0, -3.15, 0.6));
    const title = makeLabel(titleObj, name + 'Title', w - 1.6, 1.9, LIGHT_TEXT, 'center', 54);
    title.text = titleText;
    const lineObj = createChildSceneObjectWithParentLayer(name + 'LineRow', root);
    lineObj.getTransform().setLocalPosition(new vec3(0, -4.65, 0.6));
    const line = makeLabel(lineObj, name + 'Line', w - 1.6, 1.4, this.softTextColor, 'center', 34);
    line.text = lineText;

    // accents breathe with hover: brighter bar, ring and base when the hand is on the tile
    const glow = [
      { set: (k: number) => bar.tint(ac, k) },
      { set: (k: number) => ring.tint(ac, k) },
      { set: (k: number) => disc.tint(ac, 0.18 * k) },
    ];
    return { root, spin, title, line, eyebrow, accent, fades, glow, lift: 1, hover: false, hoverK: 0, yaw, phase: 0, angle: x > 0 ? 1.3 : 0 };
  }

  /** The perfume shelf, 7.5 cm wide, standing on the tile's base ring. */
  private shelfModel(spin: SceneObject): { set: (a: number) => void }[] {
    const holder = createChildSceneObjectWithParentLayer('ShelfMini', spin);
    const mesh = this.shelfMesh;
    const mn = mesh ? mesh.aabbMin : new vec3(-87, 0, -32);
    const mx = mesh ? mesh.aabbMax : new vec3(87, 59.5, 32);
    const c = mn.add(mx).uniformScale(0.5);
    const s = 7.5 / Math.max(1e-6, mx.x - mn.x);
    holder.getTransform().setLocalScale(new vec3(s, s, s));
    holder.getTransform().setLocalPosition(new vec3(0, ((c.y - mn.y) * s), 0));
    const inner = createChildSceneObjectWithParentLayer('ShelfMiniMesh', holder);
    inner.getTransform().setLocalPosition(c.uniformScale(-1));
    const v = inner.createComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (mesh) v.mesh = mesh;
    if (this.material) {
      this.shelfMat = this.material.clone();
      this.shelfMat.mainPass.blendMode = BlendMode.Normal;
      this.shelfMat.mainPass.depthWrite = false;
      v.mainMaterial = this.shelfMat;
    }
    const col = this.modelColor;
    return [{ set: a => { if (this.shelfMat) this.shelfMat.mainPass.baseColor = new vec4(col.r, col.g, col.b, col.a * a); } }];
  }

  /** The Support Test part with its tree supports, about 2x. */
  private partModel(spin: SceneObject): { set: (a: number) => void }[] {
    const holder = createChildSceneObjectWithParentLayer('PartMini', spin);
    holder.getTransform().setLocalScale(new vec3(2.1, 2.1, 2.1));
    holder.getTransform().setLocalPosition(new vec3(0, -0.9, 0));
    const part = new MeshPart(holder, 'PartMiniBody', this.material, rgba(this.modelColor), drawMiniPart());
    const trunks = new MeshPart(holder, 'PartMiniTrunks', this.material, [0.68, 0.71, 0.76, 1], drawMiniTrunks());
    const tips = new MeshPart(holder, 'PartMiniTips', this.material, [1, 0.3, 0.85, 1], drawMiniTips());
    const a0 = this.modelColor.a;
    return [
      { set: a => part.tint(rgba(this.modelColor), a0 * a) },
      { set: a => trunks.tint([0.68, 0.71, 0.76, 1], a) },
      { set: a => tips.tint([1, 0.3, 0.85, 1], a) },
    ];
  }

  // ---------- motion ----------

  /** Title, subtitle and tiles ease up and fade in (tiles a beat later). */
  private fadeIn(): void {
    const set = (k: number) => {
      const a = Math.min(1, k * 1.2);
      this.title.textFill.color = new vec4(1, 1, 1, a);
      const sc = this.softTextColor;
      this.subtitle.textFill.color = new vec4(sc.r, sc.g, sc.b, a);
      if (this.rule) this.rule.tint(rgba(this.fitAccent), a);
      if (this.rule2) this.rule2.tint(rgba(this.guideAccent), a);
      this.cards.forEach((c, i) => {
        const kk = Math.max(0, Math.min(1, k * 1.25 - i * 0.12));
        c.phase = kk;
        c.root.getTransform().setLocalScale(new vec3(1, 1, 1).uniformScale(lerp(0.88, 1, kk) * c.lift));
        c.title.textFill.color = new vec4(1, 1, 1, kk);
        c.line.textFill.color = new vec4(sc.r, sc.g, sc.b, kk);
        c.eyebrow.textFill.color = new vec4(c.accent.r, c.accent.g, c.accent.b, kk);
        for (const f of c.fades) f.set(kk);
      });
      this.footer.textFill.color = new vec4(sc.r, sc.g, sc.b, 0.8 * a);
    };
    this.tween.run('in', this.fadeMs, set);
  }

  private update(): void {
    this.tween.update();
    const t = getTime();
    const dt = Math.min(0.1, getDeltaTime());
    const ease = 1 - Math.exp(-12 * dt);
    this.cards.forEach((c, i) => {
      // hover: lift toward 1.03, accents brighten, model rises and turns faster (the glass glow is the button's tint)
      c.hoverK += ((c.hover ? 1 : 0) - c.hoverK) * ease;
      const target = c.hover ? 1.03 : 1;
      if (Math.abs(c.lift - target) > 1e-4) {
        c.lift += (target - c.lift) * ease;
        if (!this.tween.isRunning('in')) c.root.getTransform().setLocalScale(new vec3(c.lift, c.lift, c.lift));
      }
      const glowK = c.phase * (0.6 + 0.4 * c.hoverK);
      for (const gl of c.glow) gl.set(glowK);
      const speed = this.spinDegPerSec * (1 + 1.6 * c.hoverK);
      c.angle += (speed * Math.PI / 180) * dt;
      const tilt = quat.fromEulerAngles(0.15, 0, 0);
      c.spin.getTransform().setLocalRotation(tilt.multiply(quat.angleAxis(c.angle, vec3.up())));
      c.spin.getTransform().setLocalPosition(new vec3(0, 1.6 + 0.2 * Math.sin(t * 1.6 + i) + 0.5 * c.hoverK, 2.5));
    });
  }
}
