// LastPrintMain - on the authored LastPrint root. Thin orchestrator over core/session.ts.
// Owns: wiring between the shelf, the active print, the wall-panel measure, and the three UI views;
//   pushes the assistant line, size/scale text, verdict labels and support steps; plays cues.
// @inputs: typed refs to the controllers and UI modules (optional; discovered under this root when
//   not wired), sfx volume, marker fan radius.
// Must not: build geometry or UI itself, or keep state outside PrintSession.
import { LastPrintShelfController } from './LastPrintShelfController';
import { LastPrintPrintController } from './LastPrintPrintController';
import { LastPrintMeasureController, Measurement } from './LastPrintMeasureController';
import { LastPrintPrintUI } from './LastPrintPrintUI';
import { LastPrintShelfUI } from './LastPrintShelfUI';
import { LastPrintMeasureUI } from './LastPrintMeasureUI';
import { LastPrintSupportMarkersUI, MarkerSpec } from './LastPrintSupportMarkersUI';
import { LastPrintAudio } from './LastPrintAudio';
import { PrintSession } from './core/session';
import { sliderToScale, scaleToSlider } from './core/handling';
import { fanMarkers } from './core/markers';

const LOG = '[LastPrint]';

@component
export class LastPrintMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">The Last Print – print assistant</span>')
  @ui.separator
  @ui.group_start('References')
  @input @allowUndefined @hint('Shelf of prints') shelf: LastPrintShelfController;
  @input @allowUndefined @hint('The print brought out at 1:1') printCtl: LastPrintPrintController;
  @input @allowUndefined @hint('Wall-panel spot stand-in and measuring') measure: LastPrintMeasureController;
  @input @allowUndefined @hint('Assistant line, size and controls by the print') printUI: LastPrintPrintUI;
  @input @allowUndefined @hint('Names under the shelf prints') shelfUI: LastPrintShelfUI;
  @input @allowUndefined @hint('Verdict labels by the measure lines') measureUI: LastPrintMeasureUI;
  @input @allowUndefined @hint('Numbered support markers') markersUI: LastPrintSupportMarkersUI;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Sound cue volume (0 = silent)')
  @widget(new SliderWidget(0, 1, 0.05))
  sfxVolume: number = 0.7;

  @input
  @hint('Radius of the support-marker fan around the part (cm)')
  @widget(new SliderWidget(6, 14, 0.5))
  markerRadiusCm: number = 7.5;

  @input
  @hint("Ignore a second press this soon after the last one (s): a hand pulling back through a button that just appeared is not a press")
  @widget(new SliderWidget(0, 1.5, 0.05))
  pressSettleSecs: number = 0.6;
  @ui.group_end

  private session = new PrintSession();
  private audio: LastPrintAudio | null = null;
  private markerLocal: Record<string, vec3> = {};
  private ready = false;
  private lastPressAt = -10;

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.watchRotation());
  }

  // ---------- startup ----------

  private start(): void {
    this.shelf = this.shelf || this.find(LastPrintShelfController.getTypeName());
    this.printCtl = this.printCtl || this.find(LastPrintPrintController.getTypeName());
    this.measure = this.measure || this.find(LastPrintMeasureController.getTypeName());
    this.printUI = this.printUI || this.find(LastPrintPrintUI.getTypeName());
    this.shelfUI = this.shelfUI || this.find(LastPrintShelfUI.getTypeName());
    this.measureUI = this.measureUI || this.find(LastPrintMeasureUI.getTypeName());
    this.markersUI = this.markersUI || this.find(LastPrintSupportMarkersUI.getTypeName());
    const missing = ['shelf', 'printCtl', 'measure', 'printUI', 'shelfUI', 'measureUI', 'markersUI']
      .filter(k => !(this as any)[k]);
    if (missing.length) {
      print(`${LOG} main: missing ${missing.join(', ')} — check the scene under LastPrint`);
      return;
    }
    this.audio = new LastPrintAudio(this.getSceneObject(), this.sfxVolume);

    this.shelfUI.setItems(this.shelf.itemInfo(), 26);
    this.shelf.onPick.add(id => { if (this.press('pick ' + id)) this.pick(id); });
    this.printUI.onTurn.add(() => { if (this.press('turn')) this.turn(); });
    this.printUI.onScale.add(v => this.scaleTo(v));
    this.printUI.onScaleReleased.add(() => {
      if (this.session.getScale() === 1) this.printUI.setSliderValue(0.5);
    });
    this.printUI.onRemoveSupports.add(() => { if (this.press('remove supports')) this.startSupports(); });
    this.printUI.onBack.add(() => { if (this.press('back')) this.back(); });
    this.printUI.onDone.add(() => { if (this.press('done')) this.endSupports(); });
    this.printUI.onClear.add(() => { if (this.press('clear')) { this.audio?.play('click'); this.measure.clear(); } });
    this.markersUI.onMarker.add(id => { if (this.press('marker ' + id)) this.markerPinched(id); });
    this.measure.onPinsChanged.add(n => { this.session.setPins(n === 1 ? 1 : 0); if (n === 1) this.audio?.play('tick'); this.refresh(); });
    this.measure.onMeasured.add(m => this.measured(m));
    this.measure.onCleared.add(() => { this.session.clearMeasurements(); this.refresh(); });
    this.ready = true;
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

  private pick(id: string): void {
    if (!this.session.pick(id)) return;
    this.audio?.play('click');
    this.markersUI.show(false);
    this.printCtl.show(id);
    this.shelf.setOut(id);
    this.printUI.setSliderValue(0.5);
    this.refresh();
  }

  private turn(): void {
    if (!this.session.current() || this.session.isSupportsMode()) return;
    this.audio?.play('click');
    this.printCtl.setRotation(this.session.turn90());
    this.refresh();
  }

  private scaleTo(v: number): void {
    if (!this.session.current() || this.session.isSupportsMode()) return;
    // the slider reappears under the hand that just pressed Done / Remove: a sweep through it is not a drag
    if (getTime() - this.lastPressAt < this.pressSettleSecs) {
      this.printUI.setSliderValue(scaleToSlider(this.session.getScale()));
      return;
    }
    const s = sliderToScale(v);
    if (s === this.session.getScale()) return;
    this.session.setScale(s);
    this.printCtl.setScale(s);
    this.refresh();
  }

  private measured(m: Measurement): void {
    this.session.addMeasurement(m.a, m.b, this.measure.maxPinned);
    const ms = this.session.measurements();
    const color = this.session.label(ms[ms.length - 1]).color;
    this.audio?.play(color === 'red' || color === 'amber' ? 'warn' : color === 'green' ? 'ok' : 'tick');
    this.refresh();
  }

  private startSupports(): void {
    if (!this.session.canRemoveSupports()) return;
    this.audio?.play('click');
    this.session.startSupports();
    this.printCtl.setSupportMode(true);
    this.shelf.setVisible(false); // nothing to pick mid-way, and it sat under the bottom markers
    this.printUI.setSliderValue(scaleToSlider(1));
    const p = this.session.current()!;
    const centre = { x: 0, y: p.sizeMm.h / 20 };
    const fan = fanMarkers(p.supports.map(s => ({ x: s.pos.x, y: s.pos.y })), centre, this.markerRadiusCm, 4);
    const front = p.sizeMm.d / 10 + 1;
    const specs: MarkerSpec[] = p.supports.map((s, i) => {
      const local = this.printCtl.rootLocal({ x: fan[i].x, y: fan[i].y, z: front });
      this.markerLocal[s.id] = local;
      return { id: s.id, number: s.order, localPos: local };
    });
    this.markersUI.show(true);
    this.markersUI.setMarkers(specs, p.fragile ? p.fragile.note : 'Careful',
      // the careful note sits above the part's left edge: leaders fan out below, the verdict sits to the right
      this.printCtl.rootLocal({ x: -3.5, y: p.sizeMm.h / 10 + 0.9, z: front }), this.markerRadiusCm + 5.4,
      this.printCtl.rootLocal({ x: centre.x, y: centre.y, z: front }));
    this.refresh();
  }

  private markerPinched(id: string): void {
    const cur = this.session.currentSupport();
    if (!cur || cur.id !== id) {
      print(`${LOG} main: marker ${id} is not the current step (${cur ? cur.id : 'done'})`);
      return;
    }
    this.session.removeCurrent();
    this.audio?.play(this.session.supportsDone() ? 'ok' : 'snip');
    this.refresh();
  }

  private back(): void {
    if (!this.session.isSupportsMode()) return;
    this.audio?.play('click');
    this.session.back();
    this.refresh();
  }

  private endSupports(): void {
    this.audio?.play('click');
    this.session.endSupports();
    this.printCtl.setSupportMode(false);
    this.shelf.setVisible(true);
    this.markersUI.show(false);
    this.refresh();
  }

  /** Two-hand rotate (or grab) can turn the print: keep the verdicts honest. */
  private watchRotation(): void {
    if (!this.ready || !this.session.current() || this.session.isSupportsMode()) return;
    const q = this.printCtl.getRotation();
    const s = this.session.getRotation();
    const dot = Math.abs(q.x * s.x + q.y * s.y + q.z * s.z + q.w * s.w);
    if (dot < 0.99999) {
      this.session.setRotation(q);
      this.refreshLabels();
    }
  }

  // ---------- views ----------

  private refresh(): void {
    if (!this.ready) return;
    const st = this.session.assistantState();
    const supports = this.session.isSupportsMode();
    this.printUI.setMode({ printOut: st.printOut, isDemo: st.isDemo, supportsMode: supports, measurements: st.measurements });
    this.printUI.setAssistant(this.session.assistant());
    this.printUI.setSizeText(this.session.sizeText());
    this.printUI.setScaleText(this.session.scaleText());
    // lay the UI out around at least the print's 100 % upright size, so scaling down or turning
    // it never pulls the controls in over the size label or the assistant line
    const cur0 = this.session.current();
    const halfH = Math.max(this.printCtl.halfHeightCm(), cur0 ? cur0.sizeMm.h / 20 : 0);
    const halfW = Math.max(this.printCtl.halfWidthCm(), cur0 ? cur0.sizeMm.w / 20 : 0);
    if (supports) {
      this.printUI.setLayout(halfH, this.markerRadiusCm - 2, this.markerRadiusCm + 3.2, -1);
      const cur = this.session.currentSupport();
      const removed = this.session.removedSupports();
      this.printCtl.setSupportState(cur ? cur.id : null, removed, this.markerLocal);
      this.markersUI.setState(cur ? cur.id : null, removed, cur ? cur.howTo : '');
    } else {
      this.printUI.setLayout(halfH, halfW, halfH + 2.6);
    }
    this.refreshLabels();
    print(`${LOG} state print=${this.session.current() ? this.session.current()!.id : 'none'} ` +
      `scale=${this.session.scaleText()} size="${this.session.sizeText()}" supports=${supports} ` +
      `step=${this.session.step()} removed=[${this.session.removedSupports().join(',')}] ` +
      `assistant="${this.session.assistant()}"`);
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
