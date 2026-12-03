---
status: approved
---

# Design brief: The Last Print

<!-- Filled in by plan-lens from the learner's design doc (docs/2026-12-03-thelastprint-design.md). Values the learner did not choose are marked (default). -->

## The one spatial moment
Standing at the desk with a freshly printed cable clip, flush cutters in hand, the user sees the twin laid over the print: supports in orange, the thin hook in red, and numbered markers showing what to cut next. They say "next" (or pinch the marker), the cut support fades, and the next marker pulses. Around that moment sits a full loop: Preview → First layer → Supports → Fit test, and the Fit test result produces a v2 twin back in Preview.

## Why it belongs on glasses
- Uses: draws in the world (the twin sits on the desk and the print at 1:1 scale) and leaves your body free (hands hold the print and the cutters; eyes stay on the part).
- Why it's better than the phone or laptop version: support removal and fit checks happen with both hands busy and eyes on a 5 cm part. A laptop makes you look away and put the cutters down at every step.

## Product or overlay
- Type: overlay. The guidance responds to a real print, a real bed and a real desk edge.
- What the real version would sense: the printed part, the build plate and the first-layer defect, plus support positions on the real print.
- Stand-in for the preview: all of it is authored data for one demo print (a desk-edge cable clip, versions v0 18.0 mm, v1 20.0 mm, v2 20.3 mm hook opening). The "real print", "build plate" and "desk" are 3D proxies placed in the room. The fit-test result is a tag the user picks. The Lens shows a small "Simulated detection" note on the stage strip in every stage. Only the desk-edge gap is measured live, by pinching two points.

## Where things live
- Where the user is looking during the main task: down and forward at the desk, about 60 cm away, roughly 30° below eye level. (default)
- Desk proxy: 120 × 60 cm top, 75 cm high, near edge 45 cm in front of the user, with a 2.0 cm thick front edge to measure. (default)
- Twin: translucent white (35 % opacity), 1:1 scale (about 5 × 3 cm), placed on the desk about 60 cm in front of the user, grab-able. (default placement)
- Measure points: two small spheres (1.5 cm) that drop where the user pinches on the desk edge, joined by a thin line with the gap in mm. (default)
- Fit verdict label: 3 cm above the twin, facing the user, text height about 1.2 cm, e.g. "Opening 18.0 mm · edge 20.0 mm · 2.0 mm too tight". The hook faces turn red (too tight) or green (fits). (default sizes)
- Build-plate proxy (First layer): 22 × 22 cm plate on the desk, 25 cm to the left of the twin, with the clip's first-layer outline drawn on it. The flagged corner glows red, and a fix card (about 10 × 5 cm) is anchored at that corner: "Corner lifting → Raise bed temp +5 °C, then continue", with *Continue* / *Stop print* buttons. (default)
- Printed-clip proxy (Supports): a solid clip with support geometry, on the desk where the twin was. The twin overlays it. Each support is orange; the hook is red. (default)
- Support markers: numbered discs 3 cm across, fanned out 5–6 cm from their support on thin leader lines so they don't overlap on a 5 cm part. The current marker pulses and shows its reason underneath (e.g. "under the hook: cut last, fragile"). (default)
- Fit-test tags: three 4 cm buttons (*too tight* / *too loose* / *misaligned*) in a small arc beside the hook opening. The chosen tag stays pinned to the hook, with the suggestion next to it, e.g. "Hook opening +0.3 mm (learned for this printer)". (default)
- Stage strip: a small strip 8 cm below the twin (Preview · First layer · Supports · Fit), with the current stage lit. It follows the twin, never the head. The stage's main action button (*Adjust to fit*, *Print it*, *Continue*, *Done*, *Make v2*, *Reset loop*) sits on the strip. (default)

## Hands and input
- Move the twin: grab (pinch and drag).
- Measure the gap: pinch two points on the desk edge.
- Stage actions: pinch the buttons on the stage strip and the fix card.
- Advance supports: pinch the pulsing marker. Go back: pinch a *Back* button on the strip.
- Fit test: pinch the hook opening, then pinch one of the three tags.
- Targets are big and highlight when aimed at.
- Voice and the buttons that do the same jobs: "next" = pinch marker; "back" = *Back*; "too tight" / "too loose" / "misaligned" = the three tag buttons. Pinch alone must complete every stage.

## When things show
- Fit verdict: shows after the second measure point, hides when leaving Preview.
- Measure points and line: show while measuring, then stay until the next measure or leaving Preview.
- Build plate and fix card: only in First layer.
- Support markers: only in Supports. Only the current marker pulses and shows its reason; the others are small and dim. A removed support fades out in under 300 ms. After the sixth: "6 supports removed · hook untouched" on the twin.
- Tag buttons: show after pinching the hook opening in Fit test, hide once a tag is chosen. The pinned tag and suggestion stay until *Make v2*.
- Stage strip: always with the twin.
- If something needs attention out of view: nothing is out of view by design. Everything sits on the desk within about 40 cm of the twin. (default)

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinch-grab moves the twin. Pinching two points on the desk edge with v0 shows "Opening 18.0 mm · edge 20.0 mm · 2.0 mm too tight" on the twin, with the hook faces red. *Adjust to fit* switches to v1 and shows a green "fits".
2. *Print it* opens First layer: the bed shows the first-layer outline with a red corner and the fix card anchored there; *Continue* goes to Supports.
3. In Supports, supports are orange and the hook is red. Marker 1 pulses with its reason. Pinching the marker (or saying "next") fades that support and pulses the next. After 6 steps, "6 supports removed · hook untouched" appears. *Back* restores the last support.
4. In Fit test, pinching the hook opening offers the three tags. *too tight* pins the tag and shows "Hook opening +0.3 mm (learned for this printer)". *Make v2* returns to Preview with the v2 twin, and the verdict uses the learned +0.3 mm offset.
5. *Reset loop* returns to v0 in Preview with no learned offset.

## Out of scope
- Recognizing a real print, bed or defect from the camera.
- Slicer integration, G-code, printer control.
- Loading other models. Only the clip, in v0, v1 and v2.
- A real support-ordering algorithm. The order is authored, and the reasons are shown.
- Fit against a mating part. Fit is only against a measured gap.

## Risks and open questions
- Simulated detection: the whole overlay runs on authored data. The video and write-up must say so plainly.
- Voice may not work in the preview. Every voice command has a pinch path, and the video can use pinch.
- Persistence: the learned offset is saved to persistent storage, but surviving a close-and-reopen can't be shown in the preview. Within one run it's a done criterion; across sessions it's a risk.
- At 1:1, the clip is about 5 cm wide. Fanned-out markers keep targets pinchable, but reading the hook colours from 60 cm is "feel unproven".
- Pinch-to-measure precision with a mouse: a gap under 2 mm or over 200 mm shows "Measure again" instead of a verdict.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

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
