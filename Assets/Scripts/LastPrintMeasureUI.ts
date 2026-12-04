// LastPrintMeasureUI - passive view on the authored MeasureLabels object (child of WallPanel).
// Shows: next to each pinned measurement line, its length and the fit verdict in green / amber /
//   red; and a caption that says the panel is a stand-in for the real spot.
// Must not: compute lengths or verdicts (LastPrintMain pushes the text and colour).
import { makeLabel, VERDICT_COLORS, LIGHT_TEXT } from './LastPrintTextUI';

type Label = { root: SceneObject; length: Text; verdict: Text };

@component
export class LastPrintMeasureUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Measure labels and stand-in caption</span>')
  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Caption under the wall panel')
  caption: string = 'Stand-in for your wall spot · shelf gap 62.0 mm';

  @input
  @hint('Height of the verdict above the measure line (cm)')
  @widget(new SliderWidget(0.5, 6, 0.1))
  labelOffsetCm: number = 2.2;

  @input
  @hint('Verdict label width (cm)')
  @widget(new SliderWidget(10, 40, 1))
  labelWidthCm: number = 24;
  @ui.group_end

  private labels: Label[] = [];
  private captionText: Text | null = null;

  onAwake(): void {
    this.captionText = makeLabel(this.getSceneObject(), 'Caption', 30, 1.3, new vec4(0.85, 0.9, 0.97, 1));
    this.captionText.text = this.caption;
    this.captionText.getSceneObject().getTransform().setLocalPosition(new vec3(0, 6.6, 2)); // above the spot, clear of the measure labels, the markers and Clear
  }

  setCaption(text: string): void {
    if (this.captionText) this.captionText.text = text;
  }

  /** One label per pinned measurement, at the line's midpoint (world). */
  setLabels(items: { midpoint: vec3; lengthText: string; verdictText: string; color: string }[]): void {
    while (this.labels.length < items.length) this.labels.push(this.makeOne(this.labels.length));
    this.labels.forEach((l, i) => {
      const it = items[i];
      l.root.enabled = !!it;
      if (!it) return;
      l.root.getTransform().setWorldPosition(it.midpoint.add(new vec3(0, this.labelOffsetCm, 1)));
      l.length.text = it.lengthText;
      l.verdict.text = it.verdictText;
      l.verdict.textFill.color = VERDICT_COLORS[it.color] || LIGHT_TEXT;
    });
  }

  private makeOne(i: number): Label {
    const root = global.scene.createSceneObject('MeasureLabel' + (i + 1));
    root.setParent(this.getSceneObject());
    const length = makeLabel(root, 'Length', 8, 1.2, LIGHT_TEXT);
    length.getSceneObject().getTransform().setLocalPosition(new vec3(0, 1.4, 0));
    const verdict = makeLabel(root, 'Verdict', this.labelWidthCm, 1.4, LIGHT_TEXT);
    return { root, length, verdict };
  }
}
