# The Last Print — Design

*Learn AR with SPECS, Round 2 · deadline Dec 8 2026, 3:30 AM IST (Dec 7, 5:00 PM EST)*

> Every print gets a twin. The twin follows it from your desk to the next version.

## 1. Intent and why

3D printing wastes time and plastic at four moments: printing something that doesn't fit, discovering a failed first layer hours later, snapping a delicate part while removing supports, and guessing at dimensions for the next version. Each of these happens with your hands busy and your eyes on a physical object, which is exactly where glasses beat a laptop.

The Last Print is a SPECS Lens that keeps a **digital twin** of one print attached to the real world across all four moments. Each stage passes the twin to the next, and the last stage feeds back into the first. That closed loop is the core idea and the main thing that sets it apart.

**Who it's for:** hobbyists who print functional parts with FDM printers, small print studios, and miniature and resin makers.

**Win condition:** judges score Design, Technical Implementation, Innovation and Presentation. They reward AR that shares your view, draws content in the world at real size, and leaves your hands free. They penalise "a website floating in front of your face."

## 2. The experience: one print, four stages

The demo print is a **cable clip that hooks over a desk edge**. The same print is used in every stage, and the video follows it from start to finish.

| # | Stage | User's question | What they see and do | Depth |
|---|---|---|---|---|
| 1 | **Preview** | Will it fit? | The twin is a translucent model on the desk at 1:1 scale. Pinch to move it and pinch to rotate it. A **pinch-to-measure** gesture marks the real gap (two points on the desk edge). The fit verdict is drawn on the twin itself: "Opening 18 mm · edge 20 mm · **2 mm too tight**," with red on the faces that collide. | **Deep** |
| 2 | **First layer** | Is it safe to leave? | A build-plate proxy shows the twin's first-layer outline drawn on the bed. One flagged corner glows red, with a fix card anchored there: "Corner lifting → raise bed temp +5 °C, then continue." Two choices: *Continue* / *Stop print*. | Light |
| 3 | **Supports** | What do I cut first? | The twin sits on the printed part with supports in **orange**, fragile features (the thin hook) in **red**, and **numbered markers** showing the removal order. The current step pulses. The user says **"next"** (or pinches the marker) to advance, and a removed support fades out. "Done" shows a summary. | **Deep** |
| 4 | **Fit test** | What changes in v2? | The user pinches a functional interface on the twin (the hook opening) and tags it **too tight / too loose / misaligned** by voice or pinch. The tag stays attached to that feature. The Last Print suggests an adjustment ("hook opening +0.3 mm"). *Make v2* returns to Stage 1 with the v2 twin, and the **loop closes**. | Light |

**Moving between stages:** a small stage strip that follows the twin (Preview · First layer · Supports · Fit), not a floating menu. Each stage is entered from the previous one's completion action (e.g. "Print it" → First layer).

## 3. Goals, non-goals, anti-goals

**Goals**
- All four stages run end to end in the Lens Studio SPECS preview on one shared twin.
- Preview and Supports are polished. They carry the video.
- Guidance is drawn on or next to the object, never in a detached panel.
- Hands-busy moments (Supports) work by voice.
- Fit-test results carry forward within one preview run (Stage 4 → *Make v2* → Stage 1) and change the v2 twin. Surviving a close-and-reopen is coded but cannot be shown in the preview, so it is a risk, not a done criterion.

**Non-goals (this hackathon)**
- Recognising a real print or bed from the camera. Defects, support positions and fragile regions are **authored data** for the demo print.
- Slicer integration, G-code parsing, or printer control.
- Loading arbitrary user models. Only one demo model and its v2.
- A real support-ordering algorithm. The order is authored, and the reasons for it are shown (e.g. "supports under the hook last: fragile").

**Anti-goals (failure even if it "works")**
- A floating dashboard or form. FitLoop especially must not become a survey panel.
- Four half-working stages. If time runs short, cut depth from stages 2 and 4, never from the loop itself.
- Implying fake capabilities. The video and write-up state plainly that detection is simulated in the preview.

## 4. Constraints

- **Hackathon rules:** new project; planned with the Devpost Learn skill pack (`plan-lens`, which writes to `devpost/` in the repo root); built by a coding agent through **CLAD** and the **Lens Studio MCP**; runs in the Lens Studio preview; video < 3 min, public on YouTube; repo includes the Lens Studio project and `devpost/`. Disclose any pre-existing code (templates and Snap libraries are allowed).
- **Tools:** Windows 11, Lens Studio 5.22+ (5.23.2 if developer-platform sign-in fails), Node.js, Git, Claude Code with CLAD.
- **Time:** about 4 days. CLAD builds can take 30+ minutes each, so changes must be batched.
- **Preview only:** no SPECS hardware. Hands and voice are tested with the preview panel and LEAF.

## 5. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A ✔** | **Full loop, uneven depth.** All four stages on one twin. Preview and Supports deep, First layer and Fit test light. | Keeps the loop, which is the innovation, while focusing polish where the video earns it. Stages 2 and 4 must still feel attached to the object. |
| B | Supports only, others as cameos. | Strongest single feature, but loses the loop and the "complete product" story. |
| C | All four equally deep. | Most impressive if it lands, but most likely to end as four half-working stages under the CLAD build times. |

**Chosen: A.** The user picked it on Dec 3 2026.

## 6. Decided by the user

- One product, four features covering the print lifecycle (Print Preview, LayerGate, SupportPilot, FitLoop).
- Approach A.

## 7. Builder's calls (made by Claude, open to correction)

- **Name:** The Last Print (chosen by the user).
- **Demo print:** a desk-edge cable clip, in three versions:
  | Version | Hook opening | Where it appears |
  |---|---|---|
  | v0 | 18.0 mm | Preview: "2.0 mm too tight". The user taps *Adjust to fit*. |
  | v1 | 20.0 mm | Preview: "Fits". Printed; goes through First layer and Supports. Fit test: the real print is too tight (FDM prints openings undersized). |
  | v2 | 20.3 mm | The loop learns +0.3 mm for openings on this printer and applies it to every later preview. |
  Pitch line: *the screen said it fit, the plastic disagreed, and now the twin knows your printer.* Desk edge 20 mm.
- **Fit check means fit against a real gap**, measured by pinch-to-measure in the room. Fit against a mating part is out of scope.
- **Twin data model:** a single authored data file per twin version: dimensions, first-layer outline and flagged region, support list (id, position, order, reason), fragile regions, functional interfaces, fit-test tags. Stages read and write this one object; the learned offset carries forward within the preview run.
- **Interaction:** Snap's hand interaction kit for pinch and grab; voice commands "next", "back", "too tight", "too loose", "misaligned"; pinch fallback for every voice command.
- **Colour language:** orange = support, red = fragile or problem, green = fits or OK, white/translucent = twin.
- **In the preview,** the "real print" and "build plate" are 3D proxies placed in the simulated room. If the preview room has no usable desk edge, add a desk proxy so pinch-to-measure has something to measure.
- **v2 is authored, not computed:** the fit-test tag selects the prepared v2 twin and shows the adjustment that produced it.
- **Voice may be unreliable in the preview,** so every voice command must also work by pinch, and the video can use pinch where needed.
- **Testing:** LEAF tests for stage transitions, support step advance, and the v2 handoff within one run.

## 8. Schedule

| When (IST) | Work |
|---|---|
| Dec 3 | Tool setup (Lens Studio, CLAD, skill pack). Live review at 10:30 PM IST. Run `plan-lens` with this doc as input. |
| Dec 4 | CLAD build: twin + data model, Preview stage (placement, measure, fit verdict). |
| Dec 5 | CLAD build: Supports stage (colours, numbered sequence, voice "next"), then First layer and Fit test light versions, loop back to v2. |
| Dec 6 | Polish, LEAF tests, fix bugs. Optional: post work in progress to #devpost-learn-feedback. |
| Dec 7 | Record the preview, edit the < 3 min video, write the description, push the repo, submit before 3:30 AM Dec 8. |

## 9. Video outline (< 3 min)

1. **0:00–0:20 Hook:** "This clip took 5 hours to print and doesn't fit." Problem across four moments.
2. **0:20–2:20 One print, four stages:** Preview → First layer → Supports (longest) → Fit test → v2 twin appears. The loop closes.
3. **2:20–2:50 Design process:** plan-lens brief, the AR principles applied (in the world, true scale, hands free), what's simulated.
4. **2:50–3:00** Who it's for, what's next (camera detection, slicer import).

## 10. Left to the builder

- Exact Lens Studio components, scripts and scene structure (CLAD decides).
- The 3D models for the clip (v1, v2), support geometry, build-plate proxy.
- UI sizing and placement, following Snap's SPECS positioning and sizing guidance.
- The exact text of fix cards and adjustment suggestions.
