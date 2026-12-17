import type { MapId } from './types';

export interface MapObstacleDef {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'pillar' | 'barrier' | 'crate' | 'rock' | 'tank';
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  floorPrimaryHex: number;
  floorGridHex: number;
  accentHex: number;
  coverHex: number;
  keyLightHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  previewGradient: string;
  obstacles: MapObstacleDef[];
}

export const MAPS: Record<MapId, MapDefinition> = {
  training: {
    id: 'training',
    name: 'Training Arena',
    subtitle: 'Calibration grid dome with symmetrical tactical cover.',
    skyHex: 0x070b14,
    fogHex: 0x070b14,
    fogDensity: 0.013,
    floorPrimaryHex: 0x0a1120,
    floorGridHex: 0x06b6d4,
    accentHex: 0x22d3ee,
    coverHex: 0x1e293b,
    keyLightHex: 0xf8fafc,
    hemiSkyHex: 0x7dd3fc,
    hemiGroundHex: 0x0f172a,
    previewGradient: 'linear-gradient(135deg, #070b14 0%, #0e7490 100%)',
    obstacles: [
      { x: 9, z: 0, w: 2.4, h: 3.2, d: 5.5, kind: 'barrier' },
      { x: -9, z: 0, w: 2.4, h: 3.2, d: 5.5, kind: 'barrier' },
      { x: 0, z: 10, w: 5.5, h: 3.2, d: 2.4, kind: 'barrier' },
      { x: 0, z: -10, w: 5.5, h: 3.2, d: 2.4, kind: 'barrier' },
      { x: 14, z: 14, w: 2.8, h: 6.0, d: 2.8, kind: 'pillar' },
      { x: -14, z: 14, w: 2.8, h: 6.0, d: 2.8, kind: 'pillar' },
      { x: 14, z: -14, w: 2.8, h: 6.0, d: 2.8, kind: 'pillar' },
      { x: -14, z: -14, w: 2.8, h: 6.0, d: 2.8, kind: 'pillar' },
    ],
  },
  neon_city: {
    id: 'neon_city',
    name: 'Neon City',
    subtitle: 'Midnight rooftop district with glowing relay towers.',
    skyHex: 0x090518,
    fogHex: 0x0d0821,
    fogDensity: 0.014,
    floorPrimaryHex: 0x110b24,
    floorGridHex: 0xc084fc,
    accentHex: 0xec4899,
    coverHex: 0x1e1b4b,
    keyLightHex: 0xe0e7ff,
    hemiSkyHex: 0xc084fc,
    hemiGroundHex: 0x1e1b4b,
    previewGradient: 'linear-gradient(135deg, #110b24 0%, #db2777 100%)',
    obstacles: [
      { x: 10, z: 6, w: 3.4, h: 7.5, d: 3.4, kind: 'pillar' },
      { x: -10, z: -6, w: 3.4, h: 7.5, d: 3.4, kind: 'pillar' },
      { x: -8, z: 11, w: 5.0, h: 2.6, d: 2.2, kind: 'barrier' },
      { x: 8, z: -11, w: 5.0, h: 2.6, d: 2.2, kind: 'barrier' },
      { x: 17, z: -9, w: 4.0, h: 9.0, d: 4.0, kind: 'pillar' },
      { x: -17, z: 9, w: 4.0, h: 9.0, d: 4.0, kind: 'pillar' },
      { x: 0, z: 16, w: 6.5, h: 2.8, d: 2.4, kind: 'barrier' },
      { x: 0, z: -16, w: 6.5, h: 2.8, d: 2.4, kind: 'barrier' },
    ],
  },
  desert_outpost: {
    id: 'desert_outpost',
    name: 'Desert Outpost',
    subtitle: 'Arid canyon perimeter with sandstone ridges and bunkers.',
    skyHex: 0x241409,
    fogHex: 0x331c0d,
    fogDensity: 0.012,
    floorPrimaryHex: 0x3d2312,
    floorGridHex: 0xf59e0b,
    accentHex: 0xfbbf24,
    coverHex: 0x78350f,
    keyLightHex: 0xfef3c7,
    hemiSkyHex: 0xfbbf24,
    hemiGroundHex: 0x451a03,
    previewGradient: 'linear-gradient(135deg, #451a03 0%, #d97706 100%)',
    obstacles: [
      { x: 9, z: -8, w: 4.2, h: 3.6, d: 3.8, kind: 'rock' },
      { x: -9, z: 8, w: 4.2, h: 3.6, d: 3.8, kind: 'rock' },
      { x: 12, z: 9, w: 4.6, h: 2.6, d: 2.2, kind: 'barrier' },
      { x: -12, z: -9, w: 4.6, h: 2.6, d: 2.2, kind: 'barrier' },
      { x: 0, z: 13, w: 5.0, h: 4.4, d: 4.2, kind: 'rock' },
      { x: 0, z: -13, w: 5.0, h: 4.4, d: 4.2, kind: 'rock' },
      { x: 18, z: 0, w: 3.6, h: 6.5, d: 4.5, kind: 'rock' },
      { x: -18, z: 0, w: 3.6, h: 6.5, d: 4.5, kind: 'rock' },
    ],
  },
  industrial: {
    id: 'industrial',
    name: 'Abandoned Industrial Zone',
    subtitle: 'Heavy cargo containers and decommissioned reactor silos.',
    skyHex: 0x111315,
    fogHex: 0x181a1d,
    fogDensity: 0.015,
    floorPrimaryHex: 0x1a1d21,
    floorGridHex: 0xf97316,
    accentHex: 0xfb923c,
    coverHex: 0x374151,
    keyLightHex: 0xfed7aa,
    hemiSkyHex: 0x9ca3af,
    hemiGroundHex: 0x1f2937,
    previewGradient: 'linear-gradient(135deg, #1f2937 0%, #ea580c 100%)',
    obstacles: [
      { x: 10, z: 0, w: 3.0, h: 3.2, d: 6.5, kind: 'crate' },
      { x: -10, z: 0, w: 3.0, h: 3.2, d: 6.5, kind: 'crate' },
      { x: 0, z: 11, w: 6.5, h: 3.2, d: 3.0, kind: 'crate' },
      { x: 0, z: -11, w: 6.5, h: 3.2, d: 3.0, kind: 'crate' },
      { x: 14, z: 13, w: 3.6, h: 7.0, d: 3.6, kind: 'tank' },
      { x: -14, z: -13, w: 3.6, h: 7.0, d: 3.6, kind: 'tank' },
      { x: -14, z: 13, w: 3.0, h: 3.2, d: 5.5, kind: 'crate' },
      { x: 14, z: -13, w: 3.0, h: 3.2, d: 5.5, kind: 'crate' },
    ],
  },
  laboratory: {
    id: 'laboratory',
    name: 'Futuristic Laboratory',
    subtitle: 'Cryo containment deck with high-clarity research pylons.',
    skyHex: 0x0b1622,
    fogHex: 0x0f1f30,
    fogDensity: 0.012,
    floorPrimaryHex: 0x16293d,
    floorGridHex: 0x38bdf8,
    accentHex: 0x7dd3fc,
    coverHex: 0x475569,
    keyLightHex: 0xffffff,
    hemiSkyHex: 0xbae6fd,
    hemiGroundHex: 0x1e293b,
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #38bdf8 100%)',
    obstacles: [
      { x: 8, z: 8, w: 2.6, h: 5.8, d: 2.6, kind: 'tank' },
      { x: -8, z: 8, w: 2.6, h: 5.8, d: 2.6, kind: 'tank' },
      { x: 8, z: -8, w: 2.6, h: 5.8, d: 2.6, kind: 'tank' },
      { x: -8, z: -8, w: 2.6, h: 5.8, d: 2.6, kind: 'tank' },
      { x: 0, z: 15, w: 6.0, h: 2.6, d: 2.0, kind: 'barrier' },
      { x: 0, z: -15, w: 6.0, h: 2.6, d: 2.0, kind: 'barrier' },
      { x: 15, z: 0, w: 2.0, h: 2.6, d: 6.0, kind: 'barrier' },
      { x: -15, z: 0, w: 2.0, h: 2.6, d: 6.0, kind: 'barrier' },
    ],
  },
  outdoor_arena: {
    id: 'outdoor_arena',
    name: 'Open Outdoor Combat Arena',
    subtitle: 'Expansive twilight ridge ringed by natural monolith outcrops.',
    skyHex: 0x071512,
    fogHex: 0x0b1f1a,
    fogDensity: 0.01,
    floorPrimaryHex: 0x0d211b,
    floorGridHex: 0x10b981,
    accentHex: 0x34d399,
    coverHex: 0x1e3a32,
    keyLightHex: 0xd1fae5,
    hemiSkyHex: 0x6ee7b7,
    hemiGroundHex: 0x064e3b,
    previewGradient: 'linear-gradient(135deg, #064e3b 0%, #10b981 100%)',
    obstacles: [
      { x: 12, z: 5, w: 3.8, h: 3.4, d: 3.8, kind: 'rock' },
      { x: -12, z: -5, w: 3.8, h: 3.4, d: 3.8, kind: 'rock' },
      { x: -6, z: 14, w: 4.5, h: 4.0, d: 3.5, kind: 'rock' },
      { x: 6, z: -14, w: 4.5, h: 4.0, d: 3.5, kind: 'rock' },
      { x: 16, z: -12, w: 4.0, h: 5.5, d: 4.0, kind: 'rock' },
      { x: -16, z: 12, w: 4.0, h: 5.5, d: 4.0, kind: 'rock' },
    ],
  },
};

export const MAP_LIST: MapDefinition[] = Object.values(MAPS);
