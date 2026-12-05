// LastPrintMain - on the authored LastPrint root. Thin orchestrator over core/session.ts.
// Owns: wiring between the print (LastPrintPartController), the wall-panel fit check, the print UI
//   (assistant line, layer switch, Turn / Zoom) and the step card; pushes the assistant line, the
//   guide card, layer and step state and verdict labels; plays the sound cues.
// Flow: small print at the side -> pulled into the centre zone -> snaps and grows to true size ->
//   the layer switch and the card fade in -> 5 removal steps (each glows, then the pliers show how)
//   -> finish text.
// @inputs: typed refs (optional; discovered under this root when not wired), sfx volume, debounce.
// Must not: build geometry or UI itself, or keep state outside PrintSession.
import { LastPrintPartController } from './LastPrintPartController';
import { LastPrintMeasureController, Measurement } from './LastPrintMeasureController';
import { LastPrintPrintUI } from './LastPrintPrintUI';
import { LastPrintStepCardUI } from './LastPrintStepCardUI';
import { LastPrintMeasureUI } from './LastPrintMeasureUI';
import { LastPrintAudio } from './LastPrintAudio';
import { PrintSession, Layer } from './core/session';

const LOG = '[LastPrint]';

@component
export class LastPrintMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">The Last Print – support-removal assistant</span>')
  @ui.separator
  @ui.group_start('References')
  @input @allowUndefined @hint('The print: the Support Test part with its tree supports') printCtl: LastPrintPartController;
  @input @allowUndefined @hint('Wall-panel spot stand-in and measuring') measure: LastPrintMeasureController;
  @input @allowUndefined @hint('Assistant line, layer switch, Turn / Zoom') printUI: LastPrintPrintUI;
  @input @allowUndefined @hint('Removal guide card') stepCard: LastPrintStepCardUI;
  @input @allowUndefined @hint('Verdict labels by the measure lines') measureUI: LastPrintMeasureUI;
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
  pressSettleSecs: number = 0.6;

  @input
  @hint('Show the removal steps zoomed (3×) so the trees, tips and pliers read clearly; "True size" goes back')
  guideZoom: boolean = true;

  @input
  @hint('Half size of the space kept clear around the print for the side UI (cm)')
  stageHalfCm: vec2 = new vec2(4.5, 4.5);
  @ui.group_end

  private session = new PrintSession();
  private audio: LastPrintAudio | null = null;
  private ready = false;
  private lastPressAt = -10;
  private playAt = -1;
  private lastRot = { x: 0, y: 0, z: 0, w: 1 };

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.update());
  }

  // ---------- startup ----------

  private start(): void {
    this.printCtl = this.printCtl || this.find(LastPrintPartController.getTypeName());
    this.measure = this.measure || this.find(LastPrintMeasureController.getTypeName());
    this.printUI = this.printUI || this.find(LastPrintPrintUI.getTypeName());
    this.stepCard = this.stepCard || this.find(LastPrintStepCardUI.getTypeName());
    this.measureUI = this.measureUI || this.find(LastPrintMeasureUI.getTypeName());
    const missing = ['printCtl', 'measure', 'printUI', 'stepCard', 'measureUI'].filter(k => !(this as any)[k]);
    if (missing.length) {
      print(`${LOG} main: missing ${missing.join(', ')} — check the scene under LastPrint`);
      return;
    }
    this.audio = new LastPrintAudio(this.getSceneObject(), this.sfxVolume);

    this.printCtl.onReleased.add(p => this.released(p));
    this.printUI.onLayer.add(l => { if (this.press('layer ' + l)) this.setLayer(l); });
    this.printUI.onTurn.add(() => { if (this.press('turn')) this.turn(); });
    this.printUI.onZoom.add(() => { if (this.press('zoom')) this.zoom(); });
    this.printUI.onClear.add(() => { if (this.press('clear')) { this.audio?.play('click'); this.measure.clear(); } });
    this.stepCard.onDone.add(() => { if (this.press('done')) this.done(); });
    this.stepCard.onReplay.add(() => { if (this.press('replay')) this.replay(); });
    this.stepCard.onBack.add(() => { if (this.press('back')) this.back(); });
    this.measure.onPinsChanged.add(n => { this.session.setPins(n === 1 ? 1 : 0); if (n === 1) this.audio?.play('tick'); this.refresh(); });
    this.measure.onMeasured.add(m => this.measured(m));
    this.measure.onCleared.add(() => { this.session.clearMeasurements(); this.refresh(); });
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
    this.printCtl.snapToCentre(() => this.refresh());
    this.refresh();
  }

  private setLayer(l: Layer): void {
    if (!this.session.isPlaced()) return;
    this.audio?.play('click');
    this.session.setLayer(l);
    this.printCtl.setLayer(l);
    this.refresh();
  }

  private turn(): void {
    if (!this.session.isPlaced()) return;
    this.audio?.play('click');
    this.session.setRotation(this.printCtl.getRotation());
    const q = this.session.turn90();
    this.lastRot = q;
    this.printCtl.rotateTo(q);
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
    if (!this.session.isPlaced() || !g.card().canDone) return;
    const fromIntro = g.phase() === 'intro';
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

  private measured(m: Measurement): void {
    this.session.addMeasurement(m.a, m.b, this.measure.maxPinned);
    const ms = this.session.measurements();
    const color = this.session.label(ms[ms.length - 1]).color;
    this.audio?.play(color === 'red' || color === 'amber' ? 'warn' : color === 'green' ? 'ok' : 'tick');
    this.refresh();
  }

  private update(): void {
    if (!this.ready) return;
    if (this.playAt >= 0 && getTime() >= this.playAt) {
      this.playAt = -1;
      this.printCtl.playRemoval(this.session.guide.currentTrees());
    }
    // two-hand rotate changes the print's turn: the verdicts follow it
    const q = this.printCtl.getRotation();
    const d = Math.abs(q.x * this.lastRot.x + q.y * this.lastRot.y + q.z * this.lastRot.z + q.w * this.lastRot.w);
    if (d < 0.9999999) {
      this.lastRot = q;
      this.session.setRotation(q);
      if (this.session.measurements().length) this.refreshLabels();
    }
    // the side UI sits around a stage at least stageHalfCm big: the part itself is only about 3 cm,
    // so hugging it would pile the buttons, card and assistant line on top of each other
    const half = this.printCtl.halfExtentsCm();
    const lay = new vec3(Math.max(half.x, this.stageHalfCm.x), Math.max(half.y, this.stageHalfCm.y), half.z);
    this.printUI.setLayout(lay, this.stepCard.rightEdgeCm(lay.x));
    this.stepCard.setLayout(lay.x);
  }

  // ---------- views ----------

  private refresh(): void {
    if (!this.ready) return;
    const g = this.session.guide;
    const placed = this.session.isPlaced();
    this.printUI.setMode({ placed, zoomed: this.session.isZoomed(), layer: this.session.getLayer(), measurements: this.session.measurements().length });
    this.printUI.setAssistant(this.session.assistant());
    this.stepCard.show(placed);
    // before the pull: only the small print and the hint (the wall-spot stand-in comes with the rest)
    this.measure.getSceneObject().enabled = placed;
    this.stepCard.setCard(g.card());
    this.printCtl.setSupportsState(g.phase() === 'step' ? g.currentTrees() : [], g.removedTrees());
    this.refreshLabels();
    const c = g.card();
    print(`${LOG} state placed=${placed} scale=${this.session.displayScale()} layer=${this.session.getLayer()} ` +
      `guide=${g.phase()} card="${c.title}" removed=[${g.removedTrees().join(',')}] assistant="${this.session.assistant()}"`);
  }

  private refreshLabels(): void {
    const ms = this.session.measurements();
    const items = ms.map(m => {
      const l = this.session.label(m);
      const mid = new vec3((m.a.x + m.b.x) / 2, (m.a.y + m.b.y) / 2, (m.a.z + m.b.z) / 2);
      return { midpoint: mid, lengthText: l.lengthText, verdictText: l.verdictText, color: l.color };
    });
    this.measureUI.setLabels(items);
    if (items.length) {
      print(`${LOG} verdicts ${items.map(i => `${i.lengthText} -> ${i.color}: "${i.verdictText}"`).join(' | ')}`);
    }
  }
}
