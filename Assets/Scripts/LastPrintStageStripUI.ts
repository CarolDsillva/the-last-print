// LastPrintStageStripUI -- stage chips + Back/Secondary/Primary actions + simulated-detection note under the twin.
// Size: > 400 lines because it builds and state-drives four chips, three action slots and the note row in one passive module.
import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexDirection, FlexJustify, FlexAlign} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {
  ButtonTint,
  TINT_CHIP_IDLE,
  TINT_CHIP_LIT,
  TINT_PRIMARY,
  TINT_SECONDARY,
  UI_TEXT,
  lightContent,
  tintButton
} from "./LastPrintUIStyle"

/** Stage shown by the strip's chips. */
export type StripStage = "preview" | "firstLayer" | "supports" | "fitTest"

/** Action a Primary / Secondary slot can carry. */
export type StripAction = "adjustToFit" | "printIt" | "continue" | "done" | "makeV2" | "resetLoop"

const LOG = "[LastPrintStageStripUI]"

const STAGES: StripStage[] = ["preview", "firstLayer", "supports", "fitTest"]
const STAGE_LABELS: Record<StripStage, string> = {
  preview: "Preview",
  firstLayer: "First layer",
  supports: "Supports",
  fitTest: "Fit"
}

const ACTION_LABELS: Record<StripAction, string> = {
  adjustToFit: "Adjust to fit",
  printIt: "Print it",
  continue: "Continue",
  done: "Done",
  makeV2: "Make v2",
  resetLoop: "Reset loop"
}

type StripIconKey = StripAction | "back" | "info" | "cut"
const ICON_KEYS: StripIconKey[] = ["back", "info", "cut", "adjustToFit", "printIt", "continue", "done", "makeV2", "resetLoop"]

/** One static requireAsset literal per icon (Lens Studio resolves only literal paths). */
function requireStripIcon(key: StripIconKey): Texture | null {
  switch (key) {
    case "back":
      return requireAsset("../Icons/arrow_back.png") as Texture
    case "info":
      return requireAsset("../Icons/info.png") as Texture
    case "cut":
      return requireAsset("../Icons/content_cut.png") as Texture
    case "adjustToFit":
      return requireAsset("../Icons/straighten.png") as Texture
    case "printIt":
      return requireAsset("../Icons/print.png") as Texture
    case "continue":
      return requireAsset("../Icons/play_arrow.png") as Texture
    case "done":
      return requireAsset("../Icons/check_circle.png") as Texture
    case "makeV2":
      return requireAsset("../Icons/upgrade.png") as Texture
    case "resetLoop":
      return requireAsset("../Icons/restart_alt.png") as Texture
  }
  return null
}

/**
 * Passive stage strip under the twin: stage chips, Back / Secondary / Primary
 * actions and a small "Simulated detection" note. Renders what is pushed and
 * reports intent through onAction / onBack; holds no domain state.
 */
@component
export class LastPrintStageStripUI extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Scene-authored StageStrip root. Falls back to this SceneObject.")
  stripRoot: SceneObject

  @input
  @hint("Strip width in cm (incl. margin).")
  stripWidthCm: number = 22

  @input
  @hint("Strip height in cm (incl. margin).")
  stripHeightCm: number = 5.4

  @input
  @widget(new ColorWidget())
  backingColor: vec4 = new vec4(0.22, 0.25, 0.3, 0.8)

  @input
  @widget(new ColorWidget())
  backingBorderColor: vec4 = new vec4(0.78, 0.82, 0.88, 0.75)

  @input
  @widget(new ColorWidget())
  noteColor: vec4 = new vec4(0.92, 0.94, 0.97, 1)

  // ---- events ----
  private readonly onActionEvent = new Event<{action: StripAction}>()
  public readonly onAction: PublicApi<{action: StripAction}> = this.onActionEvent.publicApi()

  private readonly onBackEvent = new Event<void>()
  public readonly onBack: PublicApi<void> = this.onBackEvent.publicApi()

  // ---- pushed state (stored, applied after build) ----
  private stage: StripStage = "preview"
  private primaryAction: StripAction | null = null
  private primaryEnabled: boolean = true
  private secondaryAction: StripAction | null = null
  private backVisible: boolean = true
  private noteText: string = "Simulated detection"

  // ---- built refs ----
  private built: boolean = false
  private icons: Partial<Record<StripIconKey, Texture>> = {}
  private textOnlyFallbacks: string[] = []
  private chips: {
    stage: StripStage
    button: Button
    content: ElementContent
    underline: SceneObject
  }[] = []
  private actionLayout: FlexLayout | null = null
  private backObj: SceneObject | null = null
  private primaryObj: SceneObject | null = null
  private primaryButton: Button | null = null
  private primaryContent: ElementContent | null = null
  private secondaryObj: SceneObject | null = null
  private secondaryContent: ElementContent | null = null
  private noteContent: ElementContent | null = null

  onAwake(): void {
    const root = this.stripRoot ? this.stripRoot : this.getSceneObject()
    if (!root) {
      print(LOG + " StageStrip not found. Check scene wiring.")
      return
    }
    try {
      this.loadIcons()
      this.build(root)
      this.built = true
      this.applyAll()
    } catch (e) {
      print(LOG + " build failed: " + e)
    }
  }

  // ================= public API =================

  public setStage(stage: StripStage): void {
    if (STAGES.indexOf(stage) < 0) return
    this.stage = stage
    if (this.built) this.applyStage()
  }

  public setPrimaryAction(action: StripAction | null, enabled: boolean): void {
    this.primaryAction = action
    this.primaryEnabled = enabled !== false
    if (this.built) this.applyPrimary()
  }

  public setSecondaryAction(action: StripAction | null): void {
    this.secondaryAction = action
    if (this.built) this.applySecondary()
  }

  public setBackVisible(visible: boolean): void {
    this.backVisible = !!visible
    if (this.built) this.applyBack()
  }

  public setNote(text: string): void {
    this.noteText = text === undefined || text === null ? "" : text
    if (this.built && this.noteContent) this.noteContent.text = this.noteText
  }

  // ================= build =================

  private loadIcons(): void {
    for (const key of ICON_KEYS) {
      try {
        const tex = requireStripIcon(key)
        if (tex) this.icons[key] = tex
        else this.textOnlyFallbacks.push(key)
      } catch (e) {
        this.textOnlyFallbacks.push(key)
      }
    }
    if (this.textOnlyFallbacks.length > 0) {
      print(LOG + " icons missing, text-only fallback for: " + this.textOnlyFallbacks.join(", "))
    }
  }

  private build(root: SceneObject): void {
    const w = this.stripWidthCm > 0 ? this.stripWidthCm : 22
    const h = this.stripHeightCm > 0 ? this.stripHeightCm : 5.4
    const innerW = w - 1.0
    const innerH = h - 0.6

    // Backing plate at z 0
    const backingObj = this.getOrCreateChild(root, "StageStripBacking")
    backingObj.getTransform().setLocalPosition(new vec3(0, 0, 0))
    const backing = backingObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    backing.size = new vec2(w, h)
    backing.cornerRadius = 1.2
    backing.backgroundColor = this.backingColor
    backing.border = true
    backing.borderSize = 0.08
    backing.borderColor = this.backingBorderColor
    backing.renderOrder = 0

    // Content container at +0.1 cm z: column flex
    const content = this.getOrCreateChild(root, "StageStripContent")
    content.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const column = content.createComponent(FlexLayout.getTypeName()) as FlexLayout
    column.direction = FlexDirection.Column
    column.justifyContent = FlexJustify.Center
    column.alignItems = FlexAlign.Center
    column.width = innerW
    column.height = innerH
    column.rowGap = 0.2

    // (1) Chips row
    const chipH = 1.4
    const chipsRow = this.getOrCreateChild(content, "StageChipsRow")
    const chipsLayout = chipsRow.createComponent(FlexLayout.getTypeName()) as FlexLayout
    chipsLayout.direction = FlexDirection.Row
    chipsLayout.justifyContent = FlexJustify.Center
    chipsLayout.alignItems = FlexAlign.Center
    chipsLayout.width = innerW
    chipsLayout.height = chipH
    chipsLayout.columnGap = 0.3
    this.addFlexItem(chipsRow, innerW, chipH)

    for (const stage of STAGES) {
      const chipW = stage === "supports" ? 5.6 : 4.6
      const chipObj = this.getOrCreateChild(chipsRow, "StageChip_" + stage)
      const chip = this.createButton(chipObj, "Capsule", "Ghost", chipW, chipH, TINT_CHIP_IDLE)
      const chipCfg: {text: string; textSize: number; leadingIcon?: Texture} = {text: STAGE_LABELS[stage], textSize: 28}
      if (stage === "supports" && this.icons.cut) chipCfg.leadingIcon = this.icons.cut
      const chipContent = lightContent(addContentToElement(chipObj, chipCfg))
      if (chipCfg.leadingIcon) chipContent.leadingIconSize = 0.8
      this.addFlexItem(chipObj, chipW, chipH)
      // Display-only: no trigger handler is subscribed.

      const underline = this.getOrCreateChild(chipObj, "StageChipUnderline")
      underline.getTransform().setLocalPosition(new vec3(0, -(chipH / 2) + 0.18, 0.1))
      const ul = underline.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
      ul.size = new vec2(chipW * 0.45, 0.14)
      ul.cornerRadius = 0.07
      ul.backgroundColor = new vec4(1, 1, 1, 1)
      ul.renderOrder = 3
      underline.enabled = false

      this.chips.push({stage, button: chip, content: chipContent, underline})
    }
    chipsLayout.refreshChildren()

    // (2) Action row
    const btnH = 2.2
    const backW = 4.2
    const secW = 6.0
    const priW = 7.0
    const actionRow = this.getOrCreateChild(content, "StageActionRow")
    const actionLayout = actionRow.createComponent(FlexLayout.getTypeName()) as FlexLayout
    actionLayout.direction = FlexDirection.Row
    actionLayout.justifyContent = FlexJustify.Center
    actionLayout.alignItems = FlexAlign.Center
    actionLayout.width = innerW
    actionLayout.height = btnH
    actionLayout.columnGap = 0.4
    this.addFlexItem(actionRow, innerW, btnH)
    this.actionLayout = actionLayout

    // Back
    this.backObj = this.getOrCreateChild(actionRow, "BackButton")
    const backBtn = this.createButton(this.backObj, "Capsule", "Secondary", backW, btnH, TINT_SECONDARY)
    const backCfg: {text: string; textSize: number; leadingIcon?: Texture} = {text: "Back", textSize: 34}
    if (this.icons.back) backCfg.leadingIcon = this.icons.back
    lightContent(addContentToElement(this.backObj, backCfg))
    this.addFlexItem(this.backObj, backW, btnH)
    backBtn.onTriggerUp.add(() => {
      this.onBackEvent.invoke(undefined)
    })

    // Secondary
    this.secondaryObj = this.getOrCreateChild(actionRow, "SecondaryActionButton")
    const secBtn = this.createButton(this.secondaryObj, "Capsule", "Secondary", secW, btnH, TINT_SECONDARY)
    this.secondaryContent = lightContent(addContentToElement(this.secondaryObj, {text: "", textSize: 34}))
    this.addFlexItem(this.secondaryObj, secW, btnH)
    secBtn.onTriggerUp.add(() => {
      if (this.secondaryAction) this.onActionEvent.invoke({action: this.secondaryAction})
    })

    // Primary
    this.primaryObj = this.getOrCreateChild(actionRow, "PrimaryActionButton")
    this.primaryButton = this.createButton(this.primaryObj, "Capsule", "Primary", priW, btnH, TINT_PRIMARY)
    this.primaryContent = lightContent(addContentToElement(this.primaryObj, {text: "", textSize: 36}))
    this.addFlexItem(this.primaryObj, priW, btnH)
    this.primaryButton.onTriggerUp.add(() => {
      if (this.primaryAction && this.primaryButton && !this.primaryButton.inactive) {
        this.onActionEvent.invoke({action: this.primaryAction})
      }
    })

    // (3) Simulated detection note: standalone UIKit content = [info icon] + text on the named leaf.
    const noteH = 0.8
    const noteObj = this.getOrCreateChild(content, "SimulatedDetectionNote")
    const noteCfg: {text: string; textSize: number; sizeOverride: vec2; leadingIcon?: Texture} = {
      text: this.noteText,
      textSize: 28,
      sizeOverride: new vec2(innerW, noteH)
    }
    if (this.icons.info) noteCfg.leadingIcon = this.icons.info
    this.noteContent = lightContent(addContentToElement(noteObj, noteCfg), this.noteColor)
    this.addFlexItem(noteObj, innerW, noteH)

    // Apply visibility before discovery so hidden buttons are not laid out.
    this.applyBack(false)
    this.applySecondary(false)
    this.applyPrimary(false)
    actionLayout.refreshChildren()
    column.refreshChildren()
  }

  private createButton(obj: SceneObject, shape: string, style: string, w: number, h: number, tint: ButtonTint): Button {
    let b = obj.getComponent(Button.getTypeName()) as Button
    if (!b) {
      b = obj.createComponent(Button.getTypeName()) as Button
      b.setVariant({theme: "System3", shape, style})
      b.size = new vec3(w, h, 1)
      b.initialize()
      tintButton(b, tint)
    }
    return b
  }

  private addFlexItem(obj: SceneObject, w: number, h: number): FlexItem {
    let item = obj.getComponent(FlexItem.getTypeName()) as FlexItem
    if (!item) item = obj.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = w
    item.overrideHeight = h
    item.flexShrink = 0
    return item
  }

  private getOrCreateChild(parent: SceneObject, name: string): SceneObject {
    const n = parent.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const c = parent.getChild(i)
      if (c.name === name) return c
    }
    const obj = global.scene.createSceneObject(name)
    obj.setParent(parent)
    obj.layer = parent.layer
    return obj
  }

  // ================= apply =================

  private applyAll(): void {
    this.applyStage()
    this.applyBack()
    this.applySecondary()
    this.applyPrimary()
    if (this.noteContent) this.noteContent.text = this.noteText
  }

  private applyStage(): void {
    for (const c of this.chips) {
      const lit = c.stage === this.stage
      tintButton(c.button, lit ? TINT_CHIP_LIT : TINT_CHIP_IDLE)
      c.content.textColorOverride = lit ? UI_TEXT : new vec4(0.86, 0.89, 0.93, 0.85)
      c.underline.enabled = lit
    }
  }

  private applyBack(refresh: boolean = true): void {
    if (!this.backObj) return
    if (this.backObj.enabled !== this.backVisible) {
      this.backObj.enabled = this.backVisible
      if (refresh) this.refreshActions()
    }
  }

  private applySecondary(refresh: boolean = true): void {
    if (!this.secondaryObj || !this.secondaryContent) return
    const a = this.secondaryAction
    if (a) this.setActionContent(this.secondaryContent, a)
    const show = a !== null
    if (this.secondaryObj.enabled !== show) {
      this.secondaryObj.enabled = show
      if (refresh) this.refreshActions()
    }
  }

  private applyPrimary(refresh: boolean = true): void {
    if (!this.primaryObj || !this.primaryContent || !this.primaryButton) return
    const a = this.primaryAction
    if (a) this.setActionContent(this.primaryContent, a)
    this.primaryButton.inactive = !this.primaryEnabled
    const show = a !== null
    if (this.primaryObj.enabled !== show) {
      this.primaryObj.enabled = show
      if (refresh) this.refreshActions()
    }
  }

  private setActionContent(content: ElementContent, action: StripAction): void {
    content.text = ACTION_LABELS[action]
    const icon = this.icons[action]
    content.leadingIcon = icon ? icon : null
  }

  private refreshActions(): void {
    if (this.actionLayout) this.actionLayout.refreshChildren()
  }
}
