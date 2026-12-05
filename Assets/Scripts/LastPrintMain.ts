// LastPrintMain - on the authored LastPrint root. Thin orchestrator over core/session.ts.
// Owns: wiring between the print (LastPrintPartController), the print UI (assistant line, View
//   toggle, zoom icon, Home) and the guide strip + how-to label (LastPrintStepCardUI); pushes the
//   assistant line, the guide card, the trunk the label points at, layer and step state; dims the
//   strip while the pliers play; plays the sound cues. (The fit check lives only in Preview & Fit.)
//   The finish says "All supports off" once (the strip headline); its Done starts the guide over.
// Flow: small print at the side -> pulled into the centre zone -> snaps and grows to true size ->
//   the layer switch and the card fade in -> 5 removal steps (each glows, then the pliers show how)
//   -> finish text.
// @inputs: typed refs (optional; discovered under this root when not wired), sfx volume, debounce.
// Must not: build geometry or UI itself, or keep state outside PrintSession.
import { LastPrintPartController } from './LastPrintPartController';
import { LastPrintPrintUI } from './LastPrintPrintUI';
import { LastPrintStepCardUI } from './LastPrintStepCardUI';
import { LastPrintAudio } from './LastPrintAudio';
import { LastPrintScanFx } from './LastPrintScanFx';
import { removalSteps } from './core/trees';
import { PrintSession, Layer } from './core/session';

const LOG = '[LastPrint]';

/** The finish text without its leading "All supports off." (the strip headline already says it). */
export function finishBody(text: string): string {
  return text.replace(/^All supports off\.\s*/, '');
}

export const PRACTICE_NOTE = "Practice part: the support test you're printing now.";

@component
export class LastPrintMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">The Last Print – support-removal assistant</span>')
  @ui.separator
  @ui.group_start('References')
  @input @allowUndefined @hint('The print: the Support Test part with its tree supports') printCtl: LastPrintPartController;
  @input @allowUndefined @hint('Assistant line, View toggle, zoom icon, Home') printUI: LastPrintPrintUI;
  @input @allowUndefined @hint('Removal guide card') stepCard: LastPrintStepCardUI;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Sound cue volume (0 = silent)')
  @widget(new SliderWidget(0, 1, 0.05))
  sfxVolume: number = 0.7;

  @input
  @hint('Pause after a step lights up before the pliers show how (s)')
  @widget(new SliderWidget(0, 2, 0.05))
  stepLeadInSecs: number = 0.6;

  @input
  @hint("Ignore a second press this soon after the last one (s): a hand pulling back through a button that just appeared is not a press")
  @widget(new SliderWidget(0, 1.5, 0.05))
  pressSettleSecs: number = 0.9;

  @input
  @hint('Show the removal steps zoomed (3×) so the trees, tips and pliers read clearly; "True size" goes back')
  guideZoom: boolean = true;

  @input
  @hint('Half size of the space kept clear around the print for the side UI (cm)')
  stageHalfCm: vec2 = new vec2(4.5, 4.5);

  @input
  @hint('After the pull, a short simulated scan recognises the print and locks the supports overlay on (under 3 s; any press skips it)')
  scanOnPlace: boolean = true;
  @ui.group_end

  private session = new PrintSession();
  private audio: LastPrintAudio | null = null;
  private ready = false;
  private lastPressAt = -10;
  private playAt = -1;
  private scan: LastPrintScanFx | null = null;
  private scanLocked = false;
  private noteDone = false;
  private readonly allTrees: string[] = [].concat(...removalSteps().map(s => s.trees));

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.update());
  }

  // ---------- startup ----------

  private start(): void {
    this.printCtl = this.printCtl || this.find(LastPrintPartController.getTypeName());
    this.printUI = this.printUI || this.find(LastPrintPrintUI.getTypeName());
    this.stepCard = this.stepCard || this.find(LastPrintStepCardUI.getTypeName());
    const missing = ['printCtl', 'printUI', 'stepCard'].filter(k => !(this as any)[k]);
    if (missing.length) {
      print(`${LOG} main: missing ${missing.join(', ')} — check the scene under LastPrint`);
      return;
    }
    this.audio = new LastPrintAudio(this.getSceneObject(), this.sfxVolume);
    this.scan = new LastPrintScanFx(this.getSceneObject(), 'Scan', requireAsset('../Materials/MeshKitMat.mat') as Material);

    this.printCtl.onReleased.add(p => this.released(p));
    this.printUI.onLayer.add(l => { if (this.press('layer ' + l)) this.setLayer(l); });
    this.printUI.onZoom.add(() => { if (this.press('zoom')) this.zoom(); });
    this.stepCard.onDone.add(() => { if (this.press('done')) this.done(); });
    this.stepCard.onReplay.add(() => { if (this.press('replay')) this.replay(); });
    this.stepCard.onBack.add(() => { if (this.press('back')) this.back(); });
    this.ready = true;
    this.printCtl.setLayer(this.session.getLayer());
    this.refresh();
    print(`${LOG} main: ready`);
  }

  /** Debounce for discrete presses (see pressSettleSecs). */
  private press(what: string): boolean {
    const t = getTime();
    if (t - this.lastPressAt < this.pressSettleSecs) {
      print(`${LOG} main: ignored ${what} (${((t - this.lastPressAt) * 1000).toFixed(0)} ms after the last press)`);
      return false;
    }
    this.lastPressAt = t;
    if (this.scan && this.scan.isPlaying()) this.endScan('skipped');
    return true;
  }

  private find(typeName: string): any {
    const visit = (so: SceneObject): any => {
      const c = so.getComponent(typeName as any);
      if (c) return c;
      for (let i = 0; i < so.getChildrenCount(); i++) {
        const r = visit(so.getChild(i));
        if (r) return r;
      }
      return null;
    };
    return visit(this.getSceneObject());
  }

  // ---------- actions ----------

  private released(p: vec3): void {
    if (this.session.isPlaced() || !this.printCtl.withinSnap(p)) return;
    this.session.snap();
    this.audio?.play('ok');
    this.printCtl.snapToCentre(() => { this.refresh(); this.startScan(); });
    this.refresh();
  }

  private setLayer(l: Layer): void {
    if (!this.session.isPlaced()) return;
    this.audio?.play('click');
    this.session.setLayer(l);
    this.printCtl.setLayer(l);
    this.refresh();
  }

  private zoom(): void {
    if (!this.session.isPlaced()) return;
    this.audio?.play('click');
    this.session.toggleZoom();
    this.printCtl.setDisplayScale(this.session.displayScale());
    this.refresh();
  }

  private done(): void {
    const g = this.session.guide;
    if (!this.session.isPlaced()) return;
    if (g.phase() === 'finished') {
      // the finish's Done: back to the start of the guide (supports back on, ready to go again)
      g.reset();
      this.audio?.play('click');
      this.enterStep();
      return;
    }
    if (!g.card().canDone) return;
    const fromIntro = g.phase() === 'intro';
    if (fromIntro) this.noteDone = true;
    g.done();
    this.audio?.play(g.isDone() ? 'ok' : 'snip');
    // the part is only 29 mm: the steps show at 3× so the trees and pliers read (one time, then it is the user's call)
    if (fromIntro && this.guideZoom && !this.session.isZoomed()) {
      this.session.toggleZoom();
      this.printCtl.setDisplayScale(this.session.displayScale());
    }
    this.enterStep();
  }

  private replay(): void {
    const g = this.session.guide;
    if (!g.card().canReplay) return;
    g.replay();
    this.audio?.play('click');
    this.printCtl.playRemoval(g.currentTrees());
    this.playAt = -1;
    this.refresh();
  }

  private back(): void {
    const g = this.session.guide;
    if (!g.card().canBack) return;
    g.back();
    this.audio?.play('click');
    this.enterStep();
  }

  /** A step lights up first; the pliers show how a moment later. */
  private enterStep(): void {
    const g = this.session.guide;
    this.playAt = g.phase() === 'step' ? getTime() + this.stepLeadInSecs : -1;
    // the trees only show on the Supports layer: bring it back for the guide
    if (g.phase() === 'step' && this.session.getLayer() !== 'supports') {
      this.session.setLayer('supports');
      this.printCtl.setLayer('supports');
    }
    this.refresh();
  }

  private update(): void {
    if (!this.ready) return;
    this.updateScan();
    if (this.playAt >= 0 && getTime() >= this.playAt) {
      this.playAt = -1;
      this.printCtl.playRemoval(this.session.guide.currentTrees());
    }
    // the side UI sits around a stage at least stageHalfCm big: the part itself is only about 3 cm,
    // so hugging it would pile the buttons, card and assistant line on top of each other
    const half = this.printCtl.halfExtentsCm();
    // at 1:1 the part is small, so the strip and label hug it (2.5 cm minimum); zoomed, the stage minimum applies
    const min = this.session.isZoomed() ? this.stageHalfCm : new vec2(2.5, 2.5);
    const lay = new vec3(Math.max(half.x, min.x), Math.max(half.y, min.y), half.z);
    this.printUI.setLayout(lay);
    this.stepCard.setLayout(lay);
    const g = this.session.guide;
    // the label's leader: to the current trunk during a step, to the lit contact marks at the finish
    this.stepCard.setAnchor(g.phase() === 'step' ? this.printCtl.trunkWorld(g.currentTrees())
      : g.phase() === 'finished' ? this.printCtl.marksCentreWorld() : null);
    this.stepCard.setDimmed(this.printCtl.isAnimating());
  }

  // ---------- views ----------

  private refresh(): void {
    if (!this.ready) return;
    const g = this.session.guide;
    const placed = this.session.isPlaced();
    this.printUI.setMode({ placed, zoomed: this.session.isZoomed(), layer: this.session.getLayer() });
    // the finish headline is the strip's title, once: no repeat in the assistant line or the label
    this.printUI.setAssistant(g.isDone() ? '' : this.session.assistant());
    this.stepCard.show(placed);
    // first entry: say what the part is, under the strip, until the intro is done
    this.stepCard.setNote(!this.noteDone && g.phase() === 'intro' ? PRACTICE_NOTE : '');
    const card = g.card();
    this.stepCard.setCard(card, card.phase === 'finished' ? finishBody(card.text) : undefined);
    this.printCtl.setSupportsState(g.phase() === 'step' ? g.currentTrees() : [], g.removedTrees());
    this.printCtl.setSandingMap(g.phase() === 'finished');
    const c = g.card();
    print(`${LOG} state placed=${placed} scale=${this.session.displayScale()} layer=${this.session.getLayer()} ` +
      `guide=${g.phase()} card="${c.title}" removed=[${g.removedTrees().join(',')}] assistant="${this.session.assistant()}"`);
  }

  // ---------- the scan moment (simulated recognition) ----------

  /** The scan line sweeps the part with the supports hidden; then "Print recognised" and they lock on, glowing. */
  private startScan(): void {
    if (!this.scanOnPlace || !this.scan || !this.session.isPlaced()) return;
    this.scanLocked = false;
    this.printCtl.setLayer('print');
    this.scan.play(this.printCtl.centreWorld(), this.printCtl.halfExtentsCm());
  }

  private updateScan(): void {
    if (!this.scan || !this.scan.isPlaying()) return;
    this.scan.update();
    if (!this.scan.isPlaying()) { this.endScan('done'); return; }
    if (this.scan.phase() === 'lock' && !this.scanLocked) {
      this.scanLocked = true;
      // the overlay locks on: every tree glows for a moment, then the guide state takes over again
      this.printCtl.setLayer(this.session.getLayer());
      this.printCtl.setSupportsState(this.allTrees, []);
      this.audio?.play('ok');
    }
  }

  private endScan(why: string): void {
    if (this.scan && this.scan.isPlaying()) this.scan.stop();
    this.scanLocked = false;
    this.printCtl.setLayer(this.session.getLayer());
    print(`${LOG} scan: ${why}`);
    this.refresh();
  }

}
