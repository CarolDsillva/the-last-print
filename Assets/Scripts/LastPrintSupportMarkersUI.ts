// LastPrintSupportMarkersUI - passive view on the authored SupportMarkers object; follows ActivePrint.
// Shows (support mode only): one numbered round marker (~3 cm, UIKit Button) per support, fanned
//   around the part; only the current one is bright and shows its how-to line; removed ones are
//   hidden; a red "careful" note by the hook; a note that the part is a stand-in.
// Emits: onMarker(id) when a marker is pinched.
// Must not: decide order or whether a pinch counts (LastPrintMain does).
import Event, { PublicApi } from 'InteractionKit.lspkg/Utils/Event';
import { Button } from 'UIKit.lspkg/Scripts/Components/Button/Button';
import { addContentToElement } from 'UIKit.lspkg/Scripts/Components/Content/ElementContentFactory';
import { ElementContent } from 'UIKit.lspkg/Scripts/Components/Content/ElementContent';
import { createChildSceneObjectWithParentLayer } from 'UIKit.lspkg/Scripts/Utility/SceneUtilities';
import { lightContent, tintButton, TINT_CHIP_IDLE, TINT_CHIP_LIT } from './LastPrintUIStyle';
import { makeLabel, LIGHT_TEXT, VERDICT_COLORS } from './LastPrintTextUI';

const LOG = '[LastPrint] markers:';

export type MarkerSpec = { id: string; number: number; localPos: vec3 };

type Marker = { spec: MarkerSpec; obj: SceneObject; button: Button; content: ElementContent };

@component
export class LastPrintSupportMarkersUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Support markers – numbered safe order</span>')
  @ui.separator
  @ui.group_start('References')
  @input
  @allowUndefined
  @hint('The ActivePrint object the markers travel with')
  follow: SceneObject;
  @ui.group_end

  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Marker disc diameter (cm)')
  @widget(new SliderWidget(2, 5, 0.1))
  markerSizeCm: number = 3;

  @input
  @hint('Note under the part (the part is a stand-in)')
  standInNote: string = 'Stand-in part · the real version recognises your print with the camera';
  @ui.group_end

  private readonly markerEvent = new Event<string>();
  readonly onMarker: PublicApi<string> = this.markerEvent.publicApi();

  private markers: Marker[] = [];
  private howTo!: Text;
  private careful!: Text;
  private note!: Text;
  private visible = false;

  onAwake(): void {
    const root = this.getSceneObject();
    this.howTo = makeLabel(root, 'HowTo', 12, 2.2, LIGHT_TEXT, 'center', 40);
    this.careful = makeLabel(root, 'CarefulNote', 9, 1.2, VERDICT_COLORS.red);
    this.note = makeLabel(root, 'StandInNote', 26, 1.1, new vec4(0.85, 0.9, 0.97, 1));
    this.note.text = this.standInNote;
    this.show(false);
    this.createEvent('LateUpdateEvent').bind(() => this.track());
  }

  /** Builds the markers once (positions are ActivePrint-root-local cm). */
  setMarkers(specs: MarkerSpec[], carefulText: string, carefulPos: vec3, noteY: number): void {
    if (this.markers.length === 0) {
      for (const s of specs) this.markers.push(this.makeMarker(s));
    }
    for (const m of this.markers) {
      const s = specs.find(x => x.id === m.spec.id);
      if (s) { m.spec = s; m.obj.getTransform().setLocalPosition(new vec3(s.localPos.x, s.localPos.y, s.localPos.z)); }
    }
    this.careful.text = carefulText;
    this.careful.getSceneObject().getTransform().setLocalPosition(carefulPos);
    this.note.getSceneObject().getTransform().setLocalPosition(new vec3(0, noteY, 1));
  }

  show(on: boolean): void {
    this.visible = on;
    this.getSceneObject().enabled = on;
  }

  /** Current marker bright with its how-to; removed ones hidden; the rest dim. */
  setState(currentId: string | null, removed: string[], howTo: string): void {
    for (const m of this.markers) {
      const isRemoved = removed.indexOf(m.spec.id) >= 0;
      const isCurrent = m.spec.id === currentId;
      m.obj.enabled = !isRemoved;
      tintButton(m.button, isCurrent ? TINT_CHIP_LIT : TINT_CHIP_IDLE);
      m.content.textColorOverride = isCurrent ? LIGHT_TEXT : new vec4(0.8, 0.83, 0.88, 1);
    }
    const cur = this.markers.find(m => m.spec.id === currentId);
    this.howTo.getSceneObject().enabled = !!cur;
    if (cur) {
      // the how-to sits just under the bright marker, centred on it
      const p = cur.spec.localPos;
      this.howTo.horizontalAlignment = HorizontalAlignment.Center;
      this.howTo.text = howTo;
      this.howTo.getSceneObject().getTransform().setLocalPosition(new vec3(p.x, p.y - this.markerSizeCm / 2 - 1.4, p.z + 0.3));
    }
  }

  private makeMarker(s: MarkerSpec): Marker {
    const obj = createChildSceneObjectWithParentLayer('Marker_' + s.id, this.getSceneObject());
    const b = obj.createComponent(Button.getTypeName()) as Button;
    b.setVariant({ theme: 'System3', shape: 'Round', style: 'Primary' });
    b.size = new vec3(this.markerSizeCm, this.markerSizeCm, 1);
    b.initialize();
    tintButton(b, TINT_CHIP_IDLE);
    const content = lightContent(addContentToElement(obj, { text: String(s.number), textSize: 44 }), LIGHT_TEXT);
    b.onTriggerUp.add(() => {
      print(`${LOG} pinched ${s.id}`);
      this.markerEvent.invoke(s.id);
    });
    return { spec: s, obj, button: b, content };
  }

  private track(): void {
    if (!this.visible || !this.follow || !this.follow.enabled) return;
    this.getTransform().setWorldPosition(this.follow.getTransform().getWorldPosition());
  }
}
