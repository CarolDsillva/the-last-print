## Inspiration

![The problem](https://raw.githubusercontent.com/CarolDsillva/the-last-print/main/devpost/gallery/explainer-1-the-problem.png)

I print at home. A print can take hours, and two moments decide whether those hours were wasted. In both, my hands are busy and my eyes are on a real object.

- **Before printing.** On my laptop, a model has no real size. I made a perfume shelf for a niche in my wall, and the only way to know it fit was to print it.
- **After printing.** Tree supports have to come off. If I pull the wrong one first, or pull straight up, a thin feature snaps and the print starts again. I printed a support test (an overhanging arm on a thin pillar) to practise. The fragile corner where the arm meets the pillar is where it breaks.

A phone is bad at both jobs. You can't hold a phone while holding pliers and a print. You can't see a model at true size in its spot on a screen. Glasses can do both.

### Why glasses

| Glasses can… | How The Last Print uses it |
|---|---|
| **share your view** | The step to do next lights up on the trees you are looking at, on the part itself, not on a panel off to the side. |
| **draw in the world at true size** | Your model stands in the real spot at 1:1, and the verdict sits on the line you pinched: how much too wide, or how much spare. |
| **leave your hands free** | Support removal needs pliers in one hand and the print in the other. A phone needs a third hand; the glasses need none. |

![Why glasses](https://raw.githubusercontent.com/CarolDsillva/the-last-print/main/devpost/gallery/explainer-2-why-glasses.png)

## What it does

The Lens opens on a home screen with two cards: **Preview & Fit** (before you print) and **Support Removal Guide** (after you print). Both modes have a Home button back to this screen.

### Preview & Fit

![Preview & Fit](https://raw.githubusercontent.com/CarolDsillva/the-last-print/main/devpost/gallery/explainer-3-fit-check.png)

1. Pinch **Preview & Fit**. My shelf model, converted from my own STL, appears as a glowing hologram at true size: 17.43 × 5.95 × 6.38 cm. It stands upright, the way it will hang.
2. Grab it to move it. Drag the ring to turn it to any angle (free rotation, not 90° steps) and tilt it. Drag the handle to zoom from 30 % to 300 %.
3. A badge always shows the scale: **"True size · 100%"** or **"Zoomed 266% · not true size"**. Tapping **True size** returns to 100 %.
4. Pinch both edges of a spot. A measuring line appears with its length, then the verdict, with a true-size ghost of the print standing in the spot:
   - Niche A, 170.0 mm: red, **"4.3 mm too wide · scale to 97%"**. The ghost's ends glow red where it clashes.
   - Niche B, 185.0 mm: green, **"Print is 174.3 mm here · fits, 10.7 mm spare"**, plus a **Print it** button.
5. The verdict only appears at true size. A zoomed model never gets a "fits".

### Support Removal Guide

![Support Removal Guide](https://raw.githubusercontent.com/CarolDsillva/the-last-print/main/devpost/gallery/explainer-4-removal-guide.png)

1. Pinch **Support Removal Guide** and bring the print to the ring. On SPECS, the camera would recognise the print. In the preview this step is a short scan, clearly labelled **"Simulated in preview"**, ending in "Print recognised".
2. The 11 PLA tree supports lock onto the part: round footprints, light grey trunks, magenta contact tips.
3. **Before you start:** "Let the print cool fully first: PLA supports come off cleaner cold."
4. Five steps, in a safe order. In each step, the trees to remove glow, a pliers animation shows the move, and one line of how-to sits on the part next to them:
   - Step 1: outer trees at the free edge. "Grip the trunk low with pliers and twist. Don't pull straight up."
   - Steps 2 and 3: the next trees toward the pillar.
   - Step 4: the branches under the middle. "Snip stubborn tips with flush cutters, close to the print."
   - **Step 5 of 5 · careful:** the dense group of 4 at the pillar junction. "Go slowly here. Support the print with your other hand."
5. **Done**, **Back** and **Replay** sit on a step card that follows the print and turns to face you.
6. **All supports off:** a glowing sanding map of every contact mark, with the cleanup: a deburring tool or 220-grit sandpaper, and a heat gun for white stress marks.
7. **View** cycles between the supports, the contact points only, and the bare print.

## How I built it

![How it was built](https://raw.githubusercontent.com/CarolDsillva/the-last-print/main/devpost/gallery/explainer-5-how-it-was-built.png)

**1. Design brief first (`plan-lens`).** The `plan-lens` interview turned my idea into `devpost/design-brief.md`. Every done criterion in it is something I can check in the preview. I revised the brief as the design changed, so the builders always worked from the current plan.

**2. Built by CLAD.** Snap's CLAD agents built the Lens from the brief. The pipeline had separate steps: plan, project setup, meshes, UI, scripts, scene bootstrap and audit. Each step wrote its result to `.clad/steps/`. The Lens uses InteractionKit 4.0 and UIKit 4.0. My STLs were converted to GLB by a small Node script (`tools/stlToGlb.mjs`): millimetres to centimetres, pivot centred, standing in use position.

**3. Everything through the Lens Studio MCP.** Never raw HTTP.

| Job | MCP tools |
|---|---|
| Scene edits | VirtualScene, scene-graphql |
| Compiling | RecompileTypeScriptTool |
| Startup logs | RunAndCollectLogsTool |
| Visual checks | CapturePanelScreenshotTool, QueryRuntimeSceneTool |
| Driving the preview | PreviewInteractTool, MovePreviewCamera |
| Tests | run_leaf_scenario |

**4. A pure-TypeScript core with Node tests.** The decisions live in `Assets/Scripts/core/`: the fit maths, the step order and the guide state. This code has no Lens Studio APIs, so Node can test it: `npm test` runs **59 tests, 59 pass**. The Lens Studio scripts only show what the core decides.

### The fit maths

The measured gap is the distance between the two pinched points a and b, in mm (the Lens works in cm), rounded to 0.1 mm:

$$\text{gap} = 10\,\lVert b - a \rVert$$

The print's width along that same line comes from its bounding box (w, h, d in mm), its rotation q and its scale s. Let `u` be the unit direction of the line, and `x', y', z'` the print's local axes rotated by q:

$$\text{print} = s\left( w\,\lvert x' \cdot u \rvert + h\,\lvert y' \cdot u \rvert + d\,\lvert z' \cdot u \rvert \right)$$

$$\text{spare} = \text{gap} - \text{print}$$

Turning the print changes which faces lie along the line. That is why turning or tilting it changes the answer.

| Spare | Colour | Text |
|---|---|---|
| ≥ 0.5 mm | green | "Print is P mm here · fits, S mm spare" |
| 0 to 0.5 mm | amber | "Tight: S mm spare" |
| < 0 | red | "X mm too wide · scale to N%" |

The scale suggestion is

$$N = \left\lfloor \frac{100\, s \cdot \text{gap}}{\text{print}} \right\rfloor$$

A gap under 2 mm or over 1000 mm gives "Measure again". The core can also suggest "turn it 90°" when a quarter turn would fit, but that option is off for the wall shelf, which only hangs one way.

**Worked example.** The shelf is 174.25 mm wide, which rounds to 174.3. Niche A is 170.0 mm: 170.0 − 174.3 = −4.3, so "4.3 mm too wide". 17000 / 174.3 = 97.5, rounded down to 97, so "scale to 97%". Niche B is 185.0 mm: 185.0 − 174.3 = 10.7 mm spare, so it fits.

### How the support order is decided

Each tree in the support data has a step number. The order follows one rule: **take off what's easy and far from the fragile feature first, and save the supports touching it until nothing else is pulling on it.**

That gives five steps:
- Steps 1 to 3 work from the free edge of the arm toward the pillar.
- Step 4 clears the branches under the middle.
- Step 5 is the dense group whose tips touch the underside at the corner and the pillar's inner face.

The core sorts the steps by number. Only the last step is marked careful, so the warning appears exactly once, on the step that can break the part.

### Design choices from the hardware

- **The view is about 32° wide by 37° tall.** That's a narrow window. Every panel stays small and sits close to the thing it's about: the step card follows the print, the verdict sits on the measuring line. Anything placed off to the side is simply not drawn. I learned this the hard way when the first "4" of "4.3 mm too wide" got clipped in a preview recording because the camera was aimed at the wall's centre instead of the niche.
- **The display is additive: black is transparent.** A dark panel doesn't darken anything, it just disappears. So the Lens has no dark panels. Everything is light: glowing cyan, magenta tips, white text, and red, amber or green for the verdict.
- **Panels stay in view.** The step card and the print's controls follow the print's position and turn to face you. Your hands never have to hunt for a button behind the part.
- **Big targets.** The preview's simulated pinch only lands reliably on large, separate targets, and real fingers are no more precise. The rotation ring and zoom handle replace two-hand gestures, which a mouse can't do.

### What's real, what's simulated

1. **The numbers are real.** The shelf's size comes from my STL. The fit verdict is the formula above, with 59 unit tests behind it. LEAF read the same text from the running Lens.
2. **The recognition is simulated in the preview.** The print isn't seen by a camera there: the scan is a stand-in, labelled "Simulated in preview" in the Lens. In the video, the Lens text and panels drawn over my real footage (step cards, how-to lines, the measuring line, "Fits") are concept composites of what SPECS would show. The words are the Lens's own, but they were added in editing, not captured on glasses.
3. **The wall and the support layout are authored.** The two niches are a virtual wall with set widths (170 mm and 185 mm). The 11 trees are a data list I matched to my printed part, not read from a slicer. The hands in the video are mine, on my real print.

## Challenges I ran into

- **My first build was too hard to use.** It had four stages, a stage strip, a first-layer check and fit-test tags. In the preview it was hard to tell where I was or what to do next. I cut it down to two jobs, before printing and after printing, with one home screen and one next step at a time.
- **Simulated pinch.** A thin desk-edge target (2 × 0.4 cm in section) never registered, while buttons and a 5 × 3 × 2.5 cm grab target did. I redesigned the controls around a few large targets.
- **Drag tests that depended on speed.** The simulated hand moves a fixed amount per frame, so a drag test passed or failed depending on how fast the editor was running. The tests now repeat a drag until it registers, so they check the behaviour, not the frame rate.

## Accomplishments that I'm proud of

- **It works end to end in the preview, and it's tested.** All 10 done criteria from my design brief have a LEAF scenario that drives the real Lens, and all 10 pass. The fit maths and the support order are covered by 59 Node unit tests, 59 passing.
- **The numbers are real.** My own shelf model, from my own STL, at 17.43 × 5.95 × 6.38 cm. The verdicts ("4.3 mm too wide · scale to 97%", "fits, 10.7 mm spare") are computed, not scripted, and change when you turn the print.
- **The guide is built from a part I actually printed.** The 11 tree supports match my printed support test, and the order puts the one careful step exactly where my print breaks.
- **I cut it down.** My first build had four stages and a stage strip. The final Lens does two jobs, with one next step at a time.
- **It's honest.** The simulated scan says "Simulated in preview" in the Lens, and the video says which overlays were added in editing.

### Done criteria and LEAF results

Each done criterion has a LEAF scenario that drives the real Lens in the Lens Studio preview. I ran all 10 one after another on 7 Dec 2026, and **all 10 passed**. (LEAF scenarios share the preview, so they have to run one at a time.)

| Done criterion | LEAF scenario | Measured result |
|---|---|---|
| Home shows both jobs | `v4-dc1-home` | Title "The Last Print", subtitle "Your 3D printing assistant.", cards "Preview & Fit" and "Support Removal Guide" with their subtitles |
| The model appears at true size | `v4-dc2-fit-true-size` | 17.43 × 5.95 × 6.38 cm, badge "True size · 100%", upright, yaw within 25–30.5° |
| Free rotation, tilt and zoom, with an honest badge | `v4-dc3-rotate-zoom` | Free ring angle (not 90° steps), tilt, zoom 1.2–3.01× shows "Zoomed N% · not true size", True size returns to 1.0 |
| The fit verdict is correct | `v4-dc4-true-size-fit` | A: "170.0 mm", "4.3 mm too wide · scale to 97%". B: "185.0 mm", "Print is 174.3 mm here · fits, 10.7 mm spare". Print it appears only on green |
| Home works from both modes | `v4-dc6-home-both` | Home returns to the home screen from both modes |
| Pull the print to the centre | `dc1-pull-to-centre` | Scale 0.35 → 1.0, scan note "Simulated in preview", then "Print recognised" |
| The tree supports are right | `dc2-tree-supports` | 11 trees, magenta tips, a junction group of 4 |
| The View switch works | `dc3-layer-switch` | Supports → Contact points → Print |
| The guide walks every step | `dc4-removal-guide` | 5 steps with exact titles and how-tos, finish text, sanding map, Back and restart |
| Move, rotate and zoom | `dc5-move-rotate-zoom-fit` | Move, zoom to 3× and back |

## What I learned

- In AR, the hard decision is where information lives, not the code. Putting the step on the trees it's about, instead of on a floating panel, made the biggest difference.
- A narrow view rewards small panels close to the object. If it's off to the side, it doesn't exist.
- On an additive display, design with light. Dark panels vanish.
- Being honest helps the design. A verdict that only appears at true size, and a scan that says it's simulated, are both easier to trust.
- Keeping the decisions in pure TypeScript let me test the maths in milliseconds and keep the Lens scripts thin.

## What's next for The Last Print

- Recognise the printed part with the SPECS camera and anchor the guide to it.
- Import the real support layout from the slicer (Bambu Studio, Cura, PrusaSlicer).
- Measure real wall spots with world-mesh depth instead of a virtual wall.
- Load any STL from your own library.

## Code and credits

- Code, Lens Studio project, tests and design brief: https://github.com/CarolDsillva/the-last-print

- Perfume shelf: "Shelf for organization" by **Nikiprint** on MakerWorld (https://makerworld.com/en/models/1566405).
- Support test part: "The Last Support Test You Will Need" by **michael_roilides** on MakerWorld (https://makerworld.com/en/models/3709563, CC BY-NC).
