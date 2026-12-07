// LastPrintUIStyle -- shared additive-display palette + UIKit 4.0 tint helpers for the LastPrint UI modules.
// Owns: colours (light text on dim translucent backings, no dark fills) and the button/content tint calls.
// Must not: touch Lens objects at import time or hold any state.
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {fontFor, applyFont} from "./LastPrintFont"
import {ElementContent} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"
import {GradientParameters} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleTypes"

// Additive display: black renders transparent, brightness = visibility.
export const UI_PANEL_BG = new vec4(0.22, 0.25, 0.3, 0.8) // dim translucent cool grey
export const UI_PANEL_BORDER = new vec4(0.78, 0.82, 0.88, 0.75)
export const UI_TEXT = new vec4(1, 1, 1, 1)
export const UI_TEXT_DIM = new vec4(0.86, 0.89, 0.93, 1)
export const UI_SIGNAL_RED = new vec4(1.0, 0.36, 0.32, 1)
export const UI_ACCENT_ORANGE = new vec4(1.0, 0.55, 0.15, 1)

export type ButtonTint = {idle: vec4; hover: vec4; pressed: vec4; inactive: vec4}

export const TINT_PRIMARY: ButtonTint = {
  idle: new vec4(0.14, 0.52, 0.96, 1),
  hover: new vec4(0.28, 0.63, 1.0, 1),
  pressed: new vec4(0.1, 0.42, 0.82, 1),
  inactive: new vec4(0.34, 0.37, 0.42, 0.7)
}
export const TINT_SECONDARY: ButtonTint = {
  idle: new vec4(0.52, 0.56, 0.63, 0.9),
  hover: new vec4(0.64, 0.68, 0.75, 0.95),
  pressed: new vec4(0.44, 0.48, 0.55, 0.95),
  inactive: new vec4(0.4, 0.42, 0.46, 0.6)
}
export const TINT_CHIP_IDLE: ButtonTint = {
  idle: new vec4(0.5, 0.53, 0.6, 0.8),
  hover: new vec4(0.62, 0.65, 0.72, 0.9),
  pressed: new vec4(0.5, 0.53, 0.6, 0.8),
  inactive: new vec4(0.5, 0.53, 0.6, 0.8)
}
export const TINT_CHIP_LIT: ButtonTint = {
  idle: new vec4(0.98, 0.52, 0.12, 1),
  hover: new vec4(0.98, 0.52, 0.12, 1),
  pressed: new vec4(0.98, 0.52, 0.12, 1),
  inactive: new vec4(0.98, 0.52, 0.12, 1)
}
export const TINT_MARKER: ButtonTint = {
  idle: new vec4(0.9, 0.36, 0.3, 0.95),
  hover: new vec4(1.0, 0.5, 0.42, 1),
  pressed: new vec4(0.78, 0.28, 0.24, 1),
  inactive: new vec4(0.4, 0.36, 0.36, 0.6)
}
export const TINT_TAG: ButtonTint = TINT_SECONDARY

function solid(c: vec4): GradientParameters {
  return {
    enabled: true,
    type: "Linear",
    start: new vec2(-1, 0),
    end: new vec2(1, 0),
    stop0: {enabled: true, percent: 0, color: c},
    stop1: {enabled: true, percent: 0.5, color: c},
    stop2: {enabled: true, percent: 1, color: c}
  }
}

/**
 * Replace a UIKit 4.0 button's themed fill with solid additive-safe colours. Call after initialize().
 * Only RoundedRectangle-backed styles (Primary / Secondary / Ghost) expose per-state gradients;
 * other visuals are left as themed.
 */
export function tintButton(button: Button, tint: ButtonTint): void {
  if (!button) return
  try {
    const v = button.visual as any
    if (!v || !("defaultGradient" in v)) return
    v.defaultGradient = solid(tint.idle)
    v.hoveredGradient = solid(tint.hover)
    v.triggeredGradient = solid(tint.pressed)
    v.inactiveGradient = solid(tint.inactive)
    v.toggledDefaultGradient = solid(tint.idle)
    v.toggledHoveredGradient = solid(tint.hover)
    v.toggledTriggeredGradient = solid(tint.pressed)
    const b = new vec4(Math.min(1, tint.hover.r + 0.15), Math.min(1, tint.hover.g + 0.15), Math.min(1, tint.hover.b + 0.15), 1)
    v.borderDefaultGradient = solid(b)
    v.borderHoveredGradient = solid(b)
    v.borderTriggeredGradient = solid(b)
    v.borderInactiveGradient = solid(tint.inactive)
  } catch (e) {
    print("[LastPrintUIStyle] tintButton failed: " + e)
  }
}

/** White text + white icon tint on a UIKit content block (theme colours resolve dark on light fills). */
export function lightContent(content: ElementContent, color: vec4 = UI_TEXT): ElementContent {
  if (!content) return content
  content.useThemeColors = false
  content.useTextColorOverride = true
  content.textColorOverride = color
  // Inter semibold on every button label (UIKit reads _font when it builds the text; set the live one too)
  ;(content as unknown as {_font: Font})._font = fontFor(600)
  if (content.textComponent) applyFont(content.textComponent, 600)
  return content
}

/** Guide View toggle: cyan/white glass (not orange). LIT is the brighter cyan glow just after a change. */
export const TINT_VIEW: ButtonTint = {
  idle: new vec4(0.22, 0.62, 0.78, 0.9),
  hover: new vec4(0.36, 0.78, 0.92, 1),
  pressed: new vec4(0.5, 0.9, 1, 1),
  inactive: new vec4(0.4, 0.46, 0.5, 0.6)
}
export const TINT_VIEW_LIT: ButtonTint = {
  idle: new vec4(0.45, 0.88, 1, 1),
  hover: new vec4(0.6, 0.95, 1, 1),
  pressed: new vec4(0.7, 1, 1, 1),
  inactive: new vec4(0.4, 0.46, 0.5, 0.6)
}
