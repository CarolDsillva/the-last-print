// LastPrintTextUI - shared world-space label helper for the Last Print UI modules.
// Owns: creating one light, depth-tested Text label on a child SceneObject.
// Must not: hold state or touch scene objects other than the one it creates.

import { applyFont, weightFor } from './LastPrintFont';

export const LIGHT_TEXT = new vec4(1, 1, 1, 1);
export const VERDICT_COLORS: Record<string, vec4> = {
  green: new vec4(0.45, 1.0, 0.62, 1),
  amber: new vec4(1.0, 0.8, 0.3, 1),
  red: new vec4(1.0, 0.42, 0.36, 1),
  none: new vec4(0.92, 0.95, 1.0, 1),
};

export type Align = 'left' | 'center' | 'right';

/**
 * A single label. `widthCm` x `heightCm` is its layout box in cm; the font shrinks to fit.
 * Text is light (additive display: dark text would be invisible).
 */
export function makeLabel(parent: SceneObject, name: string, widthCm: number, heightCm: number,
                          color: vec4 = LIGHT_TEXT, align: Align = 'center', fontSize = 48): Text {
  const so = global.scene.createSceneObject(name);
  so.setParent(parent);
  so.layer = parent.layer;
  const t = so.getTransform();
  t.setLocalPosition(vec3.zero());
  t.setLocalRotation(quat.quatIdentity());
  t.setLocalScale(vec3.one());
  const text = so.createComponent('Component.Text') as Text;
  text.text = '';
  applyFont(text, weightFor(name, fontSize));
  text.size = fontSize;
  text.layoutRect = Rect.create(-widthCm / 2, widthCm / 2, -heightCm / 2, heightCm / 2);
  text.sizeToFit = true;
  text.horizontalOverflow = HorizontalOverflow.Shrink;
  text.horizontalAlignment = align === 'left' ? HorizontalAlignment.Left
    : align === 'right' ? HorizontalAlignment.Right : HorizontalAlignment.Center;
  text.verticalAlignment = VerticalAlignment.Center;
  text.textFill.color = color;
  text.depthTest = true;
  text.renderOrder = 10;
  return text;
}
