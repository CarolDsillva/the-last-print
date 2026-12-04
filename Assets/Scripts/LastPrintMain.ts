// The Last Print - entry script. @component on LastPrintRoot.
// Owns: the single core Loop (over LastPrintPersistentKV), Preview-local verdict state, routing of
// UI / voice / controller events to Loop.adjustToFit/advance/tag/makeNext/reset, and pushing state
// to controllers and UI modules via LastPrintStageRules. Exposes readable runtime state for LEAF.
// Expects @inputs: the five UI modules, five controllers (voice optional), resetOnLaunch, enableVoice.
// Must not: create UI text, import UIKit, fork core logic, or touch siblings inside onAwake.
// Size reason: ~400 lines because it also carries the LEAF-readable getters and test hooks
// (getDebugState, measureAt, pinchCurrentMarker, chooseTag) required by the done-criteria tests.
import { Loop, type LoopState, type Tag } from './core/loop';
import { getTwin } from './core/twin';
import { fitVerdict, type FitKind } from './core/fit';
import { LastPrintPersistentKV } from './LastPrintPersistentKV';
import {
  stripModel, hookStateFor, transitionLog, TAG_LABELS, STOP_PRINT_STATUS,
  type StripAction, type StripModel, type VoiceCommand,
} from './LastPrintStageRules';
import { LP_LOG } from './LastPrintSceneContracts';
import { LastPrintStageStripUI } from './LastPrintStageStripUI';
import { LastPrintVerdictUI } from './LastPrintVerdictUI';
import { LastPrintFixCardUI } from './LastPrintFixCardUI';
import { LastPrintSupportMarkersUI } from './LastPrintSupportMarkersUI';
import { LastPrintFitTestUI } from './LastPrintFitTestUI';
import { LastPrintTwinController } from './LastPrintTwinController';
import { LastPrintMeasureController } from './LastPrintMeasureController';
import { LastPrintFirstLayerController } from './LastPrintFirstLayerController';
import { LastPrintSupportsController } from './LastPrintSupportsController';
import { LastPrintAudioController } from './LastPrintAudioController';
import { LastPrintVoiceController } from './LastPrintVoiceController';

const INTERFACE_ID = 'hook-opening';

@component
export class LastPrintMain extends BaseScriptComponent {
  @input
  @hint('Start every launch at v0 / Preview (deterministic preview + LEAF). Off = restore saved loop.')
  resetOnLaunch: boolean = true;

  @input
  @hint('Listen for next / back / too tight / too loose / misaligned (fails soft without ASR)')
  enableVoice: boolean = true;

  @input
  @hint('Wireframe every collider in the scene (diagnosis only)')
  debugColliders: boolean = false;

  @input stageStrip!: LastPrintStageStripUI;
  @input verdictUI!: LastPrintVerdictUI;
  @input fixCardUI!: LastPrintFixCardUI;
  @input markersUI!: LastPrintSupportMarkersUI;
  @input fitTestUI!: LastPrintFitTestUI;

  @input twin!: LastPrintTwinController;
  @input measure!: LastPrintMeasureController;
  @input firstLayer!: LastPrintFirstLayerController;
  @input supports!: LastPrintSupportsController;
  @input audio!: LastPrintAudioController;
  @input
  @allowUndefined
  voice: LastPrintVoiceController;

  private loop: Loop;
  private started = false;
  private wired = false;

  // Preview-local (not persisted): verdict from the last two edge points.
  private lastGapMm: number | null = null;
  private verdictKind: FitKind | null = null;
  private verdictText = '';
  private tagChosen: Tag | null = null;
  private pinnedSuggestion = '';
  private fixStatus: string | null = null;
  private lastStrip: StripModel | null = null;

  onAwake(): void {
    this.loop = new Loop(new LastPrintPersistentKV());
    const missing: string[] = [];
    if (!this.stageStrip) missing.push('stageStrip');
    if (!this.verdictUI) missing.push('verdictUI');
    if (!this.fixCardUI) missing.push('fixCardUI');
    if (!this.markersUI) missing.push('markersUI');
    if (!this.fitTestUI) missing.push('fitTestUI');
    if (!this.twin) missing.push('twin');
    if (!this.measure) missing.push('measure');
    if (!this.firstLayer) missing.push('firstLayer');
    if (!this.supports) missing.push('supports');
    if (!this.audio) missing.push('audio');
    if (missing.length > 0) {
      print(`${LP_LOG} ERROR required @input not wired: ${missing.join(', ')}. Check bootstrap wiring.`);
      return;
    }
    this.wired = true;
    this.createEvent('OnStartEvent').bind(() => this.onStart());
  }

  private onStart(): void {
    if (this.debugColliders) {
      for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
        this.setColliderDebugAll(global.scene.getRootObject(i), true);
      }
    }
    if (this.resetOnLaunch) this.loop.reset();

    this.stageStrip.onAction.add((e) => this.handleAction(e.action));
    this.stageStrip.onBack.add(() => this.handleBack());
    this.fixCardUI.onContinue.add(() => this.handleAction('continue'));
    this.fixCardUI.onStopPrint.add(() => this.handleStopPrint());
    this.markersUI.onMarkerPinched.add((e) => this.handleMarkerPinched(e.id));
    this.fitTestUI.onHookPinched.add(() => this.handleHookPinched());
    this.fitTestUI.onTagChosen.add((e) => this.handleTag(e.tag));
    this.measure.onPointPlaced.add(() => this.audio.playTick());
    this.measure.onGapMeasured.add((e) => this.handleGap(e.gapMm, e.readoutPos));
    this.measure.onCleared.add(() => this.verdictUI.hideGapReadout());
    this.supports.onSequenceChanged.add((e) => {
      if (e.action === 'next') this.audio.playSnip();
      this.refreshStrip();
    });
    if (this.voice && this.enableVoice) {
      this.voice.onCommand.add((e) => this.handleVoice(e.cmd));
      this.voice.startListening();
    }

    this.started = true;
    this.applyStage(this.loop.state(), true);
  }

  // ---------------------------------------------------------------- routing

  /** Strip / fix-card actions. Public so LEAF scenarios can drive the loop directly. */
  handleAction(action: StripAction): void {
    if (!this.started) return;
    const s = this.loop.state();
    this.audio.playClick();
    switch (action) {
      case 'adjustToFit':
        if (s.stage !== 'preview' || s.version !== 'v0') return;
        this.applyStage(this.loop.adjustToFit(), false);
        return;
      case 'printIt':
        if (s.stage !== 'preview') return;
        this.applyStage(this.loop.advance(), true);
        return;
      case 'continue':
        if (s.stage !== 'firstLayer') return;
        this.applyStage(this.loop.advance(), true);
        return;
      case 'done':
        if (s.stage !== 'supports' || !this.supports.isDone()) return;
        this.applyStage(this.loop.advance(), true);
        return;
      case 'makeV2':
        if (s.stage !== 'fitTest' || this.tagChosen === null) return;
        this.clearPreviewVerdict();
        this.applyStage(this.loop.makeNext(), true);
        return;
      case 'resetLoop':
        this.resetAll();
        return;
    }
  }

  handleBack(): void {
    if (!this.started) return;
    if (this.loop.state().stage !== 'supports') return;
    this.audio.playClick();
    this.supports.back();
  }

  handleVoice(cmd: VoiceCommand): void {
    if (!this.started) return;
    const stage = this.loop.state().stage;
    print(`${LP_LOG} voice=${cmd}`);
    if (stage === 'supports') {
      if (cmd === 'next') this.advanceSupport();
      else if (cmd === 'back') this.handleBack();
      return;
    }
    if (stage === 'fitTest' && (cmd === 'tooTight' || cmd === 'tooLoose' || cmd === 'misaligned')) {
      this.handleTag(cmd);
    }
  }

  private handleStopPrint(): void {
    if (!this.started || this.loop.state().stage !== 'firstLayer') return;
    this.audio.playClick();
    this.fixStatus = STOP_PRINT_STATUS;
    this.fixCardUI.setStatus(this.fixStatus);
    print(`${LP_LOG} stopPrint`);
  }

  private handleMarkerPinched(id: string): void {
    if (!this.started || this.loop.state().stage !== 'supports') return;
    if (id !== this.supports.getCurrentId()) return; // only the pulsing marker advances
    this.advanceSupport();
  }

  private advanceSupport(): void {
    if (this.supports.isDone()) return;
    this.supports.next();
  }

  private handleHookPinched(): void {
    if (!this.started || this.loop.state().stage !== 'fitTest' || this.tagChosen !== null) return;
    this.audio.playClick();
    this.fitTestUI.showTags();
  }

  private handleTag(t: Tag): void {
    if (!this.started || this.loop.state().stage !== 'fitTest' || this.tagChosen !== null) return;
    this.audio.playClick();
    const r = this.loop.tag(INTERFACE_ID, t);
    this.tagChosen = t;
    this.pinnedSuggestion = r.suggestion;
    this.fitTestUI.hideTags();
    this.fitTestUI.showPinnedTag(TAG_LABELS[t], r.suggestion);
    print(`${LP_LOG} tag=${t} suggestion="${r.suggestion}"`);
    print(transitionLog(r.state));
    this.refreshStrip();
  }

  private handleGap(gapMm: number, readoutPos: vec3): void {
    if (!this.started || this.loop.state().stage !== 'preview') return;
    this.lastGapMm = gapMm;
    this.verdictUI.showGapReadout(`${gapMm.toFixed(1)} mm`, readoutPos);
    this.evaluateVerdict(true);
  }

  // ---------------------------------------------------------------- state push

  /** Recompute the Preview verdict from the last gap with the current version + learned offset. */
  private evaluateVerdict(withSound: boolean): void {
    if (this.lastGapMm === null) {
      this.verdictKind = null;
      this.verdictText = '';
      this.verdictUI.hideVerdict();
      this.twin.setHookState('neutral');
      return;
    }
    const s = this.loop.state();
    const opening = getTwin(s.version).interfaces[0].nominalMm;
    const v = fitVerdict(opening, this.lastGapMm, s.learnedOffsetMm);
    this.verdictKind = v.kind;
    this.verdictText = v.text;
    this.verdictUI.showVerdict(v.text, v.kind);
    this.twin.setHookState(hookStateFor(v.kind));
    if (withSound) {
      if (v.kind === 'fits') this.audio.playFitOk();
      else this.audio.playFitWarn();
    }
    print(`${LP_LOG} verdict kind=${v.kind} text="${v.text}"`);
    this.refreshStrip();
  }

  private clearPreviewVerdict(): void {
    this.lastGapMm = null;
    this.verdictKind = null;
    this.verdictText = '';
  }

  private applyStage(s: LoopState, stageChanged: boolean): void {
    if (!this.started) return;
    print(transitionLog(s));
    this.twin.setVersion(s.version);
    this.twin.setGrabEnabled(s.stage === 'preview');
    this.measure.setActive(s.stage === 'preview');

    if (s.stage !== 'firstLayer') {
      this.firstLayer.hide();
      this.fixCardUI.hideFixCard();
      this.fixStatus = null;
    }
    if (s.stage !== 'supports') {
      this.markersUI.setVisible(false);
      this.markersUI.hideSummary();
    }
    if (s.stage !== 'fitTest') {
      this.fitTestUI.resetView();
      this.tagChosen = null;
      this.pinnedSuggestion = '';
    }
    this.supports.setProxyVisible(s.stage === 'supports' || s.stage === 'fitTest');

    switch (s.stage) {
      case 'preview':
        this.evaluateVerdict(false);
        break;
      case 'firstLayer': {
        this.verdictUI.hideVerdict();
        this.verdictUI.hideGapReadout();
        this.twin.setHookState('neutral');
        const flag = getTwin(s.version).firstLayer;
        this.firstLayer.show(flag);
        this.fixStatus = null;
        this.fixCardUI.showFixCard(flag.issue, flag.fix, this.firstLayer.getFixCardAnchorWorld());
        this.fixCardUI.setStatus(null);
        break;
      }
      case 'supports':
        this.verdictUI.hideVerdict();
        this.verdictUI.hideGapReadout();
        this.twin.setHookState('fragile');
        this.markersUI.setVisible(true);
        if (stageChanged) this.supports.begin(s.version);
        break;
      case 'fitTest':
        this.verdictUI.hideVerdict();
        this.verdictUI.hideGapReadout();
        this.twin.setHookState('neutral');
        if (stageChanged) {
          this.tagChosen = null;
          this.pinnedSuggestion = '';
          this.fitTestUI.resetView();
          this.fitTestUI.showHookTarget();
        }
        break;
    }
    this.refreshStrip();
  }

  private refreshStrip(): void {
    if (!this.started) return;
    const m = stripModel(this.loop.state(), {
      verdictKind: this.verdictKind,
      supportsDone: this.supports.isDone(),
      tagChosen: this.tagChosen !== null,
    });
    this.lastStrip = m;
    this.stageStrip.setStage(m.litStage);
    this.stageStrip.setPrimaryAction(m.primary, m.primaryEnabled);
    this.stageStrip.setSecondaryAction(m.secondary);
    this.stageStrip.setBackVisible(m.backVisible);
    this.stageStrip.setNote(m.note);
  }

  private resetAll(): void {
    this.clearPreviewVerdict();
    this.tagChosen = null;
    this.pinnedSuggestion = '';
    this.fixStatus = null;
    this.measure.clear();
    this.verdictUI.hideVerdict();
    this.verdictUI.hideGapReadout();
    this.supports.reset();
    this.fitTestUI.resetView();
    this.applyStage(this.loop.reset(), true);
  }

  // ---------------------------------------------------------------- LEAF-readable state

  getStage(): string { return this.loop ? this.loop.state().stage : ''; }
  getVersion(): string { return this.loop ? this.loop.state().version : ''; }
  getLearnedOffsetMm(): number { return this.loop ? this.loop.state().learnedOffsetMm : 0; }
  getLastGapMm(): number | null { return this.lastGapMm; }
  getVerdictText(): string { return this.verdictText; }
  getVerdictKind(): string { return this.verdictKind ?? ''; }
  getHookState(): string { return this.twin ? this.twin.getHookState() : ''; }
  getCurrentSupportId(): string | null { return this.supports ? this.supports.getCurrentId() : null; }
  getRemovedSupportIds(): string[] { return this.supports ? this.supports.getRemovedIds() : []; }
  getSupportsSummary(): string { return this.supports && this.supports.isDone() ? this.supports.getSummary() : ''; }
  getChosenTag(): string { return this.tagChosen ?? ''; }
  getPinnedSuggestion(): string { return this.pinnedSuggestion; }
  getFixStatus(): string { return this.fixStatus ?? ''; }
  getStripModel(): StripModel | null { return this.lastStrip; }
  isStarted(): boolean { return this.started; }

  /** One JSON snapshot of everything above, for LEAF assertions and log scraping. */
  getDebugState(): string {
    return JSON.stringify({
      stage: this.getStage(), version: this.getVersion(), learnedOffsetMm: this.getLearnedOffsetMm(),
      gapMm: this.lastGapMm, verdictKind: this.getVerdictKind(), verdictText: this.verdictText,
      hookState: this.getHookState(), currentSupportId: this.getCurrentSupportId(),
      removedSupportIds: this.getRemovedSupportIds(), supportsSummary: this.getSupportsSummary(),
      chosenTag: this.getChosenTag(), pinnedSuggestion: this.pinnedSuggestion, fixStatus: this.getFixStatus(),
      strip: this.lastStrip,
    });
  }

  /** Test hook: measure two world points (cm) on the desk edge as if pinched. */
  measureAt(a: vec3, b: vec3): void {
    if (this.started) this.measure.measureAt(a, b);
  }

  /** Test hook: act like a pinch on the pulsing support marker. */
  pinchCurrentMarker(): void {
    const id = this.supports ? this.supports.getCurrentId() : null;
    if (id) this.handleMarkerPinched(id);
  }

  /** Test hook: hook-opening pinch and tag choice in Fit test. */
  pinchHookOpening(): void { this.handleHookPinched(); }
  chooseTag(t: Tag): void { this.handleTag(t); }

  // Walks a subtree and toggles debugDrawEnabled on every collider/body (Hard Rule 6.7).
  private setColliderDebugAll(obj: SceneObject, enable: boolean): void {
    const c = obj.getComponent('Physics.ColliderComponent') as ColliderComponent | null;
    if (c) c.debugDrawEnabled = enable;
    const b = obj.getComponent('Physics.BodyComponent') as ColliderComponent | null;
    if (b) b.debugDrawEnabled = enable;
    for (let i = 0; i < obj.getChildrenCount(); i++) {
      this.setColliderDebugAll(obj.getChild(i), enable);
    }
  }
}
