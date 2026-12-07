// LastPrintFont - the one UI typeface for the Last Print: Inter (Google Fonts, SIL OFL), static weights.
// Owns: the font assets and the weight rule (bold titles, semibold eyebrows and buttons, medium body),
// like a clean system UI.
// Must not: create or position text.

const INTER_MEDIUM = requireAsset('../Fonts/Inter-Medium.ttf') as Font;
const INTER_SEMIBOLD = requireAsset('../Fonts/Inter-SemiBold.ttf') as Font;
const INTER_BOLD = requireAsset('../Fonts/Inter-Bold.ttf') as Font;

/** Titles, verdicts and tags read bold; eyebrows semibold; everything else medium. */
export function weightFor(name: string, fontSize: number): number {
  if (/Eyebrow$/.test(name)) return 600;
  if (fontSize >= 54 || /(Title|Verdict|Status|Tag)$/.test(name)) return 700;
  return 500;
}

/** The Inter face for a weight (500, 600 or 700). */
export function fontFor(weight: number): Font {
  return weight >= 700 ? INTER_BOLD : weight >= 600 ? INTER_SEMIBOLD : INTER_MEDIUM;
}

/** Puts Inter on a Text component at the given weight. */
export function applyFont(text: Text, weight: number): void {
  if (!text) return;
  text.font = fontFor(weight);
}
