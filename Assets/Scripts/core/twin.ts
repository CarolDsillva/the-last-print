// The Last Print — twin data model. Pure TypeScript: no Lens Studio APIs.
import { CLIP_VERSIONS } from './clipData';

export type Vec3 = { x: number; y: number; z: number }; // cm, twin-local
export type Support = { id: string; pos: Vec3; order: number; reason: string; nearFragile: boolean };
export type FragileRegion = { id: string; label: string; center: Vec3; radiusCm: number };
export type Interface = { id: string; label: string; kind: 'opening' | 'peg' | 'face'; nominalMm: number };
export type FirstLayerFlag = { center: Vec3; issue: string; fix: string };
export type VersionId = 'v0' | 'v1' | 'v2';
export type TwinVersion = {
  version: VersionId;
  meshName: string;
  interfaces: Interface[];
  supports: Support[];
  fragile: FragileRegion[];
  firstLayer: FirstLayerFlag;
};

const ORDER: VersionId[] = ['v0', 'v1', 'v2'];

export function getTwin(v: VersionId): TwinVersion {
  return CLIP_VERSIONS[v];
}

export function nextVersion(v: VersionId): VersionId | null {
  const i = ORDER.indexOf(v);
  return i >= 0 && i < ORDER.length - 1 ? ORDER[i + 1] : null;
}
