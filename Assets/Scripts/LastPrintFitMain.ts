// LastPrintFitMain - on the authored PreviewFit root. Thin orchestrator over core/fitSession.ts.
// Owns: wiring between the shelf (LastPrintShelfController), the two wall niches (measure
//   controllers + labels), and the fit UI; pushes the badge, assistant line and verdict labels;
//   plays the sound cues; shows a ghost of the model inside each measured niche (LastPrintFitGhost).
//   Verdicts only at true size (core decides). The fit is checked in the model's use position
//   (upright, back to the wall), which is how it goes into a niche: turning it to look at it
//   never changes whether it fits.
// Emits: onHome (LastPrintApp switches modes).
// Must not: build UI, or keep state outside FitSession.
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { LastPrintShelfController } from './LastPrintShelfController';
import { LastPrintMeasureController, Measurement } from './LastPrintMeasureController';
import { LastPrintMeasureUI } from './LastPrintMeasureUI';
import { LastPrintFitUI } from './LastPrintFitUI';
import { LastPrintAudio } from './LastPrintAudio';
import { LastPrintFitGhost } from './LastPrintFitGhost';
import { LastPrintScanFx } from './LastPrintScanFx';
import { FitSession, FitMeasure } from './core/fitSession';
import { SHELF_SIZE_MM } from './core/shelf';

const LOG = '[LastPrint] fit:';

type Item = FitMeasure & { midpoint: vec3; wa: vec3; wb: vec3 };
type Niche = { measure: LastPrintMeasureController; labels: LastPrintMeasureUI; items: Item[]; ghost: LastPrintFitGhost | null };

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
  private readonly guideEvent = new Event<void>();
  /** "Print it → Support guide" after a green fit (LastPrintApp opens the guide). */
  readonly onOpenGuide: PublicApi<void> = this.guideEvent.publicApi();

  private session = new FitSession(SHELF_SIZE_MM);
  private audio: LastPrintAudio | null = null;
  private settle: AudioComponent | null = null;
  private niches: Niche[] = [];
  private lastPressAt = -10;
  private lastKey = '';
  private wasTrue = true;
  private scan: LastPrintScanFx | null = null;
  private scanPending = true;

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.update());
    // the simulated scan plays each time Preview & Fit opens
    this.createEvent('OnEnableEvent').bind(() => { this.scanPending = true; });
    this.createEvent('OnDisableEvent').bind(() => this.scan?.stop());
  }

  private start(): void {
    this.audio = new LastPrintAudio(this.getSceneObject(), this.sfxVolume);
    this.settle = this.makeSettleCue();
    const mat = requireAsset('../Materials/MeshKitMat.mat') as Material;
    this.scan = new LastPrintScanFx(this.getSceneObject(), 'FitScan', mat);
    const spec = {
      mesh: this.shelf.modelMesh(), edges: this.shelf.edgeMesh(), trueScale: this.shelf.trueScale(),
      baseCentre: this.shelf.meshBaseCentre(),
      sizeCm: new vec3(SHELF_SIZE_MM.w / 10, SHELF_SIZE_MM.h / 10, SHELF_SIZE_MM.d / 10),
    };
    const ghost = (m: LastPrintMeasureController, name: string) => new LastPrintFitGhost(m.getSceneObject(), name, mat, spec);
    this.niches = [
      { measure: this.nicheA, labels: this.nicheALabels, items: [], ghost: ghost(this.nicheA, 'FitAGhost') },
      { measure: this.nicheB, labels: this.nicheBLabels, items: [], ghost: ghost(this.nicheB, 'FitBGhost') },
    ];
    for (const n of this.niches) {
      n.measure.onPinsChanged.add(p => { this.session.setPins(p === 1 ? 1 : 0); if (p === 1) this.audio?.play('tick'); this.refresh(); });
      n.measure.onMeasured.add(m => this.measured(n, m));
    }
    this.fitUI.onTrueSize.add(() => { if (this.press('true size')) this.trueSize(); });
    this.fitUI.onClear.add(() => { if (this.press('clear')) this.clear(); });
    this.fitUI.onHome.add(() => { if (this.press('home')) { this.audio?.play('click'); this.homeEvent.invoke(); } });
    this.fitUI.onPrintIt.add(() => { if (this.press('print it')) { this.audio?.play('click'); this.guideEvent.invoke(); } });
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
    this.shelf.trueSize(() => { this.playSettle(); this.refresh(); });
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
    // a pinch that just measured also enables Clear: the hand pulling back through it is not a press
    this.lastPressAt = getTime();
    this.shelf.hideRingHint(); // moved on to measuring: the turn hint has done its job
    n.items.push({ a, b, midpoint: m.midpoint, wa: m.a, wb: m.b });
    while (n.items.length > n.measure.maxPinned) n.items.shift();
    this.session.addMeasurement(a, b);
    const l = this.session.label({ a, b });
    // distinct tones: fit (FitOk) vs too wide / tight (FitWarn); a plain tick when not at true size
    this.audio?.play(l.color === 'red' || l.color === 'amber' ? 'warn' : l.color === 'green' ? 'ok' : 'tick');
    this.refresh();
  }

  private update(): void {
    if (!this.audio) return;
    if (this.scanPending && this.scan) {
      // over the shelf as shown: its root sits at the base, so the centre is half its height up
      this.scanPending = false;
      const b = this.shelf.boundsCm();
      this.scan.play(this.shelf.getTransform().getWorldPosition().add(new vec3(0, b.y / 2, 0)), b.uniformScale(0.5));
    }
    this.scan?.update();
    this.session.setZoom(this.shelf.getZoom());
    // refresh the text and ghosts when what they say changes (zoom %)
    if (this.session.badge().text !== this.lastKey) this.refresh();
    const t = this.session.isTrueSize();
    if (t !== this.wasTrue) {
      print(`${LOG} ${t ? 'true size' : 'zoomed ' + Math.round(this.session.getZoom() * 100) + '%'}`);
      this.wasTrue = t;
    }
  }

  /** A soft two-note settle chime for True size (fit mode only, so the guide's cues are untouched). */
  private makeSettleCue(): AudioComponent | null {
    const so = global.scene.createSceneObject('Sfx_trueSize');
    so.setParent(this.getSceneObject());
    const a = so.createComponent('Component.AudioComponent') as AudioComponent;
    a.audioTrack = requireAsset('../GeneratedSFX/TrueSizeSettle.wav') as AudioTrackAsset;
    a.volume = this.sfxVolume;
    try { a.playbackMode = Audio.PlaybackMode.LowLatency; } catch (e) { /* not supported in this preview */ }
    return a;
  }

  private playSettle(): void {
    if (!this.settle || this.sfxVolume <= 0) return;
    try {
      if (this.settle.isPlaying()) this.settle.stop(false);
      this.settle.play(1);
    } catch (e) {
      print('[LastPrint] audio: ' + e);
    }
  }

  private refresh(): void {
    if (!this.audio) return;
    const b = this.session.badge();
    this.lastKey = b.text;
    this.fitUI.setMode({ badgeText: b.text, badgeColor: b.color, measurements: this.session.measurements().length });
    this.fitUI.setAssistant(this.session.assistant());
    let green = false;
    for (const n of this.niches) {
      for (const it of n.items) if (this.session.label(it).color === 'green') green = true;
      n.labels.setLabels(n.items.map(it => {
        const l = this.session.label(it);
        return { midpoint: it.midpoint, lengthText: l.lengthText, verdictText: l.verdictText, color: l.color };
      }));
      // the ghost answers for the latest measurement in this niche (true size only)
      const last = n.items[n.items.length - 1];
      const l = last ? this.session.label(last) : null;
      if (n.ghost) {
        if (last && l && l.color !== 'none') n.ghost.show(last.wa, last.wb, n.measure.spotFloorWorld(), l.color);
        else n.ghost.hide();
      }
    }
    this.fitUI.setPrintIt(green);
  }
}
