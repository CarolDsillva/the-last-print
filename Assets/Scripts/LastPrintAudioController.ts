// LastPrintAudioController - one-shot UI / feedback SFX for The Last Print.
// Owns: one child SceneObject + AudioComponent per cue (so cues can overlap), cue playback,
//       and the last-played cue id (readable by LEAF scenarios).
// @inputs: buttonClick, measureTick, supportSnip, fitOk, fitWarn (AudioTrackAsset, optional),
//          sfxVolume (number 0..1).
// Must not: call into sibling components, subscribe to their events, or own music/ambient audio.
import { LP_LOG } from './LastPrintSceneContracts';

type CueId = 'click' | 'tick' | 'snip' | 'fitOk' | 'fitWarn';

@component
export class LastPrintAudioController extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint('Assets/GeneratedSFX/ButtonClick.wav')
  buttonClick: AudioTrackAsset;

  @input
  @allowUndefined
  @hint('Assets/GeneratedSFX/MeasureTick.wav')
  measureTick: AudioTrackAsset;

  @input
  @allowUndefined
  @hint('Assets/GeneratedSFX/SupportSnip.wav')
  supportSnip: AudioTrackAsset;

  @input
  @allowUndefined
  @hint('Assets/GeneratedSFX/FitOk.wav')
  fitOk: AudioTrackAsset;

  @input
  @allowUndefined
  @hint('Assets/GeneratedSFX/FitWarn.wav')
  fitWarn: AudioTrackAsset;

  @input
  @widget(new SliderWidget(0, 1, 0.05))
  sfxVolume: number = 0.8;

  private players: { [id: string]: AudioComponent | null } = {};
  private lastPlayed: string = '';

  onAwake(): void {
    const vol = Math.max(0, Math.min(1, this.sfxVolume));
    this.makeCue('click', this.buttonClick, 'ButtonClick', vol);
    this.makeCue('tick', this.measureTick, 'MeasureTick', vol);
    this.makeCue('snip', this.supportSnip, 'SupportSnip', vol);
    this.makeCue('fitOk', this.fitOk, 'FitOk', vol);
    this.makeCue('fitWarn', this.fitWarn, 'FitWarn', vol);
  }

  playClick(): void {
    this.play('click');
  }

  playTick(): void {
    this.play('tick');
  }

  playSnip(): void {
    this.play('snip');
  }

  playFitOk(): void {
    this.play('fitOk');
  }

  playFitWarn(): void {
    this.play('fitWarn');
  }

  getLastPlayed(): string {
    return this.lastPlayed;
  }

  private makeCue(id: CueId, track: AudioTrackAsset, label: string, vol: number): void {
    if (isNull(track)) {
      print(`${LP_LOG} AudioController: missing track for cue '${id}' (${label}); playback is a no-op`);
      this.players[id] = null;
      return;
    }
    const so = global.scene.createSceneObject(`SFX_${label}`);
    so.setParent(this.getSceneObject());
    const audio = so.createComponent('Component.AudioComponent') as AudioComponent;
    audio.audioTrack = track;
    audio.volume = vol;
    audio.playbackMode = Audio.PlaybackMode.LowLatency;
    this.players[id] = audio;
  }

  private play(id: CueId): void {
    this.lastPlayed = id;
    const audio = this.players[id];
    if (!audio || isNull(audio)) {
      return;
    }
    if (audio.isPlaying()) {
      audio.stop(false);
    }
    audio.play(1);
  }
}
