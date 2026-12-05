---
status: draft
---

# Design brief: The Last Print

<!-- Filled in by plan-lens from the learner's refocus (2026-12-04, v3). Values the learner did not choose are marked (default). Replaces the shelf/bracket version (kept at commit 7374181) and the four-stage version (commit a90cc1f). -->

## Two modes (v4, Dec 5)
The Lens now opens on a **home screen**: "The Last Print" in clean light type, "Your 3D printing assistant." under it, and two large glass cards side by side, each with its model floating and slowly turning above it. Cards glow softly on hover and press; everything fades and eases in over about 300 ms. Each mode has a small **Home** button that returns here (a mode keeps its state while you are away).

1. **Preview & Fit**: "See it at real size and check it fits." The learner's own model, a perfume shelf (`exports/perfume_shelf.stl`, converted by `tools/stlToGlb.mjs` to `Assets/Prints/perfume-shelf.glb`), appears as the same glowing translucent hologram at true size, **upright in its real use position**: floor plate down so bottles would stand on it, back panel toward the wall stand-in, the 174 mm length along the wall. True size is 17.4 × 5.95 × 6.4 cm (W × H × D). It rests on a desk stand-in in front of a wall stand-in with two niches: **Niche A, 170 mm** (red: "4.3 mm too wide · scale to 97%") and **Niche B, 185 mm** (green: "fits, 10.7 mm spare").
   - Hands (IK InteractableManipulation): grab to move, free one-hand rotation, two-hand pinch-apart scaling, all smoothed.
   - One-hand controls that also work with the mouse in the preview: a **rotation ring** around the model (drag sideways to turn about up, up/down to tilt) and a **zoom handle** (drag up-right to grow, down-left to shrink). No Turn 90° button in this mode.
   - A clearly labelled **True size** button eases back to 100 %, keeps position and rotation, and settles the model onto the desk. A badge says "True size · 100%" (green) or "Zoomed 240% · not true size" (amber).
   - The pinch-measure verdict appears only at true size; when zoomed the assistant says "Tap True size to check the fit."
2. **Support Removal Guide**: "Step by step, without breaking your print." Unchanged from v3 (below): the Support Test part, its 11 tree supports, 5 steps, the pliers animation and the 3x guide zoom.

In both modes the real version would recognise the print with the glasses' camera; the preview uses stand-ins and says so.

## The one spatial moment
The user has just printed a curved tube on their FDM printer in PLA, covered in tree supports. A small glowing hologram of the print floats at the side of their workspace. They grab it and pull it to the centre; it snaps there and grows to true size, supports and all. Then, like a training scenario, it walks them through taking the supports off: the trees for this step glow and pulse, a pliers animation shows exactly how to grip, twist and lift, and a thin glass card says "Step 2 of 6" with one how-to line, while their hands do it on the real print. After the last, careful step under the low end: "All supports off."

## Why it belongs on glasses
- Uses: draws in the world (the print and its supports at true size, next to the real part) and leaves your body free (both hands hold the print and the pliers while the step stays in view).
- Why it's better than the phone or laptop version: support removal needs both hands and eyes on a 10 cm part; a screen makes you put the pliers down and look away at every step, and can't show which tree on *your* part is next at real size.

## Product or overlay
- Type: overlay. It guides work on a real printed part (guide) and places the model at true size where it will live (Preview & Fit).
- What the real version would sense: the real printed tube and where its supports are, recognised by the glasses' camera.
- Stand-in for the preview: the print is a 3D stand-in with procedurally built tree supports from a data list (first guess, later updated from the learner's slicer screenshot). The fit check measures a virtual wall spot stand-in. The Lens and the demo video say plainly that the real version would recognise the print with the camera.

## The print
- **Update (learner, Dec 4 late): the print is the learner's own STL, `obj_1_Support Test.stl` (copied to `exports/support_test.stl`): an overhang test, 29 × 20 × 20 mm, a 9 mm pillar with a 20 mm arm cantilevered sideways whose 20 × 20 mm underside (14.9 mm above the plate) carries the tree supports. It replaces the curved tube below. The guide has 5 steps (default): outer free-edge trees first, then toward the pillar, then the middle of the underside, and last the dense, careful group at the pillar junction.**
- One object only: a curved tube / arch. A thick tube that starts low on one side and curves up and over to the other end, about 9 cm long (default), tube diameter about 1.4 cm (default).
- Printed on FDM in PLA with tree (organic) supports. STL exported to `exports/` for printing.

## The supports
- PLA tree / organic supports in the style and colours of `docs/reference-supports.png` (a resin example; adapt it to PLA trees). The reference files are not in the repo yet; until they arrive, follow the description here.
- Each tree starts from a small round footprint on the build plate (no resin pads or raft). Light grey trunks rise and split into thinner branches; each branch ends in a small magenta contact tip under the print.
- A denser group of short branches under the low end of the tube.
- Built procedurally from a data list: footprint position, branch path, tip positions, step number. Updatable later.

## Where things live
- Where the user is looking: forward and slightly down, at the print about 55–65 cm away, a little below eye level, as if it sat on their bench. (default)
- Start position: the print floats small (about 35% size) at the side of the workspace, about 25 cm to the right of centre. (default)
- Centre snap zone: a soft glowing ring at the centre of the workspace, about 60 cm ahead. Pulling the print into it snaps it there and grows it to true size over about 0.6 s. (default)
- Layer switch: three small glass buttons (Print · Supports · Contact points) in a column beside the print on the left, attached to the print. (default)
- Step card: one thin glass card beside the print on the right, attached to the print: "Step N of 6", a progress bar, one how-to line, and Done · Replay · Back buttons. (default)
- Assistant line: one short line of light text above the print, always following it. (default)
- Fit check: a wall-spot stand-in panel with a gap, to the side; pinch its two marked edges to measure. (default; carried over from the previous version)
- Everything is attached to the print, never to the head. At most one card plus the layer switch is shown at once.

## Hands and input
- Start: grab the small print and pull it to the centre.
- Move: grab and drag.
- Rotate and zoom: two hands, as asked. Zoom is only for a closer look and eases back to true size when released. Because two-hand gestures can't be shown with a mouse in the preview, small one-hand fallbacks sit beside the print: Turn (90°) and a Zoom toggle (2×, then back to true size). (default)
- Fit check: pinch the two edges of the wall-spot gap; verdict green fits / amber tight / red too big, using the print's rotation and true size.
- Layers: pinch Print, Supports or Contact points.
- Removal guide: pinch Done (next step), Replay (repeat the animation), Back (restore the previous step).
- Targets are big and glow when aimed at. Voice: none.

## When things show
- Before the pull: only the small print and a hint: "Grab the print and pull it to the centre."
- After the snap: the assistant greets with the next step, and the layer switch and step card fade in.
- Before step 1: "Let the print cool fully first: PLA supports come off cleaner cold."
- Each step: that step's trees glow and pulse, others dim; a ~1.5 s animation plays (a pliers icon grips the trunk near the plate, twists a quarter turn and lifts the tree away, the tree fades out, small marks glow briefly where its tips touched); then the Lens waits for Done.
- Safe order (6 steps, default count):
  1. Outer trees on the high end (easy to reach; frees up access).
  2–4. The remaining trees, working from the high end toward the low end.
  5. Branches under the underside of the curve.
  6. The dense group under the low end. It touches a visible surface, so it is marked "careful".
- How-to lines: normal steps "Grip the trunk low with pliers and twist. Don't pull straight up." or "Snip stubborn tips with flush cutters, close to the print."; careful step "Go slowly here. Support the print with your other hand."
- Finish: "All supports off. Clean the marks with a deburring tool or 220-grit sandpaper. A quick pass with a heat gun removes white stress marks."
- Contact points layer: only glowing dots where branch tips touch the print.
- Motion eases in and out (about 300 ms); nothing pops; layers fade. A soft glow pulse marks what to act on next. Small sound cues on Done and at the finish.

## Look and feel
- Holographic, clean, futuristic. The print glows, is slightly translucent and has a thin light outline.
- Thin glass cards, light text, cyan and white accents. The display is additive: light, glowing colours, never dark panels.
- Flow and look follow the learner's references: `docs/ref-1.mp4` (a hand-controlled 3D map: zoom, rotate, switch layers by hand) and `docs/ref-2.mp4` (pull a device to the centre of the workspace to start a step-by-step training scenario).

## Done criteria
Each one can be checked in Lens Studio's preview, with a screenshot.
1. The print starts small at the side; pulling it to the centre grows it to true size.
2. Supports look like PLA tree supports in the reference colours: footprints, grey trunks and branches, magenta tips, and a denser group under the low end.
3. The layer switch shows Print / Supports / Contact points.
4. Every removal step plays its animation; Done, Replay and Back work; the finish message shows after the last step.
5. Move, rotate, zoom and the fit check work on the print.

### v4 done criteria
1. The home screen is polished, with two cards and turning models.
2. Preview & Fit shows the shelf upright at true size.
3. Free rotation (ring) and smooth zoom (handle) work.
4. True size animates back to 100 %, the badge updates, and the fit check works again.
5. The guide is unchanged and works end to end (v3 criteria 1–5, entered from the home screen).
6. Home works from both modes.

## Out of scope
- Recognising the real print or its supports from the camera (stand-in only).
- Slicing, G-code, printer control, loading your own models.
- A real support-ordering algorithm: the order is authored.
- Everything from earlier versions: shelf, vase, phone stand, wall bracket, stage strip, first layer, fit-test tags, v2 versions, voice.

## Risks and open questions
- Simulated detection: the print and supports are stand-ins. The video and write-up must say the real version would recognise the print with the camera.
- The reference files (`docs/reference-supports.png`, `docs/ref-1.mp4`, `docs/ref-2.mp4`) are not in the repo yet; the look follows the written description until they arrive.
- Support layout is a first guess until the learner's slicer screenshot arrives; it is data in `Assets/Scripts/core/`.
- Two-hand rotate and zoom can't be tried with a mouse in the preview; the Turn and Zoom buttons carry the demo. Two-hand feel is "feel unproven".
- Pinch targets: in the preview, the simulated hand only reliably hits large, non-overlapping targets aimed at directly. Keep targets big and separate.
- Amber (tight) fit was only proven by unit tests last time; the simulated slider is too coarse to hit the band.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.
- The project is on the 4.0 package line: InteractionKit 4.0 and UIKit 4.0 are SIK and UI Kit under their new names (`import {IK} from "InteractionKit.lspkg/IK"`). Don't install the legacy SpectaclesInteractionKit / SpectaclesUIKit packages.
- Adapt `SupportSequence` and the fit verdict in `Assets/Scripts/core/`, with tests for the step order and step logic; keep `npm test` passing. Commit after each working step with no Claude author or co-author lines.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
