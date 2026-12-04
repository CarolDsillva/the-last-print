// LastPrintFitTestUI -- passive fit-test view: hook-opening pinch target, three fit tags, pinned tag card.
// Size: ~400 lines because it builds three independent surfaces (hook target, tags, pinned tag + leader).
// UIKit 4.0 / InteractionKit 4.0 line, theme "System3". Renders what is pushed; reports intent via events.
import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexDirection, FlexJustify, FlexAlign} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {TINT_PRIMARY, TINT_TAG, UI_PANEL_BG, UI_SIGNAL_RED, UI_TEXT, lightContent, tintButton} from "./LastPrintUIStyle"

// In-code defaults (demoted from @inputs): additive-safe colours and tag font size.
const TAG_TEXT_SIZE = 30
const SIGNAL_RED = UI_SIGNAL_RED
const TEXT_WHITE = UI_TEXT
const PINNED_BACKING = UI_PANEL_BG

export type FitTag = "tooTight" | "tooLoose" | "misaligned"

const LOG = "[LastPrintFitTestUI]"

interface TagSpec {
  tag: FitTag
  name: string
  label: string
  icon: string
  twinLocal: vec3
}

const TAG_SPECS: TagSpec[] = [
  {tag: "tooTight", name: "TagTooTight", label: "too tight", icon: "compress", twinLocal: new vec3(-5, 7.5, 1.5)},
  {tag: "tooLoose", name: "TagTooLoose", label: "too loose", icon: "expand", twinLocal: new vec3(0, 9, 1.5)},
  {tag: "misaligned", name: "TagMisaligned", label: "misaligned", icon: "swap_horiz", twinLocal: new vec3(5, 7.5, 1.5)}
]

@component
export class LastPrintFitTestUI extends BaseScriptComponent {
  @input
  @allowUndefined
  hookOpeningTarget: SceneObject

  @input
  @allowUndefined
  fitTagsRoot: SceneObject

  @input
  @allowUndefined
  pinnedTag: SceneObject

  @input
  hookButtonSizeCm: number = 2.4

  @input
  tagButtonWidthCm: number = 4.4

  @input
  tagButtonHeightCm: number = 4

  @input
  pinnedWidthCm: number = 16

  @input
  pinnedHeightCm: number = 5

  /** TwinRoot-local point the pinned tag leader points at (the hook opening). */
  @input
  leaderTargetTwinLocal: vec3 = new vec3(0, 2.6, -0.4)

  private hookPinchedEvent = new Event<void>()
  private tagChosenEvent = new Event<{tag: FitTag}>()

  public get onHookPinched(): PublicApi<void> {
    return this.hookPinchedEvent.publicApi()
  }

  public get onTagChosen(): PublicApi<{tag: FitTag}> {
    return this.tagChosenEvent.publicApi()
  }

  private built = false
  private hookRoot: SceneObject | null = null
  private tagsRoot: SceneObject | null = null
  private pinnedRoot: SceneObject | null = null
  private hookButtonObj: SceneObject | null = null
  private pinnedLabelText: Text | null = null
  private pinnedSuggestionText: Text | null = null
  private pinnedFlex: FlexLayout | null = null
  private leaderObj: SceneObject | null = null

  // State pushed before build is applied after build.
  private wantHook = false
  private wantTags = false
  private wantPinned = false
  private pendingLabel = "too tight"
  private pendingSuggestion = ""

  onAwake(): void {
    this.hookRoot = this.hookOpeningTarget ?? this.findByName("HookOpeningTarget")
    this.tagsRoot = this.fitTagsRoot ?? this.findByName("FitTagsRoot")
    this.pinnedRoot = this.pinnedTag ?? this.findByName("PinnedTag")

    if (this.hookRoot) {
      this.safeBuild("HookOpeningTarget", () => this.buildHook(this.hookRoot))
    } else {
      print(`${LOG} HookOpeningTarget not found. Check scene wiring.`)
    }
    if (this.tagsRoot) {
      this.safeBuild("FitTagsRoot", () => this.buildTags(this.tagsRoot))
    } else {
      print(`${LOG} FitTagsRoot not found. Check scene wiring.`)
    }
    if (this.pinnedRoot) {
      this.safeBuild("PinnedTag", () => this.buildPinned(this.pinnedRoot))
    } else {
      print(`${LOG} PinnedTag not found. Check scene wiring.`)
    }

    this.built = true
    this.applyVisibility()

    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  // ---------------------------------------------------------------- public API

  public showHookTarget(): void {
    this.wantHook = true
    this.applyVisibility()
  }

  public hideHookTarget(): void {
    this.wantHook = false
    this.applyVisibility()
  }

  public showTags(): void {
    this.wantTags = true
    this.applyVisibility()
  }

  public hideTags(): void {
    this.wantTags = false
    this.applyVisibility()
  }

  public showPinnedTag(tagLabel: string, suggestion: string): void {
    this.pendingLabel = tagLabel ?? ""
    this.pendingSuggestion = suggestion ?? ""
    this.wantPinned = true
    this.applyPinnedText()
    this.applyVisibility()
  }

  public hidePinnedTag(): void {
    this.wantPinned = false
    this.applyVisibility()
  }

  public resetView(): void {
    this.wantHook = false
    this.wantTags = false
    this.wantPinned = false
    this.applyVisibility()
  }

  // ---------------------------------------------------------------- build

  private buildHook(root: SceneObject): void {
    const size = this.hookButtonSizeCm > 0 ? this.hookButtonSizeCm : 2.4
    const btnObj = this.getOrCreateChild(root, "HookOpeningButton")
    btnObj.getTransform().setLocalPosition(vec3.zero())
    this.hookButtonObj = btnObj

    let button = btnObj.getComponent(Button.getTypeName()) as Button
    if (!button) {
      button = btnObj.createComponent(Button.getTypeName()) as Button
      button.setVariant({theme: "System3", shape: "Round", style: "Primary"})
      button.size = new vec3(size, size, 1)
      button.initialize()
      tintButton(button, TINT_PRIMARY)
      lightContent(addContentToElement(btnObj, {text: "+", textSize: 40}))
    }
    button.onTriggerUp.add(() => {
      this.hookPinchedEvent.invoke(undefined)
    })

    const hintObj = this.getOrCreateChild(root, "HookHint")
    hintObj.getTransform().setLocalPosition(new vec3(0, size / 2 + 1.8, 0.1))
    this.makeText(hintObj, "Pinch hook opening", TEXT_WHITE, 36, 10, 1.4)
  }

  private buildTags(root: SceneObject): void {
    const w = this.tagButtonWidthCm > 0 ? this.tagButtonWidthCm : 4.4
    const h = this.tagButtonHeightCm > 0 ? this.tagButtonHeightCm : 4
    const textSize = TAG_TEXT_SIZE
    const twin = root.getParent()

    for (const spec of TAG_SPECS) {
      const obj = this.getOrCreateChild(root, spec.name)
      obj.getTransform().setLocalPosition(this.twinLocalToLocal(twin, root, spec.twinLocal))

      let button = obj.getComponent(Button.getTypeName()) as Button
      if (!button) {
        button = obj.createComponent(Button.getTypeName()) as Button
        button.setVariant({theme: "System3", shape: "Rectangle", style: "Secondary"})
        button.size = new vec3(w, h, 1)
        button.initialize()
        tintButton(button, TINT_TAG)
        const icon = this.loadIcon(spec.icon)
        if (icon) {
          lightContent(addContentToElement(obj, {text: spec.label, leadingIcon: icon, iconLayout: "top", textSize}))
        } else {
          lightContent(addContentToElement(obj, {text: spec.label, textSize}))
        }
      }
      const tag = spec.tag
      button.onTriggerUp.add(() => {
        this.tagChosenEvent.invoke({tag})
        this.hideTags()
      })
    }
  }

  private buildPinned(root: SceneObject): void {
    const w = this.pinnedWidthCm > 0 ? this.pinnedWidthCm : 16
    const h = this.pinnedHeightCm > 0 ? this.pinnedHeightCm : 5

    // Backing plate at z 0.
    const backingObj = this.getOrCreateChild(root, "PinnedTagBacking")
    backingObj.getTransform().setLocalPosition(vec3.zero())
    let backing = backingObj.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    if (!backing) {
      backing = backingObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    }
    backing.size = new vec2(w, h)
    backing.cornerRadius = 0.8
    backing.backgroundColor = PINNED_BACKING
    backing.border = true
    backing.borderSize = 0.12
    backing.borderColor = SIGNAL_RED
    backing.renderOrder = 0

    // Content layer at +0.1 cm, laid out by a column FlexLayout.
    const contentObj = this.getOrCreateChild(root, "PinnedTagContent")
    contentObj.getTransform().setLocalPosition(new vec3(0, 0, 0.1))

    const labelObj = this.getOrCreateChild(contentObj, "PinnedTagLabel")
    this.pinnedLabelText = this.makeText(labelObj, this.pendingLabel, SIGNAL_RED, 64, w - 1.5, 1.8)
    this.ensureFlexItem(labelObj)

    const suggestionObj = this.getOrCreateChild(contentObj, "PinnedTagSuggestion")
    this.pinnedSuggestionText = this.makeText(suggestionObj, this.pendingSuggestion, TEXT_WHITE, 40, w - 1.5, 1.6)
    this.ensureFlexItem(suggestionObj)

    let flex = contentObj.getComponent(FlexLayout.getTypeName()) as FlexLayout
    if (!flex) {
      flex = contentObj.createComponent(FlexLayout.getTypeName()) as FlexLayout
    }
    flex.direction = FlexDirection.Column
    flex.justifyContent = FlexJustify.Center
    flex.alignItems = FlexAlign.Center
    flex.width = w - 1
    flex.height = h - 0.6
    flex.rowGap = 0.3
    flex.refreshChildren()
    this.pinnedFlex = flex

    // Leader line toward the hook opening.
    this.leaderObj = this.getOrCreateChild(root, "PinnedTagLeader")
    this.buildLeader(root, this.leaderObj, w)
  }

  private buildLeader(root: SceneObject, leaderObj: SceneObject, panelWidth: number): void {
    const twin = root.getParent()
    const targetLocal = this.twinLocalToLocal(twin, root, this.leaderTargetTwinLocal)
    // Start on the panel edge closest to the target (left or right edge mid-point).
    const startX = targetLocal.x < 0 ? -panelWidth / 2 : panelWidth / 2
    const start = new vec3(startX, 0, 0)
    const delta = targetLocal.sub(start)
    const fullLen = delta.length
    if (fullLen < 0.6) {
      leaderObj.enabled = false
      return
    }
    const dir = delta.normalize()
    const len = fullLen - 0.5 // stop just short of the hook opening
    const end = start.add(dir.uniformScale(len))
    const mid = start.add(end).uniformScale(0.5)

    const t = leaderObj.getTransform()
    t.setLocalPosition(mid)
    t.setLocalRotation(quat.rotationFromTo(vec3.right(), dir))

    let line = leaderObj.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    if (!line) {
      line = leaderObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    }
    line.size = new vec2(len, 0.12)
    line.cornerRadius = 0.05
    line.backgroundColor = SIGNAL_RED
    line.border = false
    line.renderOrder = 1
  }

  // ---------------------------------------------------------------- runtime

  private onUpdate(): void {
    const btn = this.hookButtonObj
    if (!btn || !this.hookRoot || !this.hookRoot.enabled) return
    const s = 1 + 0.08 * Math.sin(getTime() * 4)
    btn.getTransform().setLocalScale(new vec3(s, s, 1))
  }

  private applyVisibility(): void {
    if (!this.built) return
    if (this.hookRoot) this.hookRoot.enabled = this.wantHook
    if (this.tagsRoot) this.tagsRoot.enabled = this.wantTags
    if (this.pinnedRoot) this.pinnedRoot.enabled = this.wantPinned
  }

  private applyPinnedText(): void {
    if (this.pinnedLabelText) this.pinnedLabelText.text = this.pendingLabel
    if (this.pinnedSuggestionText) this.pinnedSuggestionText.text = this.pendingSuggestion
    if (this.pinnedFlex) this.pinnedFlex.markDirty()
  }

  // ---------------------------------------------------------------- helpers

  private safeBuild(what: string, fn: () => void): void {
    try {
      fn()
    } catch (e) {
      print(`${LOG} failed to build ${what}: ${e}`)
    }
  }

  private makeText(obj: SceneObject, value: string, color: vec4, size: number, wCm: number, hCm: number): Text {
    let text = obj.getComponent("Component.Text") as Text
    if (!text) {
      text = obj.createComponent("Component.Text") as Text
    }
    text.text = value
    text.size = size
    text.layoutRect = Rect.create(-wCm / 2, wCm / 2, -hCm / 2, hCm / 2)
    text.sizeToFit = true
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.textFill.color = color
    text.depthTest = true
    return text
  }

  private ensureFlexItem(obj: SceneObject): void {
    if (!obj.getComponent(FlexItem.getTypeName())) {
      obj.createComponent(FlexItem.getTypeName())
    }
  }

  /** Converts a TwinRoot-local point into `host`-local space via world transforms. */
  private twinLocalToLocal(twin: SceneObject | null, host: SceneObject, p: vec3): vec3 {
    if (!twin) return p
    const world = twin.getTransform().getWorldTransform().multiplyPoint(p)
    return host.getTransform().getInvertedWorldTransform().multiplyPoint(world)
  }

  private loadIcon(name: string): Texture | null {
    try {
      switch (name) {
        case "compress":
          return requireAsset("../Icons/compress.png") as Texture
        case "expand":
          return requireAsset("../Icons/expand.png") as Texture
        case "swap_horiz":
          return requireAsset("../Icons/swap_horiz.png") as Texture
        default:
          return null
      }
    } catch (e) {
      print(`${LOG} icon ${name} failed to load; using text only. ${e}`)
      return null
    }
  }

  private getOrCreateChild(parent: SceneObject, name: string): SceneObject {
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
    const count = global.scene.getRootObjectsCount()
    for (let i = 0; i < count; i++) {
      const found = this.searchTree(global.scene.getRootObject(i), name)
      if (found) return found
    }
    return null
  }

  private searchTree(obj: SceneObject, name: string): SceneObject | null {
    if (obj.name === name) return obj
    for (let i = 0; i < obj.getChildrenCount(); i++) {
      const found = this.searchTree(obj.getChild(i), name)
      if (found) return found
    }
    return null
  }
}
