// LastPrintFitMain - on the authored PreviewFit root. Thin orchestrator over core/fitSession.ts.
// Owns: wiring between the shelf (LastPrintShelfController), the two wall niches (measure
//   controllers + labels), and the fit UI; pushes the badge, assistant line and verdict labels;
//   plays the sound cues. Verdicts only at true size (core decides).
// Emits: onHome (LastPrintApp switches modes).
// Must not: build geometry or UI, or keep state outside FitSession.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { LastPrintShelfController } from './LastPrintShelfController';
import { LastPrintMeasureController, Measurement } from './LastPrintMeasureController';
import { LastPrintMeasureUI } from './LastPrintMeasureUI';
import { LastPrintFitUI } from './LastPrintFitUI';
import { LastPrintAudio } from './LastPrintAudio';
import { FitSession, FitMeasure } from './core/fitSession';
import { SHELF_SIZE_MM } from './core/shelf';

const LOG = '[LastPrint] fit:';

type Niche = { measure: LastPrintMeasureController; labels: LastPrintMeasureUI; items: (FitMeasure & { midpoint: vec3 })[] };

@component
export class LastPrintFitMain extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Preview & Fit – your model at real size, and does it fit?</span>')
  @ui.separator
  @ui.group_start('References')
  @input @hint('The model and its handles') shelf: LastPrintShelfController;
  @input @hint('Badge, True size, Home') fitUI: LastPrintFitUI;
  @input @hint('Wall niche A (a little too narrow)') nicheA: LastPrintMeasureController;
  @input @hint('Labels for niche A') nicheALabels: LastPrintMeasureUI;
  @input @hint('Wall niche B (fits)') nicheB: LastPrintMeasureController;
  @input @hint('Labels for niche B') nicheBLabels: LastPrintMeasureUI;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Sound cue volume (0 = silent)')
  @widget(new SliderWidget(0, 1, 0.05))
  sfxVolume: number = 0.7;

  @input
  @hint('Ignore a second press this soon after the last one (s)')
  @widget(new SliderWidget(0, 1.5, 0.05))
  pressSettleSecs: number = 0.6;
  @ui.group_end

  private readonly homeEvent = new Event<void>();
  readonly onHome: PublicApi<void> = this.homeEvent.publicApi();

  private session = new FitSession(SHELF_SIZE_MM);
  private audio: LastPrintAudio | null = null;
  private niches: Niche[] = [];
  private lastPressAt = -10;
  private lastKey = '';
  private wasTrue = true;

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.update());
  }

  private start(): void {
    this.audio = new LastPrintAudio(this.getSceneObject(), this.sfxVolume);
    this.niches = [
      { measure: this.nicheA, labels: this.nicheALabels, items: [] },
      { measure: this.nicheB, labels: this.nicheBLabels, items: [] },
    ];
    for (const n of this.niches) {
      n.measure.onPinsChanged.add(p => { this.session.setPins(p === 1 ? 1 : 0); if (p === 1) this.audio?.play('tick'); this.refresh(); });
      n.measure.onMeasured.add(m => this.measured(n, m));
    }
    this.fitUI.onTrueSize.add(() => { if (this.press('true size')) this.trueSize(); });
    this.fitUI.onClear.add(() => { if (this.press('clear')) this.clear(); });
    this.fitUI.onHome.add(() => { if (this.press('home')) { this.audio?.play('click'); this.homeEvent.invoke(); } });
    this.refresh();
    print(`${LOG} ready`);
  }

  private press(what: string): boolean {
    const t = getTime();
    if (t - this.lastPressAt < this.pressSettleSecs) return false;
    this.lastPressAt = t;
    print(`${LOG} ${what}`);
    return true;
  }

  private trueSize(): void {
    this.audio?.play('click');
    this.shelf.trueSize(() => { this.audio?.play('ok'); this.refresh(); });
  }

  private clear(): void {
    this.audio?.play('click');
    for (const n of this.niches) { n.measure.clear(); n.items = []; }
    this.session.clearMeasurements();
    this.refresh();
  }

  private measured(n: Niche, m: Measurement): void {
    const a = { x: m.a.x, y: m.a.y, z: m.a.z };
    const b = { x: m.b.x, y: m.b.y, z: m.b.z };
    n.items.push({ a, b, midpoint: m.midpoint });
    while (n.items.length > n.measure.maxPinned) n.items.shift();
    this.session.addMeasurement(a, b);
    const l = this.session.label({ a, b });
    this.audio?.play(l.color === 'red' || l.color === 'amber' ? 'warn' : l.color === 'green' ? 'ok' : 'tick');
    this.refresh();
  }

  private update(): void {
    if (!this.audio) return;
    this.session.setZoom(this.shelf.getZoom());
    this.session.setRotation(this.shelf.getRotation());
    // refresh the text when what it says changes (zoom % or rotation-dependent verdicts)
    const q = this.session.getRotation();
    const key = `${this.session.badge().text}|${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`;
    if (key !== this.lastKey) this.refresh();
    const t = this.session.isTrueSize();
    if (t !== this.wasTrue) {
      print(`${LOG} ${t ? 'true size' : 'zoomed ' + Math.round(this.session.getZoom() * 100) + '%'}`);
      this.wasTrue = t;
    }
  }

  private refresh(): void {
    if (!this.audio) return;
    const q = this.session.getRotation();
    const b = this.session.badge();
    this.lastKey = `${b.text}|${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`;
    this.fitUI.setMode({ badgeText: b.text, badgeColor: b.color, measurements: this.session.measurements().length });
    this.fitUI.setAssistant(this.session.assistant());
    for (const n of this.niches) {
      n.labels.setLabels(n.items.map(it => {
        const l = this.session.label(it);
        return { midpoint: it.midpoint, lengthText: l.lengthText, verdictText: l.verdictText, color: l.color };
      }));
    }
  }
}
