# The Last Print Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A SPECS Lens in which one digital twin of a cable clip goes through Preview, First layer, Supports and Fit test, and the Fit test result produces a v2 twin back in Preview.

**Architecture:** All decisions (fit verdict, support order, fit-tag learning, stage flow) live in plain TypeScript modules under `Assets/Scripts/core/`. These use no Lens Studio APIs, so Node can test them in seconds. Lens Studio scene scripts under `Assets/Scripts/lens/` are thin. They read input (pinch, voice), call core, and draw the result. CLAD builds the scene and the lens scripts. Core is written and tested first.

**Tech Stack:** Lens Studio 5.23.2 (SPECS Base Template), TypeScript, Spectacles Interaction Kit (pinch/grab), the SPECS speech recognition module, Lens Studio persistent storage, LEAF for in-Lens tests, Node 24 built-in test runner (`node --test`, native TS type-stripping) for core.

**Spec:** `docs/2026-12-03-thelastprint-design.md`

## Global Constraints

- The project must be new. It is planned with the Devpost Learn skill pack (`plan-lens`) and built by the coding agent through **CLAD + Lens Studio MCP**. No hand-built Lens.
- The repo root holds the Lens Studio project (`.esproj`, `Assets/`) **and** `devpost/` (written by plan-lens).
- It runs in the Lens Studio SPECS preview. No hardware is assumed.
- Deadline: **Dec 8 2026, 3:30 AM IST**. Video < 3 min, public on YouTube.
- Colours: support = orange `#FF8A1F`, fragile/problem = red `#FF3B3B`, fits/OK = green `#2ECC71`, twin = white at 35 % opacity.
- Every voice command (`next`, `back`, `too tight`, `too loose`, `misaligned`) has a pinch equivalent.
- No content in detached floating panels. Labels and cards anchor to the twin or a feature on it.
- Commits carry **no** Claude author or co-author lines.
- Core modules import nothing from Lens Studio.

## Review Focus

1. **Measured gap is nonsense** (two pinch points < 2 mm or > 200 mm apart). Expect "Measure again" instead of a verdict. Covered by a test in Task 3.
2. **Opening exactly equals gap** (diff 0). Expect "Fits" (snug), not "too tight". Covered by a test in Task 3.
3. **"next" after the last support.** Expect the sequence to stay done and show the summary, with no wraparound and no crash. Covered by a test in Task 4.
4. **Tags saved from an earlier session.** When the Lens reopens, the learned offset is still applied, and "Reset loop" clears it. Covered by a test in Task 5.
5. **Voice not recognised in the preview.** The pinch path completes every stage. Covered by the LEAF test in Task 9.

---

## Spec amendment made while planning (builder's call, flagged to the user)

The spec's numbers (v1 opening 18 mm, v2 20.3 mm, "+0.3 mm") become a three-version story, which makes the loop *learn*:

| Version | Hook opening | Where it appears |
|---|---|---|
| v0 | 18.0 mm | Preview: verdict "2.0 mm too tight". The user taps *Adjust to fit*. |
| v1 | 20.0 mm | Preview says "Fits". Printed; goes through First layer and Supports. Fit test: the real print is **too tight** (FDM prints openings undersized). |
| v2 | 20.3 mm | The loop learns a **+0.3 mm offset for openings on this printer** and applies it to every future preview. |

Insight for the pitch: *the screen said it fit, the plastic disagreed, and now the twin knows your printer.* Task 1 updates the spec with this.

---

### Task 0: Tools and project (the user does the sign-ins)

**Files:**
- Create: Lens Studio project at repo root `D:\Claude\thelastprint\` (`TheLastPrint.esproj`, `Assets/`)
- Create: `.gitignore`

- [ ] **Step 1: The user installs Lens Studio 5.23.2** from ar.snap.com/download and signs in.
- [ ] **Step 2: The user creates the project.** Home → SPECS → Base Template → File > Save As, with the project saved in `D:\Claude\thelastprint` (if Lens Studio insists on a new subfolder, that subfolder becomes the repo root and `docs/` moves into it).
- [ ] **Step 3: Install CLAD for Claude Code** by following Snap's Claude Code CLAD guide (linked from the hackathon Resources tab). Restart Claude Code **from the project folder with Lens Studio open**.
  Verify: the agent can list scene objects through the Lens Studio MCP.
- [ ] **Step 4: Install the skill pack**
  Run: `npx skills add challengepost/learn-specs --all -y` in the project folder.
  Expected: `plan-lens` appears in the agent's skills.
- [ ] **Step 5: git init and commit**
  `.gitignore`: Lens Studio cache folders (`Cache/`, `Workspaces/`, `*.lsproj.lock` if present), `node_modules/`.
  ```bash
  git init && git add -A && git commit -m "chore: SPECS base project and design doc"
  ```

### Task 1: Plan with plan-lens

**Files:**
- Create: `devpost/*` (written by the skill)
- Modify: `docs/2026-12-03-thelastprint-design.md` (three-version table above, under §7)

- [ ] **Step 1: Add the three-version table** to the spec's §7 and replace "v1 opening 18 mm … v2 20.3 mm" with a pointer to it.
- [ ] **Step 2: Run "Run the plan-lens skill"** in the agent. Answer its interview from the spec. Where it pushes back on AR best practice, record the change in the spec as well.
  Expected: planning docs exist in `devpost/`.
- [ ] **Step 3: Check the brief** names all four stages, the loop, and the "simulated detection" disclosure.
- [ ] **Step 4: Commit** — `git commit -m "docs: plan-lens brief"`

### Task 2: Twin data

**Files:**
- Create: `Assets/Scripts/core/twin.ts`
- Create: `Assets/Scripts/core/clipData.ts`
- Test: `tests/core/twin.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Vec3 = { x: number; y: number; z: number }          // cm, twin-local
  type Support = { id: string; pos: Vec3; order: number; reason: string; nearFragile: boolean }
  type FragileRegion = { id: string; label: string; center: Vec3; radiusCm: number }
  type Interface = { id: string; label: string; kind: 'opening' | 'peg' | 'face'; nominalMm: number }
  type FirstLayerFlag = { center: Vec3; issue: string; fix: string }
  type TwinVersion = { version: 'v0' | 'v1' | 'v2'; meshName: string; interfaces: Interface[];
                       supports: Support[]; fragile: FragileRegion[]; firstLayer: FirstLayerFlag }
  function getTwin(v: TwinVersion['version']): TwinVersion
  function nextVersion(v: TwinVersion['version']): TwinVersion['version'] | null
  ```
- Clip data: interface `hook-opening`, kind `opening`, nominal 18.0 / 20.0 / 20.3. Six supports `s1`–`s6`; `s5` and `s6` sit under the hook with `nearFragile: true` and orders 5 and 6, reason "under the hook: cut last, fragile". Fragile region `hook`. First-layer flag: issue "Corner lifting", fix "Raise bed temp +5 °C, then continue".

- [ ] **Step 1: Write tests** — `getTwin('v0').interfaces[0].nominalMm === 18`, `getTwin('v1')… === 20`, `getTwin('v2')… === 20.3`; supports' `order` values are exactly 1..6 with no repeats; every `nearFragile` support has a higher order than every other support; `nextVersion('v2') === null`.
- [ ] **Step 2: Run** `node --test tests/core/` → FAIL (module missing).
- [ ] **Step 3: Implement** `twin.ts` (types, `getTwin`, `nextVersion`) and `clipData.ts` (the three versions).
- [ ] **Step 4: Run** `node --test tests/core/` → PASS.
- [ ] **Step 5: Commit** — `feat(core): twin data for the cable clip`

### Task 3: Fit verdict

**Files:**
- Create: `Assets/Scripts/core/fit.ts`
- Test: `tests/core/fit.test.ts`

**Interfaces:**
- Consumes: `Interface` (Task 2)
- Produces:
  ```ts
  type FitVerdict = { kind: 'tight' | 'fits' | 'loose' | 'remeasure'; diffMm: number; text: string }
  function measureGapMm(a: Vec3, b: Vec3): number           // cm points → mm, 1 decimal
  function fitVerdict(openingMm: number, gapMm: number, learnedOffsetMm?: number): FitVerdict
  ```
- Rule: `effective = opening - learnedOffset`; `diff = round1(effective - gap)`. `gap < 2 || gap > 200` → `remeasure`. `diff < 0` → `tight`, "N mm too tight". `0 ≤ diff ≤ 1.0` → `fits`. `diff > 1.0` → `loose`.

- [ ] **Step 1: Write tests** — `fitVerdict(18, 20)` → `{kind:'tight', diffMm:-2, text:'Opening 18.0 mm · edge 20.0 mm · 2.0 mm too tight'}`; `fitVerdict(20, 20).kind === 'fits'`; `fitVerdict(22, 20).kind === 'loose'`; `fitVerdict(20, 1.5).kind === 'remeasure'`; `fitVerdict(20, 250).kind === 'remeasure'`; `fitVerdict(20, 20, 0.3).kind === 'tight'`; `fitVerdict(20.3, 20, 0.3).kind === 'fits'`; `measureGapMm({x:0,y:0,z:0},{x:2,y:0,z:0}) === 20`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `fit.ts`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(core): fit verdict with learned offset`

### Task 4: Support sequencer

**Files:**
- Create: `Assets/Scripts/core/supports.ts`
- Test: `tests/core/supports.test.ts`

**Interfaces:**
- Consumes: `Support` (Task 2)
- Produces:
  ```ts
  class SupportSequence {
    constructor(supports: Support[])
    current(): Support | null          // null when done
    removed(): string[]                // ids in removal order
    next(): Support | null             // marks current removed, returns new current
    back(): Support | null             // un-removes last
    isDone(): boolean
    summary(): string                  // "6 supports removed · hook untouched"
  }
  ```

- [ ] **Step 1: Write tests** — the sequence starts at `order` 1 even if the input is shuffled; six `next()` calls → `isDone()`, `current() === null`; a 7th `next()` returns `null` and `removed().length` stays 6; `back()` from done restores `s6` as current; `back()` at the start returns `s1` with nothing removed; `summary()` after done equals `'6 supports removed · hook untouched'`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(core): support removal sequence`

### Task 5: Fit tags and the loop

**Files:**
- Create: `Assets/Scripts/core/loop.ts`
- Test: `tests/core/loop.test.ts`

**Interfaces:**
- Consumes: `getTwin`, `nextVersion` (Task 2), `fitVerdict` (Task 3)
- Produces:
  ```ts
  type Stage = 'preview' | 'firstLayer' | 'supports' | 'fitTest'
  type Tag = 'tooTight' | 'tooLoose' | 'misaligned'
  type LoopState = { version: 'v0'|'v1'|'v2'; stage: Stage; learnedOffsetMm: number;
                     tags: { interfaceId: string; tag: Tag; version: string }[] }
  interface KV { get(key: string): string | null; set(key: string, val: string): void }
  class Loop {
    constructor(store: KV)                       // loads 'tlp.state' or starts {v0, preview, 0, []}
    state(): LoopState
    advance(): LoopState                         // preview→firstLayer→supports→fitTest
    adjustToFit(): LoopState                     // in preview: v0 → v1
    tag(interfaceId: string, t: Tag): { suggestion: string; state: LoopState }
    makeNext(): LoopState                        // fitTest → nextVersion, stage = preview
    reset(): LoopState
  }
  ```
- Learning rule: `tooTight` on an `opening` → `learnedOffsetMm += 0.3`, suggestion `'Hook opening +0.3 mm (learned for this printer)'`. `tooLoose` → `-= 0.3`. `misaligned` → no offset change, suggestion `'Check alignment: no size change'`. Every change is saved to `store` as JSON under `tlp.state`.

- [ ] **Step 1: Write tests** (with an in-memory `KV`) — a fresh loop is at `{v0, preview, 0}`; `adjustToFit()` → `v1`; three `advance()` → `fitTest`; `tag('hook-opening','tooTight')` → offset `0.3` and the suggestion text above; `makeNext()` → `{v2, preview}`; **a new `Loop` on the same store keeps offset 0.3 and version v2**; `reset()` → `{v0, preview, 0, []}` and is saved; `advance()` at `fitTest` stays at `fitTest`; `makeNext()` at v2 stays v2.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `node --test tests/core/` → all core tests PASS.
- [ ] **Step 5: Commit** — `feat(core): closed loop with learned printer offset`

### Task 6: CLAD build — twin, Preview stage, stage strip

The agent builds through CLAD + Lens Studio MCP. Lens scripts call core and hold no rules of their own.

**Files:**
- Create: `Assets/Scripts/lens/LoopController.ts` (owns the `Loop`; adapts persistent storage to `KV`)
- Create: `Assets/Scripts/lens/StageStrip.ts`
- Create: `Assets/Scripts/lens/PreviewStage.ts`
- Create: scene objects `Twin` (clip meshes v0/v1/v2, white 35 %), `DeskProxy` (only if the preview room lacks a desk edge), `MeasureTool`

**Interfaces:**
- Consumes: `Loop`, `fitVerdict`, `measureGapMm`, `getTwin`
- Produces: `LoopController.onStateChanged(cb: (s: LoopState) => void)`, `LoopController.loop: Loop` for every stage script.

- [ ] **Step 1: Brief CLAD** with this task, the spec §2 row 1, and Global Constraints.
- [ ] **Step 2: Verify in the preview:** pinch-grab moves the twin; pinch two points on the desk edge → the verdict label on the twin reads `Opening 18.0 mm · edge 20.0 mm · 2.0 mm too tight` with the hook faces red; *Adjust to fit* → v1, green "Fits"; the stage strip follows the twin.
- [ ] **Step 3: Commit** — `feat(lens): twin, preview stage, stage strip`

### Task 7: CLAD build — Supports stage (deep)

**Files:**
- Create: `Assets/Scripts/lens/SupportsStage.ts`, support meshes `s1`–`s6`, numbered markers, `PrintProxy`

**Interfaces:**
- Consumes: `SupportSequence`, `LoopController.loop`

- [ ] **Step 1: Brief CLAD** with spec §2 row 3.
- [ ] **Step 2: Verify in the preview:** supports orange, hook red; marker 1 pulses; saying "next" **or** pinching the marker fades the support and pulses the next marker; the current marker shows its `reason`; after 6 steps the summary `6 supports removed · hook untouched` appears on the twin; "back" restores the last support.
- [ ] **Step 3: Commit** — `feat(lens): guided support removal`

### Task 8: CLAD build — First layer and Fit test (light), loop closes

**Files:**
- Create: `Assets/Scripts/lens/FirstLayerStage.ts`, `Assets/Scripts/lens/FitTestStage.ts`, `BedProxy`

- [ ] **Step 1: Brief CLAD** with spec §2 rows 2 and 4.
- [ ] **Step 2: Verify in the preview:** the bed shows the first-layer outline with a red corner and the fix card anchored there; *Continue* → Supports. In Fit test, pinching the hook opening offers the three tags (voice or pinch); `too tight` shows the suggestion on the hook; *Make v2* → Preview with the v2 twin, and the verdict uses the learned offset; closing and reopening the preview keeps v2 and the offset; *Reset loop* → v0.
- [ ] **Step 3: Commit** — `feat(lens): first layer check, fit test, closed loop`

### Task 9: LEAF tests and polish

**Files:**
- Create: LEAF test scripts (location per Snap's LEAF guide) named `fullLoopPinchOnly`, `supportsVoiceNext`, `loopPersists`

- [ ] **Step 1: Write the LEAF tests:** `fullLoopPinchOnly` drives v0 → v2 with pinch only; `supportsVoiceNext` advances all six supports by voice; `loopPersists` reopens the Lens and checks `v2` and offset `0.3`.
- [ ] **Step 2: Run** them in Lens Studio → all pass. Also run `node --test tests/core/` → pass.
- [ ] **Step 3: Polish pass** against Snap's SPECS sizing and placement guide: text readable at arm's length, nothing locked to the head, transitions under 300 ms.
- [ ] **Step 4: Commit** — `test: LEAF coverage and polish`

### Task 10: Video and submission (by Dec 7 IST)

- [ ] **Step 1: Record the preview** for each beat of spec §9; take the longest clip in Supports.
- [ ] **Step 2: Edit** to < 3:00, voiceover covering the problem, the four stages, the learned offset, the design process (plan-lens) and what is simulated. Upload to YouTube as public.
- [ ] **Step 3: Push the repo** (public, or private shared with testing@devpost.com and jholmes@devpost.com). Check it contains the `.esproj`, `Assets/`, `devpost/` and README with pre-existing code disclosure (SPECS Base Template, Spectacles Interaction Kit).
- [ ] **Step 4: Submit on Devpost:** video link, repo link, description (what it does, who it's for, what you learned). Before 3:30 AM IST Dec 8.
