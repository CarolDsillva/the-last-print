// LastPrintApp - on the authored App object (last in the hierarchy, so every mode has woken first).
// Owns: which screen is showing: home -> Preview & Fit, or home -> Support Removal Guide, and each
//   mode's Home button back. A mode's state is kept while you are away (the guide resumes where you
//   left it). Each screen eases itself in when it is enabled.
// Must not: reach into a mode's logic; it only enables roots and listens to the Home / card events.
import { LastPrintHomeUI } from './LastPrintHomeUI';
import { LastPrintPrintUI } from './LastPrintPrintUI';
import { LastPrintFitMain } from './LastPrintFitMain';

const LOG = '[LastPrint] app:';

export type Screen = 'home' | 'fit' | 'guide';

@component
export class LastPrintApp extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">App – home screen and the two modes</span>')
  @ui.separator
  @ui.group_start('References')
  @input @hint('Home screen') home: LastPrintHomeUI;
  @input @hint('Preview & Fit root (LastPrintFitMain)') fit: LastPrintFitMain;
  @input @hint('Support Removal Guide root (the LastPrint object)') guideRoot: SceneObject;
  @input @hint('The guide UI (its Home button)') guideUI: LastPrintPrintUI;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Ignore a second press this soon after the last one (s)')
  @widget(new SliderWidget(0, 1.5, 0.05))
  pressSettleSecs: number = 0.6;
  @ui.group_end

  private screen: Screen = 'home';
  private lastPressAt = -10;

  onAwake(): void {
    this.createEvent('OnStartEvent').bind(() => this.start());
  }

  private start(): void {
    this.home.onOpenFit.add(() => this.go('fit'));
    this.home.onOpenGuide.add(() => this.go('guide'));
    this.fit.onHome.add(() => this.go('home'));
    this.fit.onOpenGuide.add(() => this.go('guide'));
    this.guideUI.onHome.add(() => this.go('home'));
    this.apply();
    print(`${LOG} ready on home`);
  }

  current(): Screen { return this.screen; }

  go(s: Screen): void {
    const t = getTime();
    if (t - this.lastPressAt < this.pressSettleSecs || s === this.screen) return;
    this.lastPressAt = t;
    this.screen = s;
    this.apply();
    print(`${LOG} screen ${s}`);
  }

  private apply(): void {
    this.home.getSceneObject().enabled = this.screen === 'home';
    this.fit.getSceneObject().enabled = this.screen === 'fit';
    this.guideRoot.enabled = this.screen === 'guide';
  }
}
