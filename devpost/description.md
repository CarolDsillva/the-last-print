# The Last Print

**Your 3D printing assistant for SPECS. See a print at real size where it will live, then take its supports off without breaking it.**

## Inspiration

3D printing goes wrong at two moments, and at both of them my hands are busy and my eyes are on a physical thing:

1. **Before printing:** I print something, and it doesn't fit the spot it was for.
2. **After printing:** I snap a delicate feature while cutting the supports off.

A laptop or phone is bad at both. A fit check needs the print at true size in the real spot. Support removal needs both hands on the part and the pliers, with the next step still in view. That's exactly what glasses are for.

## What it does

The Lens opens on a home screen with two modes.

**Preview & Fit**
- My own perfume-shelf model, converted from my STL, appears as a glowing hologram at **true size** (17.4 × 5.95 × 6.4 cm). It stands upright, the way it will sit on the wall.
- I can grab it, turn it in any direction and zoom in to inspect it.
- A badge always says whether I'm looking at true size. One **True size** tap puts it back.
- I pinch the two sides of a spot to measure it. The Lens checks the print, at its real size in its use orientation, along that line and answers in place, with a true-size ghost of the shelf inside the spot:
  - red, "4.3 mm too wide · scale to 97%", with the overhanging ends glowing red;
  - green, "fits, 10.7 mm spare", with clearance bars, and a link straight to the Support guide.
- The verdict only appears at true size, so a zoomed model can never give a false "fits".

**Support Removal Guide**
- My printed overhang test, the part I'm actually printing, appears with its PLA tree supports: round footprints, light grey trunks, and magenta contact tips.
- It walks me through **5 steps in a safe order**: outer trees first, and the dense, *careful* group at the pillar last.
- For each step, the trees to remove glow and pulse, and a short pliers animation shows how: grip low, twist a quarter turn, lift.
- The how-to line sits **on the part**, next to those trees, while my hands do the work.
- A **View** switch shows the print alone, the supports, or just the contact points.
- It finishes with the cleanup: a deburring tool or 220-grit sandpaper, and a heat gun for white stress marks, next to a glowing sanding map of every contact mark.

## How it uses glasses

- **Draws in the world:** the print appears at true scale, in the spot where it will live.
- **Leaves your body free:** both hands stay on the part and the pliers while the step stays in view.
- **Shares your view:** the real version recognises the print with the glasses' camera. In the preview this is a short scan that is clearly labelled "Simulated in preview".

## How I built it

- **Design first:**
  - I used the `plan-lens` interview to turn my idea into a design brief (`devpost/design-brief.md`).
  - I refined it over several rounds: from four stages, to a shelf of prints, to one part, and then to two clear modes.
- **Built by Snap's CLAD agents in Lens Studio 5.25** with InteractionKit 4.0 and UIKit 4.0:
  - pinch, grab and InteractableManipulation for move, rotate and scale;
  - one-hand rotation-ring and zoom-handle fallbacks so everything can be shown with a mouse in the preview.
- **Real models:**
  - My STLs were converted to GLB by a small Node script (`tools/stlToGlb.mjs`): millimetres to centimetres, pivot centred, standing in the use position.
  - The tree supports are built procedurally from a data list.
- **Tested logic:**
  - The fit verdict, the step order and the guide state are pure TypeScript with 59 unit tests (`npm test`).
  - Every done criterion has an automated **LEAF** scenario that drives the real Lens in the preview.

## Challenges

- **The preview's simulated pinch** only lands on large targets that don't overlap and are aimed at directly. I redesigned the controls around a few big targets, which is also better design for real hands.
- **Two-hand gestures can't be shown with a mouse.** I added a rotation ring and a zoom handle so free rotation and smooth zoom are demoable.
- **Additive display:** black is transparent, so everything uses light, glowing cyan and white, and never dark panels.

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
