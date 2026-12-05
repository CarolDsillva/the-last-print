# The Last Print — Design

*Learn AR with SPECS, Round 2 · deadline Dec 8 2026, 3:30 AM IST (Dec 7, 5:00 PM EST)*

> See the print at real size where it will live. Then take its supports off without breaking it.

*Redesigned on Dec 4 2026. The first concept (one twin through four stages: Preview, First layer, Supports, Fit test, with a learned v2) was built and is kept at commit `a90cc1f` on branch `redesign/print-assistant`. The learner replaced it with this simpler two-job assistant. The build brief is `devpost/design-brief.md`.*

> **v3 refocus (Dec 4 2026, late):** the learner narrowed the Lens to ONE print: a curved PLA tube printed on FDM with tree supports. The support-removal guide is the hero, run like a training scenario: pull the print to the centre, each step's trees glow, a pliers animation plays, a glass step card offers Done / Replay / Back, and a layer switch shows Print / Supports / Contact points, all in a holographic look. Move, rotate, zoom and the pinch-to-measure fit check stay as light basics. The shelf, vase, phone stand and wall bracket are dropped; that build is kept at commit `7374181`. The build spec is `devpost/design-brief.md`. The sections below describe the v2 shelf version and are kept for history.

> **v4 (Dec 5 2026): two modes behind a home screen.** The Lens opens on a home screen ("The Last Print · Your 3D printing assistant.") with two glass cards, each with its model turning above it. **Preview & Fit** shows the learner's own perfume shelf at true size, upright in its use position (17.4 × 5.95 × 6.4 cm, 174 mm along the wall), with grab / two-hand scale, a one-hand rotation ring and zoom handle, a True size button with a green/amber size badge, and a pinch-measure fit check against two wall niches (170 mm: too wide, red; 185 mm: fits, green) that only answers at true size. **Support Removal Guide** is the v3 guide, unchanged. Each mode has a Home button. The real version would recognise the print with the glasses' camera; the preview uses stand-ins and says so. Spec: `devpost/design-brief.md` ("Two modes").

## 1. Intent and why

3D printing wastes time and plastic at two moments where your hands are busy and your eyes are on a physical thing:

1. **Before printing:** you print something, and it doesn't fit the spot it was for.
2. **After printing:** you snap a delicate feature while cutting supports off.

Glasses beat a laptop at both. A fit check needs the print at true size in the real spot, and support removal needs both hands on the part and the cutters while the next step stays in view.

The Last Print is a simple 3D-printing assistant for SPECS that does these two jobs and nothing else.

**Who it's for:** hobbyists printing functional parts on FDM printers.

**Win condition:** judges score Design, Technical Implementation, Innovation and Presentation. They reward AR that shares your view, draws content in the world at real size, and leaves your hands free. They penalise "a website floating in front of your face."

## 2. The experience

| Job | What the user sees and does |
|---|---|
| **Pick a print** | A small shelf of three prints floats near the user: a **wall bracket** (the demo print), a **small vase** and a **phone stand**. Pinching one brings it out at true 1:1 size. |
| **Handle it** | Grab to move it, rotate it (two hands, or a *Turn 90°* button in the preview), and scale it with a slider that shows the percentage (100% = true size). It is translucent white, with W × H × D in mm shown next to it. |
| **Fit check** | Pinch two points across a real spot (in the preview, a large wall-panel stand-in with a shelf gap). A line appears with its length in mm. The app measures the print along that same line, using its current rotation and scale, and answers next to the line: green "Print is 58.5 mm here · fits, 3.5 mm spare", amber "Tight: 0.3 mm spare" (under 0.5 mm), red "4.0 mm too wide · turn it 90° or scale to 94%". Measurements stay pinned; *Clear* removes them. |
| **Remove supports** (demo print only) | *Remove supports* switches to the printed part with supports overlaid. Supports are orange; the thin hook is red, with a "careful" note. Numbered markers give the safe order: sturdy, easy supports first, supports touching the hook last. Only the current step is highlighted, with a one-line how-to. Pinching the marker marks it done, fades that support and highlights the next. *Back* undoes. It ends with "All supports off · hook intact. Sand the marks at the base." *Done* returns to the normal view. |
| **Assistant line** | One short line beside the print always says the obvious next step: "Pinch a print from the shelf", "Pinch two points to check a spot", "Step 3 of 6: cut the support under the lip". No stage strip, menus or dashboards. |

## 3. The demo print

- **Wall bracket:** 60 × 72 × 28 mm, about 1 h 40 min. It has a back plate, a 24 mm top lip (an overhang that needs supports) and a thin 6 × 3 mm hook (the delicate feature).
- STL: `exports/demo_wall_bracket.stl`, generated by `tools/genDemoStl.mjs`.
- Six supports, s1–s6, in safe order. The two touching the hook come last. The layout is a first guess in `Assets/Scripts/core/prints.ts` (`DEMO_SUPPORTS`). It will be replaced to match the learner's slicer screenshot of the real support layout.

## 4. Goals, non-goals, anti-goals

**Goals**
- Both jobs run end to end in the Lens Studio SPECS preview with pinch only.
- The fit verdict is honest: computed from the print's real size, rotation and scale along the measured line.
- Guidance sits on or next to the print, never in a detached panel.

**Non-goals (this hackathon)**
- Recognising a real print, real supports or real surfaces from the camera. In the preview the printed part is a 3D stand-in and support positions are authored data. **The real version would recognise the print with the glasses' camera; the video and write-up say so plainly.**
- Slicer integration, G-code, printer control, loading your own models.
- A real support-ordering algorithm: the order is authored, and the how-to lines are shown.

**Anti-goals**
- A floating dashboard, menu or stage strip.
- Implying fake capabilities.

## 5. Decided by the learner (Dec 4)

- The two-job concept above, the shelf of three, the exact verdict wording and the finish message.
- Remove the four-stage flow, stage strip, first layer, fit-test tags, v2 versions and voice.
- Reuse and adapt the tested core (`measureGapMm`, fit verdict, `SupportSequence`). Editing `core/` is allowed if `npm test` stays green.
- Commit after each working step, with no Claude author or co-author lines.

## 6. Builder's calls (open to correction)

- Wall bracket as the demo print (60 × 72 × 28 mm).
- Preview stand-in for "the real spot": a light wall panel with a 62.0 mm shelf gap, large enough that a pinch reliably lands on it. In the first build the preview's simulated pinch never registered on a thin 2 cm desk-edge target.
- A *Turn 90°* button alongside two-hand rotate, because two-hand gestures can't be shown with a mouse in the preview.
- Placement, sizes and colours per `devpost/design-brief.md` (marked `(default)` there).
- Packages: InteractionKit 4.0 / UIKit 4.0 (the project moved off the legacy SpectaclesInteractionKit / SpectaclesUIKit 2.0 so LEAF 4.0 can run).

## 7. Schedule

| When (IST) | Work |
|---|---|
| Dec 4 | Redesign. Core logic (`b47550d`, 60 tests). Demo STL (`4705a18`). Brief and design doc. Start the Lens build. |
| Dec 5 | Lens build: shelf, handling, fit check (prove the pinch target first), support guide, assistant line. Remove old features. |
| Dec 6 | Polish, preview screenshots per done criterion, LEAF tests. Update supports from the slicer screenshot. |
| Dec 7 | Record the < 3 min video, write the description, push the repo, submit before 3:30 AM Dec 8. |

## 8. Video outline (< 3 min)

1. **0:00–0:20 Hook:** "I printed this bracket and it didn't fit. Then I snapped the hook taking the supports off."
2. **0:20–1:20 Before printing:** pick the bracket from the shelf, true size, measure the spot, red then turn 90° then green.
3. **1:20–2:20 After printing:** remove supports in order, hook stays red and untouched, finish message.
4. **2:20–3:00 Design process and honesty:** the plan-lens brief, AR principles (in the world, true scale, hands free), what is simulated (camera recognition of the print), what's next (slicer import of real supports).
