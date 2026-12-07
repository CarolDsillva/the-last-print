# The Last Print: check it fits before you print, take the supports off without breaking it

**A 3D printing assistant for SPECS glasses.** After printing, take the supports off step by step without breaking the part. Before printing, see it at real size where it will live and check that it fits.

**Who it's for:** hobbyists and makers with a home 3D printer: anyone who has snapped a finished part while removing supports, or printed something that didn't fit where it was meant to go.

Built for [Learn AR with SPECS](https://learn-specs.devpost.com/) (Round 2). Designed with the `plan-lens` interview, which wrote [`devpost/design-brief.md`](devpost/design-brief.md), and built by Snap's CLAD agents in Lens Studio.

**Demo video (2:48):** https://youtu.be/hY-bji8ANfI

The full Devpost write-up is in [`devpost/submission.md`](devpost/submission.md). Gallery stills, diagrams and captions are in [`devpost/gallery/`](devpost/gallery/).

![The whole flow](devpost/gallery/the-last-print-flow.gif)

| Home | Niche A: too wide | Niche B: fits |
|---|---|---|
| ![Home](devpost/gallery/01-home.png) | ![Niche A](devpost/gallery/05-niche-a-too-wide.png) | ![Niche B](devpost/gallery/06-niche-b-fits.png) |

| Simulated scan | Step 1 of 5 | Step 5 of 5 · careful |
|---|---|---|
| ![Scan](devpost/gallery/07-scan-simulated.png) | ![Step 1](devpost/gallery/09-step-1-pliers.png) | ![Step 5](devpost/gallery/11-step-5-careful.png) |

## The two modes

**Preview & Fit**
- My perfume-shelf model appears at true size (17.43 × 5.95 × 6.38 cm), standing upright in its real use position.
- Move it, turn it freely and zoom in. A badge shows whether it's at true size, and **True size** eases it back.
- Pinch the two sides of a spot to measure it. The verdict, red "too wide" or green "fits", appears only at true size, measuring the shelf in its use orientation. A true-size ghost shows inside the spot: green clearance bars, or red overhanging ends.
- After a green fit, **Print it → Support guide** takes you to the guide.

**Support Removal Guide**
- My printed overhang test appears with its PLA tree supports.
- A short scan, labelled "Simulated in preview", recognises the print and locks the supports on.
- Five steps in a safe order. For each step, the trees to remove glow and a pliers animation shows how: grip low, twist, lift. The how-to label sits next to those trees, with a slim Step N of 5 strip below.
- The careful step comes last. **View** switches between Print, Supports and Contact points. It finishes with cleanup tips beside a glowing sanding map of the contact marks.

## How the fit check works

The gap is the distance between the two pinched points, in mm. The print's width along that same line comes from its size (w, h, d), its rotation and its scale s:

```
print = s · ( w·|x'·u| + h·|y'·u| + d·|z'·u| )     u = direction a→b, x' y' z' = the print's rotated axes
spare = gap − print
```

Green if the spare is 0.5 mm or more, amber "Tight" from 0 to 0.5 mm, red "too wide" below 0 with "scale to N%" (N = floor(s · gap · 100 / print)). For the shelf (174.3 mm along the wall): niche A, 170.0 mm, is **4.3 mm too wide · scale to 97%**; niche B, 185.0 mm, **fits with 10.7 mm spare**. See [`diagram-fit-measurement.png`](devpost/gallery/diagram-fit-measurement.png).

The support order works from the arm's free edge toward the fragile corner where it meets the pillar. The dense group touching that corner comes off last, as the one careful step. See [`diagram-support-order.png`](devpost/gallery/diagram-support-order.png).

## Run it

1. Open `lens_studio_project_thelastprint.esproj` in **Lens Studio 5.25 or later**.
2. In the Preview panel, choose **SPECS 27 stereo** and **Interactive**.
3. Clicking acts as a pinch. Use WASD to walk, Q and E to go down and up, and right-drag to look around.

### Controls in the preview (the mouse is one hand)

| Action | How |
|---|---|
| Open a mode | Click its card on the home screen |
| Move the model | Click and hold on it, then drag |
| Rotate freely | Drag the flat cyan ring at the shelf's base: sideways turns it, up and down tilts it |
| Zoom | Drag the round **Zoom** knob at the ring's lower right: up and right grows it, down and left shrinks it |
| Back to real scale | **True size** |
| Measure a spot | Click the two inner edges of a niche, left then right; **Clear** removes the measurements |
| Go to the guide after a green fit | **Print it → Support guide** |
| Guide | Drag the small print to the glowing ring. After the scan, use **Done**, **Replay** and **Back** on the strip, **View** to cycle the layers, and **1:1 / 3×** to switch zoom. At the finish, **Done** starts the guide over |
| Return | **Home** |

In the preview, wait about 1 s between pinches; faster presses are ignored on purpose, because the simulated hand brushes neighbouring buttons as it pulls back.

On SPECS you can also scale the model by pinching with both hands and pulling them apart (InteractionKit `InteractableManipulation`).

## How it was built

- **Designed** with the `plan-lens` interview, which wrote the brief in `devpost/design-brief.md`. The brief was refined over several rounds, ending in the two modes.
- **Built by Snap's CLAD agents** in Lens Studio 5.25 with InteractionKit 4.0 and UIKit 4.0. Each build step wrote its result to `.clad/steps/`.
- **Driven through the Lens Studio MCP only**, never raw HTTP:
  - VirtualScene and scene-graphql built the scene;
  - RecompileTypeScriptTool compiled it;
  - RunAndCollectLogsTool checked startup;
  - preview screenshots and runtime queries checked each step;
  - the LEAF tests were run through the MCP as well.

## Tests

- **Core logic:** `npm test`. These are 59 Node tests in `tests/core/` covering the fit verdict, the true-size session, the guide step order and the tree supports.
- **LEAF:** 10 scenarios in `Assets/Tests/Leaf/`, one per done criterion; all 10 pass. They drive the real Lens in the preview: pinching the cards, dragging the ring and zoom handle, measuring the niches, and walking the guide to the finish. To run them, open the LEAF panel in Lens Studio with a preview set to SPECS 27 and running, then run every scenario.

## Project layout

| Path | What |
|---|---|
| `Assets/Scripts/` | Lens scripts: home, Preview & Fit, guide and UI |
| `Assets/Scripts/core/` | Pure TypeScript logic, shared by the Lens and the tests |
| `Assets/Prints/` | The models, converted from STL |
| `exports/` | The source STLs |
| `tools/stlToGlb.mjs` | STL to GLB converter: mm to cm, centred pivot, upright |
| `devpost/` | The design brief, video script, Devpost submission and gallery |
| `tools/diagrams.py` | Draws the two gallery diagrams from the core's numbers |
| `docs/` | The design document |

## What's simulated / What's next

**Simulated in the preview, and labelled "Simulated in preview" on screen:**
- **Recognising the real print and its supports with the camera.** SPECS would see the printed part. The preview plays a short labelled scan and uses a 3D stand-in.
- **The real wall spot.** It's a virtual wall with two niches, 170 mm and 185 mm.
- **The support layout.** It's authored data in `Assets/Scripts/core/`, not read from a slicer.
- **The two-hand feel** is untested without real glasses ("feel unproven"). The preview demo uses the one-hand ring and handle.

**What's next:**
- Recognise the part with the SPECS camera and anchor the guide to the real print.
- Import support layouts from slicers (Bambu Studio, Cura, PrusaSlicer).
- Measure real spots using world-mesh depth.
- Load any model from your own STL library.

## Credits

- **Perfume shelf** (Preview & Fit): "Shelf for organization" by **Nikiprint** on MakerWorld, https://makerworld.com/en/models/1566405. Standard Digital File License: the model files are not redistributed for reuse; they are shown here for a non-commercial demo with credit.
- **Support Test part** (Support Removal Guide): "The Last Support Test You Will Need" by **michael_roilides** on MakerWorld, https://makerworld.com/en/models/3709563, licensed under Creative Commons Attribution-NonCommercial (CC BY-NC). Used non-commercially, with credit.
