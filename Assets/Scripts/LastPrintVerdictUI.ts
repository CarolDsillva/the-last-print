import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"

import {UI_PANEL_BG, UI_PANEL_BORDER} from "./LastPrintUIStyle"

export type VerdictKind = "tight" | "fits" | "loose" | "remeasure"

// In-code defaults (demoted from @inputs): bright verdict colours on a dim translucent plate (additive-safe).
const TIGHT_COLOR = new vec4(1.0, 0.36, 0.32, 1.0)
const FITS_COLOR = new vec4(0.45, 1.0, 0.75, 1.0)
const LOOSE_COLOR = new vec4(1.0, 0.8, 0.3, 1.0)
const REMEASURE_COLOR = new vec4(1, 1, 1, 1.0)
const GAP_READOUT_COLOR = new vec4(1, 1, 1, 1.0)

const LOG = "[LastPrintVerdictUI]"

interface LabelParts {
  host: SceneObject
  text: Text
  backing: RoundedRectangle | null
}

/**
 * Passive view for the fit verdict line above the twin ("FitVerdictLabel") and the
 * floating gap readout ("GapReadout"). Renders what is pushed; holds no domain state.
 * Both labels billboard toward the camera while visible.
 */
@component
export class LastPrintVerdictUI extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Scene-authored FitVerdictLabel (child of TwinRoot). Falls back to a name search.")
  fitVerdictLabel: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored GapReadout (under MeasureRoot). Falls back to a name search.")
  gapReadout: SceneObject

  @input
  @hint("Verdict text line height in cm")
  textHeightCm: number = 1.2

  @input
  @hint("Show a faint translucent backing plate behind each label")
  showBacking: boolean = true

  private verdict: LabelParts | null = null
  private gap: LabelParts | null = null
  private built = false

  // Pending state for calls made before build.
  private pendingVerdict: {text: string; kind: VerdictKind} | null = null
  private pendingGap: {text: string; pos: vec3} | null = null

  private cameraTransform: Transform | null = null
  private cameraLookupFailed = false

  onAwake(): void {
    this.build()
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  // ---------------------------------------------------------------- public API

  showVerdict(text: string, kind: VerdictKind): void {
    if (!this.built) {
      this.pendingVerdict = {text, kind}
      return
    }
    if (!this.verdict) return
    this.verdict.text.text = text
    this.verdict.text.textFill.color = this.colorFor(kind)
    this.verdict.host.enabled = true
    this.faceCamera(this.verdict.host)
  }

  hideVerdict(): void {
    if (!this.built) {
      this.pendingVerdict = null
      return
    }
    if (!this.verdict) return
    this.verdict.host.enabled = false
  }

  showGapReadout(text: string, worldPos: vec3): void {
    if (!this.built) {
      this.pendingGap = {text, pos: worldPos}
      return
    }
    if (!this.gap) return
    this.gap.text.text = text
    if (worldPos) {
      this.gap.host.getTransform().setWorldPosition(worldPos)
    }
    this.gap.host.enabled = true
    this.faceCamera(this.gap.host)
  }

  hideGapReadout(): void {
    if (!this.built) {
      this.pendingGap = null
      return
    }
    if (!this.gap) return
    this.gap.host.enabled = false
  }

  // ---------------------------------------------------------------- build

  private build(): void {
    const textH = this.textHeightCm > 0 ? this.textHeightCm : 1.2

    const verdictHost = this.fitVerdictLabel ? this.fitVerdictLabel : this.findByName("FitVerdictLabel")
    if (verdictHost) {
      this.verdict = this.buildLabel(verdictHost, 30, 1.6, textH, FITS_COLOR)
    } else {
      print(`${LOG} FitVerdictLabel not found. Check scene wiring.`)
    }

    const gapHost = this.gapReadout ? this.gapReadout : this.findByName("GapReadout")
    if (gapHost) {
      this.gap = this.buildLabel(gapHost, 6, 1.2, Math.min(textH, 0.9), GAP_READOUT_COLOR)
    } else {
      print(`${LOG} GapReadout not found. Check scene wiring.`)
    }

    // Both hidden at start (hiding the host hides its backing child too).
    if (this.verdict) this.verdict.host.enabled = false
    if (this.gap) this.gap.host.enabled = false

    this.built = true

    if (this.pendingVerdict) {
      const p = this.pendingVerdict
      this.pendingVerdict = null
      this.showVerdict(p.text, p.kind)
    }
    if (this.pendingGap) {
      const g = this.pendingGap
      this.pendingGap = null
      this.showGapReadout(g.text, g.pos)
    }
  }

  private buildLabel(host: SceneObject, widthCm: number, heightCm: number, textHeightCm: number, color: vec4): LabelParts {
    // Backing plate on a child at local z -0.1 (behind the text on the root).
    let backing: RoundedRectangle | null = null
    if (this.showBacking) {
      const backingName = host.name + "Backing"
      let backingObj = this.findChildByName(host, backingName)
      if (!backingObj) {
        backingObj = global.scene.createSceneObject(backingName)
        backingObj.setParent(host)
        backingObj.layer = host.layer
      }
      const bt = backingObj.getTransform()
      bt.setLocalPosition(new vec3(0, 0, -0.1))
      bt.setLocalRotation(quat.quatIdentity())
      bt.setLocalScale(vec3.one())

      backing = backingObj.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
      if (!backing) {
        backing = backingObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
      }
      backing.size = new vec2(widthCm, heightCm)
      backing.cornerRadius = Math.min(heightCm * 0.5, 0.6)
      backing.backgroundColor = UI_PANEL_BG
      backing.border = true
      backing.borderSize = 0.05
      backing.borderColor = UI_PANEL_BORDER
      backing.renderOrder = 0
    }

    // Raw Text lives ON the host itself (LEAF reads "<Host> (Text)").
    let text = host.getComponent("Component.Text") as Text
    if (!text) {
      text = host.createComponent("Component.Text") as Text
    }
    text.text = ""
    text.size = 48
    text.layoutRect = Rect.create(-widthCm / 2 + 0.3, widthCm / 2 - 0.3, -textHeightCm / 2, textHeightCm / 2)
    text.sizeToFit = true
    text.horizontalOverflow = HorizontalOverflow.Shrink
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = color
    text.depthTest = true
    text.renderOrder = 1

    return {host, text, backing}
  }

  // ---------------------------------------------------------------- billboard

  private onUpdate(): void {
    if (this.verdict && this.verdict.host.enabled) this.faceCamera(this.verdict.host)
    if (this.gap && this.gap.host.enabled) this.faceCamera(this.gap.host)
  }

  private getCameraTransform(): Transform | null {
    if (this.cameraTransform || this.cameraLookupFailed) return this.cameraTransform
    try {
      const provider = WorldCameraFinderProvider.getInstance()
      this.cameraTransform = provider ? provider.getTransform() : null
    } catch (e) {
      this.cameraTransform = null
    }
    if (!this.cameraTransform) {
      this.cameraLookupFailed = true
      print(`${LOG} World camera not found; labels will not billboard.`)
    }
    return this.cameraTransform
  }

  private faceCamera(host: SceneObject): void {
    const cam = this.getCameraTransform()
    if (!cam) return
    const t = host.getTransform()
    const toCam = cam.getWorldPosition().sub(t.getWorldPosition())
    if (toCam.length < 0.001) return
    const forward = toCam.normalize()
    // Flatten to keep text upright (yaw-only), unless looking almost straight down/up.
    const flat = new vec3(forward.x, 0, forward.z)
    const dir = flat.length > 0.05 ? flat.normalize() : forward
    t.setWorldRotation(quat.lookAt(dir, vec3.up()))
  }

  // ---------------------------------------------------------------- helpers

  private colorFor(kind: VerdictKind): vec4 {
    switch (kind) {
      case "tight":
        return TIGHT_COLOR
      case "fits":
        return FITS_COLOR
      case "loose":
        return LOOSE_COLOR
      default:
        return REMEASURE_COLOR
    }
  }

  private findChildByName(parent: SceneObject, name: string): SceneObject | null {
    const n = parent.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const c = parent.getChild(i)
      if (c.name === name) return c
    }
    return null
  }

  private findByName(name: string): SceneObject | null {
    const count = global.scene.getRootObjectsCount()
    for (let i = 0; i < count; i++) {
      const found = this.searchRecursive(global.scene.getRootObject(i), name)
      if (found) return found
    }
    return null
  }

  private searchRecursive(obj: SceneObject, name: string): SceneObject | null {
    if (obj.name === name) return obj
    const n = obj.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const found = this.searchRecursive(obj.getChild(i), name)
      if (found) return found
    }
    return null
  }
}
