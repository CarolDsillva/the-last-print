// Authored data for the demo print: a cable clip that hooks over a desk edge.
// Detection is simulated: supports, fragile regions and the first-layer flag are authored.
import type { TwinVersion, VersionId, Support, FragileRegion, FirstLayerFlag } from './twin';

const SUPPORTS: Support[] = [
  { id: 's1', pos: { x: -2.0, y: 0.5, z: 0 }, order: 1, reason: 'outer edge: easy access, sturdy wall', nearFragile: false },
  { id: 's2', pos: { x: 2.0, y: 0.5, z: 0 }, order: 2, reason: 'outer edge: easy access, sturdy wall', nearFragile: false },
  { id: 's3', pos: { x: -1.0, y: 1.2, z: 0.6 }, order: 3, reason: 'cable channel: frees room for the cutters', nearFragile: false },
  { id: 's4', pos: { x: 1.0, y: 1.2, z: 0.6 }, order: 4, reason: 'cable channel: frees room for the cutters', nearFragile: false },
  { id: 's5', pos: { x: -0.5, y: 2.4, z: -0.4 }, order: 5, reason: 'under the hook: cut last, fragile', nearFragile: true },
  { id: 's6', pos: { x: 0.5, y: 2.4, z: -0.4 }, order: 6, reason: 'under the hook: cut last, fragile', nearFragile: true },
];

const FRAGILE: FragileRegion[] = [
  { id: 'hook', label: 'Thin hook', center: { x: 0, y: 2.6, z: -0.4 }, radiusCm: 1.2 },
];

const FIRST_LAYER: FirstLayerFlag = {
  center: { x: 2.2, y: 0, z: 1.0 },
  issue: 'Corner lifting',
  fix: 'Raise bed temp +5 °C, then continue',
};

function version(v: VersionId, openingMm: number): TwinVersion {
  return {
    version: v,
    meshName: `Clip_${v}`,
    interfaces: [{ id: 'hook-opening', label: 'Hook opening', kind: 'opening', nominalMm: openingMm }],
    supports: SUPPORTS,
    fragile: FRAGILE,
    firstLayer: FIRST_LAYER,
  };
}

export const CLIP_VERSIONS: Record<VersionId, TwinVersion> = {
  v0: version('v0', 18.0),
  v1: version('v1', 20.0),
  v2: version('v2', 20.3),
};
