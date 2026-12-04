# LastPrint UI shared doctrine (ui step) -- read fully before writing your module

## Resolved environment (verified from tool results / Cache declarations)
- Lens Studio 5.25.1.26112106.
- Packages are on the LEGACY line: `SpectaclesUIKit.lspkg` (reported 2.0.0) and
  `SpectaclesInteractionKit.lspkg` (reported 2.0.0). There is NO `UIKit.lspkg` / `InteractionKit.lspkg`.
  -> Every UIKit import starts `SpectaclesUIKit.lspkg/Scripts/`; IK imports start `SpectaclesInteractionKit.lspkg/`.
  -> `references/uikit-4.0.md` rules apply conceptually, but its import prefix and theme name do NOT. Verify any
     symbol you use against `Cache/TypeScript/Src/Packages/SpectaclesUIKit.lspkg/Scripts/...` (read-only).
- Checked-in `UIKitHelpers.ts` FAILED the version gate (stamped UIKit/IK 4.0.0). Do NOT copy or import it. There is
  no shared helper file; each module is self-contained.
- Theme name on this line is `"SnapOS3"` (NOT "System3"). Button styles for SnapOS3: `Prism`, `PrismGhost`,
  `Primary`, `Secondary`, `Ghost`. Shapes: `Rectangle`, `Capsule`, `Round`.
- `createChildSceneObjectWithParentLayer` does NOT exist on this line. Create children with
  `global.scene.createSceneObject(name)`, then `obj.setParent(parent)` and `obj.layer = parent.layer`.

## Verified imports (exact)
```ts
import Event, {PublicApi} from "SpectaclesInteractionKit.lspkg/Utils/Event"   // new Event<T>(); ev.invoke(x); ev.publicApi()
import {Button} from "SpectaclesUIKit.lspkg/Scripts/Components/Button/Button"
import {addContentToElement} from "SpectaclesUIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {ElementContent} from "SpectaclesUIKit.lspkg/Scripts/Components/Content/ElementContent"
import {RoundedRectangle} from "SpectaclesUIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {FlexLayout} from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {FlexDirection, FlexJustify, FlexAlign} from "SpectaclesUIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import WorldCameraFinderProvider from "SpectaclesInteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
```
Types imported from core (`./core/...`) are allowed (type-only); never edit core.

## Verified API facts (legacy SpectaclesUIKit in this project)
- Button: `const b = obj.createComponent(Button.getTypeName()) as Button; b.setVariant({theme:"SnapOS3", shape:"Rectangle"|"Capsule"|"Round", style:"Primary"|...}); b.size = new vec3(w,h,1); b.initialize(); addContentToElement(obj, {text, leadingIcon?, textSize?}); b.onTriggerUp.add(cb)`.
  setVariant BEFORE initialize; subscribe events right after initialize (never in a per-frame retry).
  `b.inactive = true/false` for disabled. `b.onHoverEnter/onHoverExit` exist. Hover highlight comes from the theme.
  Button already carries an SIK Interactable + collider -> pinchable by mouse in Interactive Preview and by LEAF.
- ElementContent (from addContentToElement): setters `text`, `textSize` (font number, default 48; use 28-40 here),
  `leadingIcon`, `trailingIcon`, `iconLayout`, `contentAlignment`, `spacing`, `sizeOverride` (vec2, cm), `opacity`.
  Text color comes from the theme (light). Changing `content.text` at runtime is supported.
- Colored / live-updating standalone labels (verdict, readouts, reasons, summaries, notes): use a raw `Text`
  component (`obj.createComponent("Component.Text") as Text`), `text.size` (font size ~ 40-80 for 1 cm-ish at this scale;
  check: Text size is in points; use `text.worldSpaceRect = Rect.create(-w/2, w/2, -h/2, h/2)` and
  `text.sizeToFit = true` to bound it in cm), `text.textFill.color = vec4`, `text.horizontalAlignment = HorizontalAlignment.Center`,
  `text.verticalAlignment = VerticalAlignment.Center`, `text.depthTest = true`. Verify property names against
  `Support/` / StudioLib d.ts if unsure.
- RoundedRectangle (light backing plate; auto-initializes in OnStart): `size` (vec2 cm), `cornerRadius`,
  `backgroundColor` (vec4), `border` (bool), `borderSize`, `borderColor`, `renderOrder`.
  Use this INSTEAD of Frame for every fixed surface (Frame on this line adds its own drag/manipulation, billboard and a
  4 cm margin, which would let the user drag the strip off the twin). This is a deliberate decision.
- FlexLayout (component on the container): `direction`, `justifyContent`, `alignItems`, `width`, `height`,
  `rowGap`/`columnGap`/`gap`, `padding*`, `refreshChildren()`, `forceLayout()`. Each managed child gets a `FlexItem`
  (`flexGrow`, `flexShrink`, `margin*`, `setFlex(grow, shrink?, basis?)`). FlexItem has NO public overrideWidth/Height
  setter on this line -- give children intrinsic size via the Button/Element `size`. Use `alignItems: FlexAlign.Center`
  for button rows (Stretch only where a child must fill the cross axis). Call `refreshChildren()` after adding children.
  Flex is used for button rows (stage chips row, action row, fix-card button row). Spatially arranged elements that
  the plan pins to specific 3D offsets (markers on a fan arc, tags on an arc, labels above the twin) are positioned by
  their plan-given local offsets -- that is 3D placement, not 2D panel layout.

## Cross-module rules (all modules)
1. Class: `@component export class <ClassName> extends BaseScriptComponent`. Events: private `Event<T>` field +
   public getter/readonly property typed `PublicApi<T>` returning `ev.publicApi()`, EXACTLY as named in ui_api.
   For `PublicApi<void>` use `new Event<void>()` and `invoke(undefined)`.
2. Host resolution: the scene-authored root(s) are `@input @allowUndefined` SceneObject fields; if unset, fall back to
   `this.getSceneObject()` (for single-root modules) or a recursive name search from the scene roots
   (`global.scene.getRootObjectsCount()/getRootObject(i)`, then `getChildrenCount()/getChild(i)`; SceneObject has no
   findChild). If still missing: `print("[LastPrintXxxUI] <root> not found. Check scene wiring.")` and return (fail
   closed -- public methods become no-ops, never throw).
3. Build everything in `onAwake` (scene hosts exist then) -- runtime UIKit children are the documented exception for
   generated controls on a scene-authored host. Reuse an existing child of the exact leaf name if present instead of
   creating a duplicate. Public methods must be safe to call before/after build (guard with a `built` flag; if called
   before build, store state and apply after build).
4. STABLE NAMES: every child named in its module brief MUST use the exact leaf name (LEAF tests find them by name).
5. Depth: each panel root with a backing plate: backing RoundedRectangle at local z 0, content container at local
   z +0.1 cm (one offset per stacked layer, not per nesting level). Set `renderOrder` of content above backing.
6. Visibility: hide/show by toggling ONE host's `enabled` (it carries backing + content).
7. Additive display: all text white/near-white or the signal colors; backings are translucent light
   (e.g. backgroundColor vec4(1,1,1,0.10)-(0.18) with a light border vec4(1,1,1,0.5)); never rely on dark fill.
   Palette: white (0.98,0.98,0.98,1), warm grey (0.85,0.83,0.80,1), signal orange (1.0,0.55,0.15,1),
   signal red (1.0,0.30,0.28,1), mint (0.45,1.0,0.75,1), soft cyan (0.55,0.90,1.0,1), amber (1.0,0.80,0.30,1).
   Expose colors / sizes listed in the brief as `@input` with sensible initializers (guard numeric inputs that arrive
   as 0: `const r = this.fanRadiusCm > 0 ? this.fanRadiusCm : 7`).
8. Targets: buttons >= 2.2 cm tall (fit-test tags 4 cm, markers 3 cm), Capsule/Rectangle with Primary for the main
   action, Secondary for secondary, Ghost/PrismGhost for chips. Hover highlight is theme-provided.
9. Icons: load ONLY these paths, inside onAwake (never module top level), wrapped in try/catch; on failure log once
   and fall back to text only:
   `requireAsset("../Icons/<name>.png") as Texture`. Available names: straighten, print, play_arrow, stop_circle,
   check_circle, content_cut, arrow_back, upgrade, restart_alt, compress, expand, swap_horiz, warning, info.
   Mapping: adjustToFit->straighten, printIt->print, continue->play_arrow, done->check_circle, makeV2->upgrade,
   resetLoop->restart_alt, back->arrow_back, stopPrint->stop_circle, tooTight->compress, tooLoose->expand,
   misaligned->swap_horiz, fixCard issue->warning, pinned suggestion/info->info, marker->content_cut.
10. Billboarding (labels that "face the user"): in an UpdateEvent, if a camera transform is known
    (`WorldCameraFinderProvider.getInstance().getTransform()` -- verify method name in the d.ts; else skip), rotate the
    label host with `quat.lookAt(dirFromCameraToLabel... )` so text faces the camera. Keep it cheap; skip when hidden.
11. Pulsing: use an UpdateEvent with `getTime()`; only mutate when the target is enabled.
12. Logging prefix: `[LastPrintXxxUI]`. No `window`/`document`. No `any`-casts into UIKit privates.
13. Own exactly your one file. Do not touch other files. Do not recompile-fight other modules' errors; the ui step
    recompiles the whole set.
