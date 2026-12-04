/**
 * LastPrintVoiceController
 *
 * owns:     optional keyword voice input (next / back / too tight / too loose / misaligned)
 *           via AsrModule. Turns transcripts into at most one VoiceCommand per utterance,
 *           debounced (same command ignored within 800 ms). Fails soft when ASR is unavailable.
 * @inputs:  asrModule (optional AsrModule override; falls back to require('LensStudio:AsrModule')),
 *           silenceMs (ms of silence that finalizes an utterance).
 * must not: re-implement keyword matching (uses parseVoiceCommand), touch sibling components,
 *           auto-start listening (LastPrintMain calls startListening from its OnStart), or throw.
 */
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { VoiceCommand, parseVoiceCommand } from './LastPrintStageRules';
import { LP_LOG } from './LastPrintSceneContracts';

const DEBOUNCE_MS = 800;

@component
export class LastPrintVoiceController extends BaseScriptComponent {
  @input
  @allowUndefined
  asrModule: AsrModule;

  @input
  silenceMs: number = 1200;

  private onCommandEvent = new Event<{ cmd: VoiceCommand; transcript: string }>();
  readonly onCommand: PublicApi<{ cmd: VoiceCommand; transcript: string }> = this.onCommandEvent.publicApi();

  private asr: AsrModule | null = null;
  private available = false;
  private listening = false;
  private unavailableLogged = false;
  private lastTranscript = '';
  private utteranceEmitted = false;
  private lastCmd: VoiceCommand | null = null;
  private lastCmdTimeMs = -100000;

  onAwake(): void {
    if (typeof this.silenceMs !== 'number' || !(this.silenceMs > 0)) {
      this.silenceMs = 1200;
    }
    try {
      if (this.asrModule) {
        this.asr = this.asrModule;
      } else {
        this.asr = require('LensStudio:AsrModule') as AsrModule;
      }
      this.available = !!this.asr;
      if (!this.available) this.markUnavailable('AsrModule not found');
    } catch (e) {
      this.markUnavailable(`AsrModule acquisition failed: ${e}`);
    }
    this.createEvent('OnDestroyEvent').bind(() => this.stopListening());
  }

  isAvailable(): boolean {
    return this.available;
  }

  isListening(): boolean {
    return this.listening;
  }

  getLastTranscript(): string {
    return this.lastTranscript;
  }

  startListening(): void {
    if (this.listening || !this.available || !this.asr) return;
    try {
      const options = AsrModule.AsrTranscriptionOptions.create();
      options.silenceUntilTerminationMs = this.silenceMs;
      options.mode = AsrModule.AsrMode.HighSpeed;
      options.onTranscriptionUpdateEvent.add((e: AsrModule.TranscriptionUpdateEvent) => {
        try {
          this.handleTranscript(e.text || '', !!e.isFinal);
        } catch (err) {
          print(`${LP_LOG} voice handler error: ${err}`);
        }
      });
      options.onTranscriptionErrorEvent.add((code: AsrModule.AsrStatusCode) => {
        this.listening = false;
        this.markUnavailable(`ASR error code ${code}`);
      });
      this.utteranceEmitted = false;
      this.asr.startTranscribing(options);
      this.listening = true;
    } catch (e) {
      this.listening = false;
      this.markUnavailable(`startTranscribing failed: ${e}`);
    }
  }

  stopListening(): void {
    if (!this.listening) return;
    this.listening = false;
    this.utteranceEmitted = false;
    if (!this.asr) return;
    try {
      const p = this.asr.stopTranscribing();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch((err) => print(`${LP_LOG} voice stop error: ${err}`));
      }
    } catch (e) {
      print(`${LP_LOG} voice stop error: ${e}`);
    }
  }

  /** Test hook: behaves like a real final transcript. */
  simulate(transcript: string): void {
    this.handleTranscript(transcript || '', true);
  }

  private handleTranscript(text: string, isFinal: boolean): void {
    this.lastTranscript = text;
    const cmd = parseVoiceCommand(text);
    if (cmd !== null && !this.utteranceEmitted) {
      const nowMs = getTime() * 1000;
      const isDup = cmd === this.lastCmd && nowMs - this.lastCmdTimeMs < DEBOUNCE_MS;
      this.utteranceEmitted = true;
      if (!isDup) {
        this.lastCmd = cmd;
        this.lastCmdTimeMs = nowMs;
        this.onCommandEvent.invoke({ cmd, transcript: text });
      }
    }
    if (isFinal) {
      this.utteranceEmitted = false;
    }
  }

  private markUnavailable(reason: string): void {
    this.available = false;
    if (this.unavailableLogged) return;
    this.unavailableLogged = true;
    print(`${LP_LOG} voice unavailable: ${reason}`);
  }
}
