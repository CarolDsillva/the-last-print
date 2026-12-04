---
status: draft
---

# Design brief: The Last Print

<!-- Filled in by plan-lens from the learner's redesign (2026-12-04). Values the learner did not choose are marked (default). Replaces the four-stage "closed loop" brief; that build is kept at commit a90cc1f. -->

## The one spatial moment
Two moments, one print. **Before printing:** the user pinches the wall bracket off a small shelf of prints, it pops out at true size in front of them, they hold it up against the spot where it will live, pinch two points across that spot, and the Lens answers right next to the line: "Print is 58.5 mm here · fits, 3.5 mm spare." **After printing:** with the real part and flush cutters in hand, the same bracket shows its supports in orange and the thin hook in red, and one numbered marker at a time says which support to cut next and how, until "All supports off · hook intact. Sand the marks at the base."

## Why it belongs on glasses
- Uses: draws in the world (the print at 1:1 where it will live; supports marked on the part) and leaves your body free (both hands on the part and the cutters while the next step stays in view).
- Why it's better than the phone or laptop version: a fit check needs the print at real size in the real spot, which a screen can't show, and support removal needs both hands busy and eyes on a 7 cm part; a laptop makes you put the cutters down and look away at every step.

## Product or overlay
- Type: overlay. It responds to a real spot (the place the print will live) and a real printed part.
- What the real version would sense: the real printed bracket and the position of its supports, recognised by the glasses' camera, and the real surfaces you measure.
- Stand-in for the preview: the "printed part" is a 3D stand-in (the bracket with support geometry) placed where the floating print was; support positions are authored data (a first guess, later replaced from the learner's slicer screenshot). The spot being checked is a virtual wall panel with a shelf gap (default). The Lens and the demo video say plainly that the real version would recognise the print with the camera.

## The prints
- Shelf of three: **Wall bracket** (demo print, 60 × 72 × 28 mm, about 1 h 40 min, a lip that needs supports and one thin hook), **Small vase** (55 × 80 × 55 mm), **Phone stand** (70 × 85 × 75 mm).
- The wall bracket is the print the learner will really print. Its STL is exported to `exports/`.
- Six supports on the demo print, removed in a safe order: sturdy, easy ones first; the two touching the hook last. Each has a one-line how-to (e.g. "Cut at the base with flush cutters, twist away from the hook").

## Where things live
- Where the user is looking during the main task: forward and slightly down, at the print and the spot about 60–80 cm away, a little below eye level. (default)
- Print shelf: a small floating shelf, about 45 cm wide, 70 cm in front and 25 cm to the left, a little below eye level, holding the three prints at reduced size (about 40%) with their names underneath. (default)
- Active print: pops out 65 cm in front of the user at 100% scale, a little below eye level; translucent white; grab-able. (default placement)
- Size label: just under the print, light text, "60 × 72 × 28 mm" (updates with scale). (default)
- Scale control: a slider beside the print with the percentage shown ("100%"), range 50–150%, snaps to 100%. (default)
- Turn button: a "Turn 90°" button beside the print. (default; see Hands)
- Wall spot stand-in: a light, low-opacity wall panel about 50 × 40 cm with a small shelf, 80 cm in front, whose shelf gap is 62.0 mm wide (default). The whole panel is the pinch target, so it is big and easy to hit.
- Measure points and line: 1.5 cm dots where the user pinches the panel, joined by a thin line with its length in mm; the verdict sits right next to the line. Several measurements stay pinned. A "Clear" button sits by the assistant line. (default sizes)
- Support mode: a "Remove supports" button beside the demo print. The printed-part stand-in replaces the floating print in the same place. Supports orange, hook red with a small "careful" note. Numbered markers (about 3 cm discs) fanned out on thin leader lines so they don't overlap on a 7 cm part; only the current one is bright and shows its how-to line. "Back" and "Done" buttons beside the part. (default sizes)
- Assistant line: one short line of light text just above the print, always following it. (default)

## Hands and input
- Bring out a print: pinch it on the shelf.
- Move the print: grab (pinch and drag).
- Rotate: two-hand rotate as asked, plus a "Turn 90°" button that does the same job with one hand. (default; two-hand rotate can't be shown with a mouse in the preview)
- Scale: drag the slider; the percentage updates live.
- Check a spot: pinch two points on the wall panel. Pinch "Clear" to remove all measurements.
- Supports: pinch "Remove supports" to start, pinch the bright marker to mark that step done, "Back" to undo, "Done" to return to the normal view.
- Targets are big and highlight when aimed at.
- Voice: none.

## When things show
- Shelf: always visible until a print is out, then stays small at the side.
- Size label, scale slider, Turn button: with the active print.
- Measurement line and verdict: from the second pinch until "Clear"; several can be pinned at once. The verdict is green (fits, 0.5 mm spare or more), amber ("Tight: 0.3 mm spare", under 0.5 mm) or red ("4.0 mm too wide · turn it 90° or scale to 94%"), and it updates when the print is rotated or scaled.
- "Remove supports" button: only with the demo print, outside support mode.
- Support markers: only in support mode; only the current one is bright with its how-to; done supports fade out. After the last one: "All supports off · hook intact. Sand the marks at the base."
- Assistant line: always, with the obvious next step ("Pinch a print from the shelf", "Pinch two points to check a spot", "Step 3 of 6: cut the support under the lip").
- If something needs attention out of view: nothing is out of view by design; everything sits within about 40 cm of the print.

## Done criteria
Each one can be checked in Lens Studio's preview, with a screenshot.
1. Pinching a shelf item brings it out at 100% with W × H × D shown.
2. The print can be moved (grab), rotated (Turn 90°) and scaled (slider), with the percentage shown.
3. Pinching two points on the wall panel gives a correct green / amber / red verdict, and the verdict changes when the print is rotated or scaled.
4. "Remove supports" walks through every support in order, "Back" restores the last one, and it ends with "All supports off · hook intact. Sand the marks at the base."
5. The assistant line always shows the obvious next step.

## Out of scope
- Recognising a real print, real supports or real surfaces from the camera (stand-ins only).
- Slicing, G-code, printer control, loading your own models (only the three shelf prints).
- A real support-ordering algorithm: the order is authored and the how-to lines are shown.
- The old four-stage loop, stage strip, first layer, fit-test tags, v2 versions and voice.

## Risks and open questions
- Simulated detection: the printed part and its supports are authored stand-ins. The video and write-up must say the real version would recognise the print with the camera.
- Support layout is a first guess until the learner's slicer screenshot arrives; it is data in `Assets/Scripts/core/prints.ts`.
- Two-hand rotate can't be tried with a mouse in the preview; the Turn 90° button carries the demo. Two-hand feel is "feel unproven".
- Pinch targets: in the earlier build the preview's simulated pinch never registered on a thin 2 cm desk-edge target. The measure surface is a large wall panel for that reason; prove early that pinches on it register.
- At 1:1 the bracket is 7 cm tall: reading hook colours and markers from 65 cm is "feel unproven".
- The wall panel's 62.0 mm gap is a default; change it to the real spot's size if known.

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
- Build on the tested core in `Assets/Scripts/core/` (`prints.ts`, `printFit.ts`, `assistant.ts`, `supports.ts`); keep `npm test` passing. Commit after each working step with no Claude author or co-author lines.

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
