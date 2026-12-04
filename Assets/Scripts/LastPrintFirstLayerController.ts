// LastPrintFirstLayerController
// owns:     the build plate proxy + first-layer red corner marker visibility, corner placement
//           from a FirstLayerFlag, the corner glow pulse, and the fix-card anchor point.
// @inputs:  plate, redCorner, cornerGlowColor, glowPulseHz, plateThicknessCm, fixCardOffsetCm
// must not: enable/disable or move FixCard (owned by a UI module); disable this controller's own
//           SceneObject; call into any Last Print sibling component.

import { FirstLayerFlag } from './core/twin';
import { LP_LOG } from './LastPrintSceneContracts';

@component
export class LastPrintFirstLayerController extends BaseScriptComponent {
  @input
  @hint('BuildPlateProxy')
  plate: SceneObject;

  @input
  @hint('FirstLayerRedCorner')
  redCorner: SceneObject;

  @input
  @widget(new ColorWidget())
  cornerGlowColor: vec4 = new vec4(1, 0.27, 0.25, 1);

  @input
  glowPulseHz: number = 1.2;

  @input
  plateThicknessCm: number = 0.6;

  @input
  fixCardOffsetCm: vec3 = new vec3(-0.2, 7.4, 2.0);

  private shown: boolean = false;
  private everToggled: boolean = false;
  private pulseTime: number = 0;
  private baseCornerScale: vec3 | null = null;
  private glowMaterial: Material | null = null;
  private glowMaterialTried: boolean = false;
  private cornerWorld: vec3 = vec3.zero();
  private inputsValid: boolean = false;

  onAwake(): void {
    this.inputsValid = this.validateInputs();
    this.createEvent('OnStartEvent').bind(() => this.onStart());
    this.createEvent('UpdateEvent').bind(() => this.onUpdate());
  }

  private validateInputs(): boolean {
    let ok = true;
    if (isNull(this.plate)) {
      print(`${LP_LOG} firstLayer ERROR: plate @input not set`);
      ok = false;
    }
    if (isNull(this.redCorner)) {
      print(`${LP_LOG} firstLayer ERROR: redCorner @input not set`);
      ok = false;
    }
    if (!(this.glowPulseHz > 0)) {
      this.glowPulseHz = 1.2;
    }
    return ok;
  }

  private onStart(): void {
    // Start hidden unless a sibling already called show()/hide() before our OnStart.
    if (!this.everToggled) {
      this.setVisuals(false);
    }
  }

  show(flag: FirstLayerFlag): void {
    this.everToggled = true;
    if (!this.inputsValid || !flag) {
      print(`${LP_LOG} firstLayer show skipped (invalid inputs or flag)`);
      return;
    }
    const plateWorld = this.plate.getTransform().getWorldPosition();
    this.cornerWorld = new vec3(
      plateWorld.x + flag.center.x,
      plateWorld.y + flag.center.y + this.plateThicknessCm,
      plateWorld.z + flag.center.z
    );
    const cornerTr = this.redCorner.getTransform();
    if (this.baseCornerScale === null) {
      this.baseCornerScale = cornerTr.getLocalScale();
    }
    cornerTr.setWorldPosition(this.cornerWorld);
    this.ensureGlowMaterial();
    this.pulseTime = 0;
    this.setVisuals(true);
    this.applyPulse();
    print(`${LP_LOG} firstLayer shown issue=${flag.issue}`);
  }

  hide(): void {
    this.everToggled = true;
    this.setVisuals(false);
    if (this.inputsValid && this.baseCornerScale !== null) {
      this.redCorner.getTransform().setLocalScale(this.baseCornerScale);
    }
    print(`${LP_LOG} firstLayer hidden`);
  }

  isShown(): boolean {
    return this.shown;
  }

  getCornerWorld(): vec3 {
    return this.cornerWorld;
  }

  getFixCardAnchorWorld(): vec3 {
    return this.cornerWorld.add(this.fixCardOffsetCm);
  }

  private setVisuals(on: boolean): void {
    this.shown = on;
    if (!isNull(this.plate)) {
      this.plate.enabled = on;
    }
    if (!isNull(this.redCorner)) {
      this.redCorner.enabled = on;
    }
  }

  private ensureGlowMaterial(): void {
    if (this.glowMaterialTried || isNull(this.redCorner)) {
      return;
    }
    this.glowMaterialTried = true;
    const rmv = this.redCorner.getComponent('Component.RenderMeshVisual') as RenderMeshVisual;
    if (isNull(rmv) || isNull(rmv.mainMaterial)) {
      return;
    }
    const cloned = rmv.mainMaterial.clone();
    rmv.mainMaterial = cloned;
    this.glowMaterial = cloned;
  }

  private onUpdate(): void {
    if (!this.shown || !this.inputsValid) {
      return;
    }
    this.pulseTime += getDeltaTime();
    this.applyPulse();
  }

  private applyPulse(): void {
    // 0..1 sine wave at glowPulseHz
    const t = 0.5 + 0.5 * Math.sin(this.pulseTime * this.glowPulseHz * Math.PI * 2);
    if (this.baseCornerScale !== null) {
      const s = 1.0 + 0.35 * t;
      this.redCorner.getTransform().setLocalScale(this.baseCornerScale.uniformScale(s));
    }
    if (this.glowMaterial !== null) {
      const c = this.cornerGlowColor;
      const alpha = c.w * (0.55 + 0.45 * t);
      this.glowMaterial.mainPass.baseColor = new vec4(c.x, c.y, c.z, alpha);
    }
  }
}
