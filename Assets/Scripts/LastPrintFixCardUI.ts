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
  TINT_PRIMARY,
  TINT_SECONDARY,
  UI_PANEL_BG,
  UI_SIGNAL_RED,
  UI_TEXT,
  UI_TEXT_DIM,
  lightContent,
  tintButton
} from "./LastPrintUIStyle"

// In-code defaults (demoted from @inputs): additive-safe colours and font sizes.
const BACKING_COLOR = UI_PANEL_BG
const BORDER_COLOR = new vec4(1.0, 0.36, 0.32, 0.9)
const ISSUE_COLOR = UI_SIGNAL_RED
const FIX_COLOR = UI_TEXT
const STATUS_COLOR = UI_TEXT_DIM
const ISSUE_FONT_SIZE = 56
const FIX_FONT_SIZE = 44
const STATUS_FONT_SIZE = 36

/**
 * LastPrintFixCardUI -- passive "fix card" shown next to a detected print issue.
 * Renders pushed text (issue / fix / status), draws a thin leader line from the card's bottom
 * edge to an anchor point, and reports intent via onContinue / onStopPrint. Holds no domain state.
 */
@component
export class LastPrintFixCardUI extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Scene-authored FixCard host. Falls back to this SceneObject.")
  cardRoot: SceneObject

  @input
  @hint("Card backing width (cm)")
  cardWidthCm: number = 12

  @input
  @hint("Card backing height (cm)")
  cardHeightCm: number = 7

  @input
  @hint("Leader line thickness (cm)")
  leaderWidthCm: number = 0.08

  private continueEvent = new Event<void>()
  private stopPrintEvent = new Event<void>()

  public get onContinue(): PublicApi<void> {
    return this.continueEvent.publicApi()
  }

  public get onStopPrint(): PublicApi<void> {
    return this.stopPrintEvent.publicApi()
  }

  private root: SceneObject | null = null
  private built = false
  private backing: RoundedRectangle | null = null
  private contentLayout: FlexLayout | null = null
  private issueContent: ElementContent | null = null
  private fixText: Text | null = null
  private statusObj: SceneObject | null = null
  private statusText: Text | null = null
  private leaderObj: SceneObject | null = null
  private leaderRect: RoundedRectangle | null = null

  // Pending state (applied after build if a public call arrives early).
  private pendingShow: {issue: string; fix: string; anchor: vec3} | null = null
  private pendingStatus: string | null = null
  private pendingHide = false

  onAwake(): void {
    this.root = this.cardRoot ? this.cardRoot : this.getSceneObject()
    if (!this.root) {
      print("[LastPrintFixCardUI] FixCard root not found. Check scene wiring.")
      return
    }
    try {
      this.build(this.root)
    } catch (e) {
      print("[LastPrintFixCardUI] build failed: " + e)
      return
    }
    this.built = true

    // Hidden at start unless a show already arrived.
    if (this.pendingShow) {
      const p = this.pendingShow
      this.pendingShow = null
      this.showFixCard(p.issue, p.fix, p.anchor)
    } else {
      this.root.enabled = false
    }
    this.applyStatus(this.pendingStatus)
    if (this.pendingHide) {
      this.pendingHide = false
      this.hideFixCard()
    }
  }

  // ---------------------------------------------------------------- public API

  public showFixCard(issue: string, fix: string, anchorWorldPos: vec3): void {
    if (!this.built || !this.root) {
      this.pendingShow = {issue, fix, anchor: anchorWorldPos}
      this.pendingHide = false
      return
    }
    if (this.issueContent) this.issueContent.text = issue ?? ""
    if (this.fixText) this.fixText.text = fix ?? ""
    this.root.enabled = true
    this.positionLeader(anchorWorldPos)
    this.relayout()
  }

  public hideFixCard(): void {
    if (!this.built || !this.root) {
      this.pendingShow = null
      this.pendingHide = true
      return
    }
    this.root.enabled = false
  }

  public setStatus(text: string | null): void {
    this.pendingStatus = text
    if (!this.built) return
    this.applyStatus(text)
  }

  // ---------------------------------------------------------------- build

  private build(root: SceneObject): void {
    const w = this.cardWidthCm > 0 ? this.cardWidthCm : 12
    const h = this.cardHeightCm > 0 ? this.cardHeightCm : 7
    const innerW = w - 2
    const innerH = h - 1

    // Backing plate at local z 0.
    const backingObj = this.getOrCreateChild(root, "FixCardBacking")
    backingObj.getTransform().setLocalPosition(new vec3(0, 0, 0))
    const rr = backingObj.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    rr.size = new vec2(w, h)
    rr.cornerRadius = 0.6
    rr.backgroundColor = BACKING_COLOR
    rr.border = true
    rr.borderSize = 0.08
    rr.borderColor = BORDER_COLOR
    rr.renderOrder = 0
    this.backing = rr

    // Content container at local z +0.1 with a column FlexLayout.
    const content = this.getOrCreateChild(root, "FixCardContent")
    content.getTransform().setLocalPosition(new vec3(0, 0, 0.1))
    const layout = content.createComponent(FlexLayout.getTypeName()) as FlexLayout
    layout.direction = FlexDirection.Column
    layout.justifyContent = FlexJustify.Center
    layout.alignItems = FlexAlign.Center
    layout.width = innerW
    layout.height = innerH
    layout.rowGap = 0.25
    this.contentLayout = layout

    // Issue line: standalone UIKit content = [warning icon] + red issue text.
    const issueObj = this.getOrCreateChild(content, "FixIssueText")
    const issueCfg: {text: string; textSize: number; sizeOverride: vec2; leadingIcon?: Texture} = {
      text: "Corner lifting",
      textSize: ISSUE_FONT_SIZE,
      sizeOverride: new vec2(innerW, 1.2)
    }
    const warnIcon = this.loadIcon("warning")
    if (warnIcon) issueCfg.leadingIcon = warnIcon
    this.issueContent = lightContent(addContentToElement(issueObj, issueCfg), ISSUE_COLOR)
    const issueItem = issueObj.createComponent(FlexItem.getTypeName()) as FlexItem
    issueItem.overrideWidth = innerW
    issueItem.overrideHeight = 1.2
    this.fixText = this.makeTextRow(content, "FixFixText", innerW, 1.0, FIX_FONT_SIZE, FIX_COLOR, "Raise bed temp +5 °C, then continue")
    this.statusText = this.makeTextRow(content, "FixStatusText", innerW, 0.8, STATUS_FONT_SIZE, STATUS_COLOR, "")
    this.statusObj = this.statusText ? this.statusText.getSceneObject() : null

    // Button row.
    const row = this.getOrCreateChild(content, "FixButtonRow")
    const rowItem = row.createComponent(FlexItem.getTypeName()) as FlexItem
    rowItem.overrideWidth = innerW
    rowItem.overrideHeight = 2.4
    const rowLayout = row.createComponent(FlexLayout.getTypeName()) as FlexLayout
    rowLayout.direction = FlexDirection.Row
    rowLayout.justifyContent = FlexJustify.Center
    rowLayout.alignItems = FlexAlign.Center
    rowLayout.width = innerW
    rowLayout.height = 2.4
    rowLayout.columnGap = 0.5

    const playIcon = this.loadIcon("play_arrow")
    const stopIcon = this.loadIcon("stop_circle")
    this.makeButton(row, "FixContinueButton", "Primary", TINT_PRIMARY, "Continue", playIcon, () => this.continueEvent.invoke(undefined))
    this.makeButton(row, "FixStopButton", "Secondary", TINT_SECONDARY, "Stop print", stopIcon, () => this.stopPrintEvent.invoke(undefined))
    rowLayout.refreshChildren()

    // Leader line (child of the card root, sits just behind the content layer).
    const leader = this.getOrCreateChild(root, "FixCardLeader")
    leader.getTransform().setLocalPosition(new vec3(0, -h / 2, 0.05))
    const lr = leader.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    const lw = this.leaderWidthCm > 0 ? this.leaderWidthCm : 0.08
    lr.size = new vec2(lw, 1)
    lr.cornerRadius = lw / 2
    lr.backgroundColor = ISSUE_COLOR
    lr.border = false
    lr.renderOrder = 0
    leader.enabled = false
    this.leaderObj = leader
    this.leaderRect = lr

    // Status hidden until set.
    if (this.statusObj) this.statusObj.enabled = false
    layout.refreshChildren()
  }

  private makeTextRow(
    parent: SceneObject,
    name: string,
    widthCm: number,
    heightCm: number,
    fontSize: number,
    color: vec4,
    initial: string
  ): Text {
    const obj = this.getOrCreateChild(parent, name)
    const t = obj.createComponent("Component.Text") as Text
    t.text = initial
    t.size = fontSize > 0 ? fontSize : 40
    t.horizontalAlignment = HorizontalAlignment.Center
    t.verticalAlignment = VerticalAlignment.Center
    t.horizontalOverflow = HorizontalOverflow.Shrink
    t.layoutRect = Rect.create(-widthCm / 2, widthCm / 2, -heightCm / 2, heightCm / 2)
    t.textFill.color = color
    t.depthTest = true
    t.renderOrder = 1
    const item = obj.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = widthCm
    item.overrideHeight = heightCm
    return t
  }

  private makeButton(
    parent: SceneObject,
    name: string,
    style: string,
    tint: ButtonTint,
    label: string,
    icon: Texture | null,
    onTrigger: () => void
  ): Button {
    const obj = this.getOrCreateChild(parent, name)
    const b = obj.createComponent(Button.getTypeName()) as Button
    b.setVariant({theme: "System3", shape: "Capsule", style})
    b.size = new vec3(4.5, 2.4, 1)
    b.initialize()
    tintButton(b, tint)
    const cfg: {text: string; textSize: number; leadingIcon?: Texture} = {text: label, textSize: 32}
    if (icon) cfg.leadingIcon = icon
    lightContent(addContentToElement(obj, cfg))
    b.onTriggerUp.add(() => onTrigger())
    const item = obj.createComponent(FlexItem.getTypeName()) as FlexItem
    item.overrideWidth = 4.5
    item.overrideHeight = 2.4
    return b
  }

  private iconFailLogged = false

  private loadIcon(name: string): Texture | null {
    try {
      let tex: Texture | null = null
      switch (name) {
        case "play_arrow":
          tex = requireAsset("../Icons/play_arrow.png") as Texture
          break
        case "stop_circle":
          tex = requireAsset("../Icons/stop_circle.png") as Texture
          break
        case "warning":
          tex = requireAsset("../Icons/warning.png") as Texture
          break
      }
      return tex
    } catch (e) {
      if (!this.iconFailLogged) {
        this.iconFailLogged = true
        print("[LastPrintFixCardUI] icon load failed, using text-only buttons: " + e)
      }
      return null
    }
  }

  // ---------------------------------------------------------------- helpers

  private applyStatus(text: string | null): void {
    if (!this.statusObj || !this.statusText) return
    const show = text !== null && text !== undefined && text.length > 0
    this.statusText.text = show ? text : ""
    this.statusObj.enabled = show
    this.relayout()
  }

  private relayout(): void {
    if (this.contentLayout) this.contentLayout.refreshChildren()
  }

  /** Stretches the leader bar from the card's bottom edge to the anchor, in card-local space. */
  private positionLeader(anchorWorldPos: vec3): void {
    if (!this.leaderObj || !this.leaderRect || !this.root || !anchorWorldPos) return
    const h = this.cardHeightCm > 0 ? this.cardHeightCm : 7
    const rootT = this.root.getTransform()
    const localAnchor = rootT.getInvertedWorldTransform().multiplyPoint(anchorWorldPos)
    const start = new vec3(0, -h / 2, 0.05)
    const delta = localAnchor.sub(start)
    const len = delta.length
    if (len < 0.1) {
      this.leaderObj.enabled = false
      return
    }
    const dir = delta.uniformScale(1 / len)
    const t = this.leaderObj.getTransform()
    t.setLocalPosition(start.add(delta.uniformScale(0.5)))
    t.setLocalRotation(quat.rotationFromTo(vec3.up(), dir))
    t.setLocalScale(vec3.one())
    const lw = this.leaderWidthCm > 0 ? this.leaderWidthCm : 0.08
    this.leaderRect.size = new vec2(lw, len)
    this.leaderObj.enabled = true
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
}
