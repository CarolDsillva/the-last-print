// LastPrintShelfUI - passive view on the authored ShelfLabels object (child of Shelf).
// Shows: the shelf title and each print's name under it. Pushed by LastPrintMain.
// Must not: hold state or react to input.
import { makeLabel } from './LastPrintTextUI';

@component
export class LastPrintShelfUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">Shelf labels</span>')
  @ui.separator
  @ui.group_start('Settings')
  @input
  @hint('Optional shelf title (empty = none)')
  title: string = '';

  @input('vec4', '{0.9, 0.94, 1, 1}')
  @hint('Label colour')
  @widget(new ColorWidget())
  labelColor: vec4 = new vec4(0.9, 0.94, 1, 1);
  @ui.group_end

  private built = false;

  /** One name label per item, under the item (Shelf-local positions). */
  setItems(items: { name: string; localPos: vec3 }[], shelfWidthCm: number): void {
    if (this.built) return;
    this.built = true;
    const root = this.getSceneObject();
    if (this.title) {
      const t = makeLabel(root, 'ShelfTitle', shelfWidthCm, 1.4, this.labelColor);
      t.text = this.title;
      t.getSceneObject().getTransform().setLocalPosition(new vec3(0, 4.8, 0.5));
    }
    for (const it of items) {
      const l = makeLabel(root, 'Name_' + it.name, 7.5, 1.1, this.labelColor);
      l.text = it.name;
      l.getSceneObject().getTransform().setLocalPosition(new vec3(it.localPos.x, -1.6, 3.2));
    }
  }
}
