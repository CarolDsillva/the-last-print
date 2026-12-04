// The Last Print - scene contracts. Plain constants shared by every adapter script.
// Owns: stable SceneObject names (LEAF assertions depend on them), clip naming, SFX paths,
// theme colours as RGBA tuples, layout offsets. Must not: touch Lens objects at import time.
import { getTwin, type VersionId } from './core/twin';

export const LP_LOG = '[LastPrint]';

export const LP_NAMES = {
  twinRoot: 'TwinRoot',
  hookRegion: 'HookRegion',
  deskEdgeMeasureTarget: 'DeskEdgeMeasureTarget',
  measurePointA: 'MeasurePointA',
  measurePointB: 'MeasurePointB',
  measureLine: 'MeasureLine',
  gapReadout: 'GapReadout',
  fitVerdictLabel: 'FitVerdictLabel',
  stageStrip: 'StageStrip',
  buildPlateProxy: 'BuildPlateProxy',
  firstLayerRedCorner: 'FirstLayerRedCorner',
  fixCard: 'FixCard',
  printedClipProxy: 'PrintedClipProxy',
  hookOpeningTarget: 'HookOpeningTarget',
  pinnedTag: 'PinnedTag',
} as const;

/** SceneObject name of the twin instance for a version: Clip_v0 / Clip_v1 / Clip_v2. */
export function clipName(v: VersionId): string {
  return getTwin(v).meshName;
}

/** Support child name in removal order (1-based): Support1..Support6. */
export function supportName(order: number): string {
  return `Support${order}`;
}

export const SFX_PATHS = {
  buttonClick: 'Assets/GeneratedSFX/ButtonClick.wav',
  measureTick: 'Assets/GeneratedSFX/MeasureTick.wav',
  supportSnip: 'Assets/GeneratedSFX/SupportSnip.wav',
  fitOk: 'Assets/GeneratedSFX/FitOk.wav',
  fitWarn: 'Assets/GeneratedSFX/FitWarn.wav',
} as const;

export type RGBA = [number, number, number, number];

export const LP_COLORS: { [name: string]: RGBA } = {
  red: [1.0, 0.27, 0.25, 1],
  mint: [0.45, 1.0, 0.7, 1],
  amber: [1.0, 0.75, 0.25, 1],
  white: [1, 1, 1, 1],
  orange: [1.0, 0.55, 0.15, 1],
  cyan: [0.45, 0.95, 1.0, 1],
};

/** Gap readout sits +4 cm in x and 1.6 cm in front of the measure-line midpoint (plan layout). */
export const GAP_READOUT_OFFSET_CM = { x: 4, y: 0, z: 1.6 };
