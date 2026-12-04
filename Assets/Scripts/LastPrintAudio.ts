// LastPrintAudio - short UI cues for the print assistant. Plain helper (not a component).
// Owns: one AudioComponent per cue on a child of the host, LowLatency playback (Specs).
// Must not: decide when cues play (LastPrintMain does).
export type Cue = 'click' | 'tick' | 'snip' | 'ok' | 'warn';

export class LastPrintAudio {
  private comps: Partial<Record<Cue, AudioComponent>> = {};
  private volume: number;

  constructor(host: SceneObject, volume: number) {
    this.volume = volume;
    const add = (cue: Cue, track: AudioTrackAsset) => {
      const so = global.scene.createSceneObject('Sfx_' + cue);
      so.setParent(host);
      const a = so.createComponent('Component.AudioComponent') as AudioComponent;
      a.audioTrack = track;
      a.volume = this.volume;
      try { a.playbackMode = Audio.PlaybackMode.LowLatency; } catch (e) { /* not supported in this preview */ }
      this.comps[cue] = a;
    };
    // one static literal per asset (Lens Studio resolves requireAsset at build time)
    add('click', requireAsset('../GeneratedSFX/ButtonClick.wav') as AudioTrackAsset);
    add('tick', requireAsset('../GeneratedSFX/MeasureTick.wav') as AudioTrackAsset);
    add('snip', requireAsset('../GeneratedSFX/SupportSnip.wav') as AudioTrackAsset);
    add('ok', requireAsset('../GeneratedSFX/FitOk.wav') as AudioTrackAsset);
    add('warn', requireAsset('../GeneratedSFX/FitWarn.wav') as AudioTrackAsset);
  }

  play(cue: Cue): void {
    const a = this.comps[cue];
    if (!a || this.volume <= 0) return;
    try {
      if (a.isPlaying()) a.stop(false);
      a.play(1);
    } catch (e) {
      print('[LastPrint] audio: ' + e);
    }
  }
}
