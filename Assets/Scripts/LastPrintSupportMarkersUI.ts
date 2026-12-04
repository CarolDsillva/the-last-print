// LastPrintSupportMarkersUI -- numbered support markers fanned around the print, shared reason label, supports summary.
// Size: > 400 lines because it pools six markers, lays out leaders per frame in TwinRoot space and owns two labels.
import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {TINT_MARKER, TINT_SECONDARY, UI_PANEL_BG, UI_PANEL_BORDER, lightContent, tintButton} from "./LastPrintUIStyle"

/** One numbered support marker pushed by the orchestrator. supportLocal is TwinRoot-local cm. */
export type MarkerSpec = {id: string; number: number; reason: string; supportLocal: vec3}

type MarkerSlot = {
  number: number
  obj: SceneObject
  button: Button
  content: ElementContent
  leaderObj: SceneObject
  leader: RoundedRectangle
  id: string | null
  spec: MarkerSpec | null
  angleDeg: number
}

const LOG = "[LastPrintSupportMarkersUI]"
const MAX_MARKERS = 6
const FAN_CENTER = new vec3(0, 3, 1)
const ANGLE_BY_NUMBER: {[n: number]: number} = {1: 180, 3: 144, 5: 108, 6: 72, 4: 36, 2: 0}
const MARKER_SIZE_CM = 3
const LEADER_THICKNESS_CM = 0.15
const LEADER_Z_BACK = 0.1
const REASON_DROP_CM = 2.2
const REASON_Z = 3
const REASON_MIN_Y = 1
const WHITE = new vec4(1, 1, 1, 1)
const MINT = new vec4(0.45, 1.0, 0.75, 1)
const LEADER_COLOR = new vec4(0.98, 0.98, 0.98, 0.55)

/**
 * Passive view: numbered support markers fanned around the twin, a shared reason label,
 * and the SupportsSummary line. Renders what is pushed; reports marker pinches via onMarkerPinched.
 */
@component
export class LastPrintSupportMarkersUI extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Scene-authored MarkersRoot (child of TwinRoot). Defaults to this SceneObject.")
  markersRoot: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored SupportsSummary (child of TwinRoot). Defaults to a name search.")
  supportsSummary: SceneObject

  @input
  @hint("Fan radius around (0,3,1) in TwinRoot-local cm")
  fanRadiusCm: number = 7

  @input
  @hint("Pulse frequency of the current marker (Hz)")
  pulseHz: number = 1.5

  @input
  @hint("Scale of non-current markers")
  dimScale: number = 0.7

  @input
  @hint("Content opacity of non-current markers")
  dimAlpha: number = 0.45

  private markerPinchedEvent = new Event<{id: string}>()
  public get onMarkerPinched(): PublicApi<{id: string}> {
    return this.markerPinchedEvent.publicApi()
  }

  private built = false
  private rootObj: SceneObject | null = null
  private twinRoot: SceneObject | null = null
  private container: SceneObject | null = null
  private reasonObj: SceneObject | null = null
  private reasonText: Text | null = null
  private summaryObj: SceneObject | null = null
  private summaryText: Text | null = null
  private slots: MarkerSlot[] = []

  // Pushed state (stored so calls before build are applied after build).
  private markers: MarkerSpec[] = []
  private currentId: string | null = null
  private removedIds: {[id: string]: boolean} = {}
  private visible = true
  private summaryShown = false
  private summaryValue = ""

  onAwake() {
    this.build()
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  // ---------------- Public API ----------------

  public setMarkers(markers: MarkerSpec[]): void {
    this.markers = (markers || []).slice()
    if (!this.built) return
    this.assignSlots()
    this.applyState()
  }

  public setCurrent(id: string | null): void {
    this.currentId = id
    if (!this.built) return
    this.applyState()
  }

  public setRemoved(ids: string[]): void {
    this.removedIds = {}
    for (const id of ids || []) this.removedIds[id] = true
    if (!this.built) return
    this.applyState()
  }

  public showSummary(text: string): void {
    this.summaryValue = text || ""
    this.summaryShown = true
    this.applySummary()
  }

  public hideSummary(): void {
    this.summaryShown = false
    this.applySummary()
  }

  public setVisible(visible: boolean): void {
    this.visible = visible
    if (!this.built || !this.container) return
    this.container.enabled = visible
    if (visible) this.applyState()
  }

  // ---------------- Build ----------------

  private build(): void {
    this.rootObj = this.markersRoot ? this.markersRoot : this.getSceneObject()
    if (!this.rootObj) {
      print(LOG + " MarkersRoot not found. Check scene wiring.")
      return
    }
    this.twinRoot = this.rootObj.getParent()
    if (!this.twinRoot) {
      print(LOG + " MarkersRoot has no parent (expected TwinRoot); using MarkersRoot as the local frame.")
    }

    this.container = this.findOrCreateChild(this.rootObj, "MarkersContainer")

    // Shared reason label.
    this.reasonObj = this.findOrCreateChild(this.container, "MarkerReason")
    this.reasonText = this.getOrCreateText(this.reasonObj)
    this.configureText(this.reasonText, 40, WHITE, 12, 1.6)
    this.addBacking(this.reasonObj, "MarkerReasonBacking", 12.6, 2.0)
    this.reasonText.text = ""
    this.reasonObj.enabled = false

    // Summary host.
    this.summaryObj = this.supportsSummary ? this.supportsSummary : this.findByName("SupportsSummary")
    if (this.summaryObj) {
      this.summaryText = this.getOrCreateText(this.summaryObj)
      this.configureText(this.summaryText, 40, MINT, 20, 1.2)
      this.addBacking(this.summaryObj, "SupportsSummaryBacking", 20.6, 1.8)
      this.summaryText.text = this.summaryValue
      this.summaryObj.enabled = this.summaryShown
    } else {
      print(LOG + " SupportsSummary not found. Check scene wiring.")
    }

    this.built = true
    this.container.enabled = this.visible
    this.assignSlots()
    this.applyState()
  }

  private createSlot(num: number): MarkerSlot | null {
    if (!this.container) return null
    const name = "Marker" + num
    const obj = this.findOrCreateChild(this.container, name)

    let button = obj.getComponent(Button.getTypeName()) as Button
    let content = obj.getComponent(ElementContent.getTypeName()) as ElementContent
    if (!button) {
      button = obj.createComponent(Button.getTypeName()) as Button
      button.setVariant({theme: "System3", shape: "Round", style: "Primary"})
      button.size = new vec3(MARKER_SIZE_CM, MARKER_SIZE_CM, 1)
      button.initialize()
      tintButton(button, TINT_MARKER)
    }
    if (!content) {
      content = lightContent(addContentToElement(obj, {text: String(num), textSize: 40}))
    } else {
      content.text = String(num)
    }

    const leaderObj = this.findOrCreateChild(obj, name + "Leader")
    let leader = leaderObj.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    if (!leader) leader = leaderObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    leader.size = new vec2(1, LEADER_THICKNESS_CM)
    leader.cornerRadius = LEADER_THICKNESS_CM * 0.5
    leader.backgroundColor = LEADER_COLOR
    leader.renderOrder = -1

    const slot: MarkerSlot = {
      number: num,
      obj,
      button,
      content,
      leaderObj,
      leader,
      id: null,
      spec: null,
      angleDeg: 90,
    }
    button.onTriggerUp.add(() => {
      if (slot.id && slot.obj.enabled && this.visible) {
        this.markerPinchedEvent.invoke({id: slot.id})
      }
    })
    obj.enabled = false
    this.slots.push(slot)
    return slot
  }

  /** Map pushed markers onto pooled slots keyed by marker.number. */
  private assignSlots(): void {
    for (const s of this.slots) {
      s.id = null
      s.spec = null
    }
    const n = this.markers.length
    for (let i = 0; i < n; i++) {
      const m = this.markers[i]
      let slot = this.slots.find((s) => s.number === m.number) || null
      if (!slot) {
        if (this.slots.length >= MAX_MARKERS) {
          print(LOG + " more than " + MAX_MARKERS + " markers pushed; ignoring marker " + m.id)
          continue
        }
        slot = this.createSlot(m.number)
        if (!slot) continue
      }
      slot.id = m.id
      slot.spec = m
      const keyed = ANGLE_BY_NUMBER[m.number]
      slot.angleDeg = keyed !== undefined ? keyed : n > 1 ? 180 - (i * 180) / (n - 1) : 90
    }
  }

  // ---------------- State application ----------------

  private applyState(): void {
    if (!this.built) return
    for (const s of this.slots) {
      const show = !!s.spec && !!s.id && !this.removedIds[s.id]
      s.obj.enabled = show
      if (show) {
        const isCur = s.id === this.currentId
        tintButton(s.button, isCur ? TINT_MARKER : TINT_SECONDARY)
        s.content.opacity = isCur ? 1 : Math.max(0.7, this.dimAlphaValue())
      }
    }
    const cur = this.currentSlot()
    if (this.reasonObj && this.reasonText) {
      if (cur && cur.spec) {
        this.reasonText.text = cur.spec.reason || ""
        this.reasonObj.enabled = true
      } else {
        this.reasonObj.enabled = false
      }
    }
    this.layout()
  }

  private applySummary(): void {
    if (!this.summaryObj || !this.summaryText) return
    this.summaryText.text = this.summaryValue
    this.summaryObj.enabled = this.summaryShown
  }

  private currentSlot(): MarkerSlot | null {
    if (!this.currentId || this.removedIds[this.currentId]) return null
    for (const s of this.slots) if (s.id === this.currentId && s.spec) return s
    return null
  }

  private onUpdate(): void {
    if (!this.built || !this.visible || !this.container || !this.container.enabled) return
    this.layout()
  }

  /** Position markers, leaders and the reason label in TwinRoot-local space (cheap: <= 6 markers). */
  private layout(): void {
    if (!this.built || !this.rootObj) return
    const frame = this.twinRoot ? this.twinRoot : this.rootObj
    const ft = frame.getTransform()
    const mat = ft.getWorldTransform()
    const rot = ft.getWorldRotation()
    const fscale = ft.getWorldScale()
    const radius = this.fanRadiusCm > 0 ? this.fanRadiusCm : 7
    const hz = this.pulseHz > 0 ? this.pulseHz : 1.5
    const dim = this.dimScale > 0 ? this.dimScale : 0.7
    const t = getTime()

    let currentLocal: vec3 | null = null
    for (const s of this.slots) {
      if (!s.obj.enabled || !s.spec) continue
      const a = (s.angleDeg * Math.PI) / 180
      const local = new vec3(
        FAN_CENTER.x + radius * Math.cos(a),
        FAN_CENTER.y + radius * Math.sin(a),
        FAN_CENTER.z,
      )
      const isCurrent = s.id === this.currentId
      const scale = isCurrent ? 1 + 0.06 * (1 - Math.cos(2 * Math.PI * hz * t)) : dim
      if (isCurrent) currentLocal = local

      const tr = s.obj.getTransform()
      tr.setWorldPosition(mat.multiplyPoint(local))
      tr.setWorldRotation(rot)
      tr.setWorldScale(fscale.uniformScale(scale))

      // Leader: thin bar from marker centre to the support point, in the XY plane, slightly behind.
      const sp = s.spec.supportLocal
      const dx = sp.x - local.x
      const dy = sp.y - local.y
      const len = Math.max(0.01, Math.sqrt(dx * dx + dy * dy))
      const mid = new vec3(local.x + dx * 0.5, local.y + dy * 0.5, local.z - LEADER_Z_BACK)
      const ang = Math.atan2(dy, dx)
      const lt = s.leaderObj.getTransform()
      lt.setWorldPosition(mat.multiplyPoint(mid))
      lt.setWorldRotation(rot.multiply(quat.angleAxis(ang, vec3.forward())))
      lt.setWorldScale(fscale)
      if (Math.abs(s.leader.size.x - len) > 0.001) s.leader.size = new vec2(len, LEADER_THICKNESS_CM)
    }

    if (this.reasonObj && this.reasonObj.enabled && currentLocal) {
      const rl = new vec3(currentLocal.x, Math.max(REASON_MIN_Y, currentLocal.y - REASON_DROP_CM), REASON_Z)
      const rt = this.reasonObj.getTransform()
      rt.setWorldPosition(mat.multiplyPoint(rl))
      rt.setWorldRotation(rot)
      rt.setWorldScale(fscale)
    }
  }

  private dimAlphaValue(): number {
    return this.dimAlpha > 0 ? Math.min(1, this.dimAlpha) : 0.45
  }

  // ---------------- Helpers ----------------

  private findOrCreateChild(parent: SceneObject, name: string): SceneObject {
    for (let i = 0; i < parent.getChildrenCount(); i++) {
      const c = parent.getChild(i)
      if (c.name === name) return c
    }
    const obj = global.scene.createSceneObject(name)
    obj.setParent(parent)
    obj.layer = parent.layer
    return obj
  }

  private findByName(name: string): SceneObject | null {
    const search = (o: SceneObject): SceneObject | null => {
      if (o.name === name) return o
      for (let i = 0; i < o.getChildrenCount(); i++) {
        const r = search(o.getChild(i))
        if (r) return r
      }
      return null
    }
    for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
      const r = search(global.scene.getRootObject(i))
      if (r) return r
    }
    return null
  }

  private getOrCreateText(obj: SceneObject): Text {
    const existing = obj.getComponent("Component.Text") as Text
    return existing ? existing : (obj.createComponent("Component.Text") as Text)
  }

  /** Dim translucent plate 0.05 cm behind a label (additive: light text needs a mid backing to read over the desk). */
  private addBacking(host: SceneObject, name: string, wCm: number, hCm: number): void {
    const obj = this.findOrCreateChild(host, name)
    obj.getTransform().setLocalPosition(new vec3(0, 0, -0.05))
    let rr = obj.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    if (!rr) rr = obj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    rr.size = new vec2(wCm, hCm)
    rr.cornerRadius = hCm * 0.4
    rr.backgroundColor = UI_PANEL_BG
    rr.border = true
    rr.borderSize = 0.05
    rr.borderColor = UI_PANEL_BORDER
    rr.renderOrder = -1
  }

  private configureText(text: Text, size: number, color: vec4, wCm: number, hCm: number): void {
    text.size = size
    text.textFill.color = color
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.layoutRect = Rect.create(-wCm / 2, wCm / 2, -hCm / 2, hCm / 2)
    text.horizontalOverflow = HorizontalOverflow.Wrap
    text.verticalOverflow = VerticalOverflow.Shrink
    text.depthTest = true
  }
}
