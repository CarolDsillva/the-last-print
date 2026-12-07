# The Last Print

**Your 3D printing assistant for SPECS. Take the supports off a fresh print step by step without breaking it, and before you print, see it at real size where it will live.**

## Who it's for

Hobbyists and makers with a home 3D printer. Anyone who has snapped a finished part while cutting its supports off, or waited hours for a print that then didn't fit the spot it was made for.

## The problem

A print can take hours. Then two moments decide whether that time was wasted, and at both of them my hands are busy and my eyes are on a physical object:

1. **After printing:** tree supports have to come off. Pull the wrong one first, or pull it the wrong way, and a delicate feature snaps. The whole print has to be redone.
2. **Before printing:** a model on a laptop screen has no real size. I only find out it doesn't fit the shelf or the niche once it's printed.

A laptop or phone is bad at both. Support removal needs both hands on the part and the pliers, with the next step still in view. A fit check needs the print at true size in the real spot. That's exactly what glasses are for.

## What it does

The Lens opens on a home screen with two tiles: **after you print** and **before you print**.

**Support Removal Guide: the new part**
- My printed overhang test, the part I'm actually printing, appears with its PLA tree supports: round footprints, light grey trunks, and magenta contact tips.
- It walks me through **5 steps in a safe order**: outer trees first, and the dense, *careful* group at the pillar last, so the fragile area is removed when the rest no longer pulls on it.
- For each step, the trees to remove glow and pulse, and a short pliers animation shows how: grip low, twist a quarter turn, lift. Don't pull straight up.
- The how-to line sits **on the part**, next to those trees, while my hands do the work. No panel to look away to.
- A **View** switch shows the print alone, the supports, or just the contact points.
- It finishes with the cleanup: a deburring tool or 220-grit sandpaper, and a heat gun for white stress marks, next to a glowing sanding map of every contact mark.

**Preview & Fit**
- My own perfume-shelf model, converted from my STL, appears as a glowing hologram at **true size** (17.4 × 5.95 × 6.4 cm). It stands upright, the way it will sit on the wall.
- I can grab it, turn it in any direction and zoom in to inspect it.
- A badge always says whether I'm looking at true size. One **True size** tap puts it back.
- I pinch the two sides of a spot to measure it. The Lens checks the print, at its real size in its use orientation, along that line and answers in place, with a true-size ghost of the shelf inside the spot:
  - red, "4.3 mm too wide · scale to 97%", with the overhanging ends glowing red;
  - green, "fits, 10.7 mm spare", with clearance bars, and a link straight to the Support guide.
- The verdict only appears at true size, so a zoomed model can never give a false "fits".

## How it uses glasses

- **Leaves your body free:** both hands stay on the part and the pliers while the step stays in view.
- **Draws in the world:** the guidance sits on the trees it's about, and the print appears at true scale in the spot where it will live.
- **Shares your view:** the real version recognises the print with the glasses' camera. In the preview this is a short scan that is clearly labelled "Simulated in preview".

## How I built it: CLAD, Lens Studio and the Lens Studio MCP

- **Design first, with an AI interview.**
  - The `plan-lens` interview turned my idea into a design brief (`devpost/design-brief.md`) with done criteria I could check in the preview.
  - I refined the brief over several rounds: from four stages, to a shelf of prints, to one part, and then to two clear modes. The brief and the design doc were updated with each round, so the builders always worked from the current plan.
- **Built by Snap's CLAD agents in Lens Studio 5.25.**
  - CLAD's build pipeline split the work into steps (plan, project setup, meshes, sounds, UI, scripts, scene bootstrap, audit). Each step wrote its result to `.clad/steps/`.
  - It used InteractionKit 4.0 and UIKit 4.0: pinch, grab and `InteractableManipulation` for move, rotate and scale.
  - It added one-hand rotation-ring and zoom-handle controls, so everything can be shown with a mouse in the preview.
- **Everything went through the Lens Studio MCP, never raw HTTP.**
  - **Building the scene:** VirtualScene and scene-graphql.
  - **Compiling:** RecompileTypeScriptTool, with compiler errors fixed in the same loop.
  - **Startup checks:** RunAndCollectLogsTool after every change.
  - **Checking what's on screen:** CapturePanelScreenshotTool and runtime scene queries. Every step was checked against a preview screenshot; `.clad/steps/` holds about 50 of them.
  - **Tests:** the LEAF tests were run through the MCP as well.
- **Real models.**
  - My STLs were converted to GLB by a small Node script (`tools/stlToGlb.mjs`): millimetres to centimetres, pivot centred, standing in the use position.
  - The tree supports are built procedurally from a data list.
- **Tested logic.**
  - The fit verdict, the step order and the guide state are pure TypeScript with 59 unit tests (`npm test`).
  - There are 10 automated **LEAF** scenarios, one per done criterion. They drive the real Lens in the preview: they pinch the cards, drag the ring and zoom handle, measure the niches and walk the guide to the finish. All 10 pass.

## Challenges

- **The preview's simulated pinch** only lands on large targets that don't overlap and are aimed at directly. I redesigned the controls around a few big targets, which is also better design for real hands.
- **Two-hand gestures can't be shown with a mouse.** I added a rotation ring and a zoom handle so free rotation and smooth zoom are demoable.
- **Additive display:** black is transparent, so everything uses light, glowing cyan, pink and white, and never dark panels.
- **Tests that depend on speed:** the simulated hand moves a fixed amount each frame, so drag tests passed or failed depending on how fast the editor ran. They now repeat a drag until it registers, so they check the behaviour, not the frame rate.

## What I learned

The hard part of AR is not the code: it's deciding where information lives and when it shows. Putting the step next to the tree it's about, instead of on a floating panel, made the biggest difference.

## What's simulated / What's next

**Simulated in the preview:**
- Recognising the real print and its supports with the camera. It's shown as a labelled scan.
- The wall spot is a virtual wall with two niches.
- The support layout is authored data, not read from a slicer.

**What's next:**
- Recognise the printed part with the SPECS camera and anchor the guide to it.
- Import the real support layout from the slicer (Bambu Studio, Cura, PrusaSlicer).
- Measure real wall spots with world-mesh depth.
- Load any STL from your own library.

## Credits

- Perfume shelf: "Shelf for organization" by **Nikiprint** on MakerWorld (https://makerworld.com/en/models/1566405), shown with credit.
- Support Test part: "The Last Support Test You Will Need" by **michael_roilides** on MakerWorld (https://makerworld.com/en/models/3709563, CC BY-NC), used with credit.
